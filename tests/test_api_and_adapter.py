import numpy as np
from fastapi.testclient import TestClient

from api import app
from pulseguard.models.deepfakes_on_phys import DeepFakesOnPhysAdapter


def test_deepfakes_on_phys_preprocessing_shapes():
    frames = [np.random.randint(0, 255, (120, 120, 3), dtype=np.uint8) for _ in range(5)]
    boxes = [(10, 10, 90, 90)] * 5
    diff_frames, raw_frames = DeepFakesOnPhysAdapter.preprocess_face_crops(frames, boxes)
    assert diff_frames.shape == (4, 3, 36, 36)
    assert raw_frames.shape == (4, 3, 36, 36)
    assert diff_frames.dtype == np.float32
    assert raw_frames.dtype == np.float32


def test_api_health_endpoint():
    client = TestClient(app)
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["max_video_mb"] == 100


def test_api_analyze_requires_bearer_when_supabase_configured(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    client = TestClient(app)
    resp = client.post(
        "/api/analyze",
        files={"file": ("sample.mp4", b"fake-video-bytes", "video/mp4")},
    )
    assert resp.status_code == 401
