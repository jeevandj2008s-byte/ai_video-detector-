import os
import tempfile
from functools import lru_cache
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from pulseguard.config import SETTINGS
from pulseguard.models.visual_model import VisualDetector
from pulseguard.pipeline import PulseGuardPipeline
from pulseguard.schemas import AnalysisResponse
from pulseguard.video_io import ALLOWED_SUFFIXES, VideoValidationError


def _load_local_env() -> None:
    env_path = Path(__file__).resolve().parent / ".env"
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        os.environ.setdefault(key.strip(), val.strip().strip('"').strip("'"))


_load_local_env()

app = FastAPI(
    title="PulseGuard API",
    description="Hybrid physiological (rPPG POS) + visual (DeepFakesON-Phys) video screening API.",
    version="1.0.0",
)

allowed_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in allowed_origins if o.strip()],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)

MODEL_NAME = os.getenv("VISUAL_MODEL_NAME", "deepfakes_on_phys")
_pipeline: Optional[PulseGuardPipeline] = None


def get_pipeline() -> PulseGuardPipeline:
    global _pipeline
    if _pipeline is None:
        detector = VisualDetector(MODEL_NAME)
        _pipeline = PulseGuardPipeline(detector)
    return _pipeline


@lru_cache(maxsize=4)
def _get_jwks_client(jwks_url: str):
    import jwt

    return jwt.PyJWKClient(jwks_url)


def verify_supabase_token(authorization: Optional[str] = Header(default=None)) -> dict:
    """
    Verifies a Supabase JWT Bearer token using JWKS (SUPABASE_URL) or HS256 secret (SUPABASE_JWT_SECRET).
    In local development when neither is configured, allows requests with a dev-mode marker.
    """
    supabase_url = os.getenv("SUPABASE_URL", "").rstrip("/")
    jwt_secret = os.getenv("SUPABASE_JWT_SECRET")

    if not supabase_url and not jwt_secret:
        return {"sub": "local-dev", "mode": "unauthenticated-dev"}

    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization Bearer token.",
        )

    token = authorization.removeprefix("Bearer ").strip()
    try:
        import jwt  # PyJWT

        if supabase_url:
            header = jwt.get_unverified_header(token)
            alg = header.get("alg", "")
            if alg in ("ES256", "RS256"):
                jwks_client = _get_jwks_client(f"{supabase_url}/auth/v1/.well-known/jwks.json")
                signing_key = jwks_client.get_signing_key_from_jwt(token)
                return jwt.decode(
                    token,
                    signing_key.key,
                    algorithms=[alg],
                    audience="authenticated",
                    issuer=f"{supabase_url}/auth/v1",
                )

        if jwt_secret:
            return jwt.decode(
                token,
                jwt_secret,
                algorithms=["HS256"],
                audience="authenticated",
            )

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token algorithm requires SUPABASE_JWT_SECRET or matching JWKS key.",
        )
    except HTTPException:
        raise
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="PyJWT is required for Supabase token verification.",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Supabase session token.",
        ) from exc


@app.get("/api/health")
def health_check():
    pipeline = get_pipeline()
    auth_enforced = bool(os.getenv("SUPABASE_URL") or os.getenv("SUPABASE_JWT_SECRET"))
    return {
        "status": "ok",
        "visual_backend": pipeline.visual_detector.backend,
        "auth_enforced": auth_enforced,
        "max_video_mb": SETTINGS.max_video_mb,
        "max_duration_seconds": SETTINGS.max_duration_seconds,
    }


@app.post("/api/analyze", response_model=AnalysisResponse)
async def analyze_video(
    file: UploadFile = File(...),
    _user: dict = Depends(verify_supabase_token),
):
    suffix = Path(file.filename or "upload.mp4").suffix.lower()
    if suffix not in ALLOWED_SUFFIXES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported format. Upload MP4, MOV, AVI, WebM or MKV.",
        )

    max_bytes = SETTINGS.max_video_mb * 1024 * 1024
    temp_path: Optional[Path] = None

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            temp_path = Path(tmp.name)
            total_bytes = 0
            while chunk := await file.read(1024 * 1024):
                total_bytes += len(chunk)
                if total_bytes > max_bytes:
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail=f"Video exceeds the {SETTINGS.max_video_mb} MB limit.",
                    )
                tmp.write(chunk)

        pipeline = get_pipeline()
        result = pipeline.analyse(str(temp_path))
        return result
    except VideoValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    finally:
        if temp_path is not None and temp_path.exists():
            try:
                temp_path.unlink()
            except OSError:
                pass


FRONTEND_DIST = Path(__file__).resolve().parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    images_dir = FRONTEND_DIST / "images"
    if images_dir.exists():
        app.mount("/images", StaticFiles(directory=str(images_dir)), name="images")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
        candidate = (FRONTEND_DIST / full_path).resolve()
        if full_path and candidate.is_file() and str(candidate).startswith(str(FRONTEND_DIST.resolve())):
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
