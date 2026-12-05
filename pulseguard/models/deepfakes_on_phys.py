import os
from pathlib import Path
from typing import List, Optional, Tuple
import cv2
import numpy as np


DEFAULT_REPO_PATH = Path(__file__).resolve().parents[2] / "vendor" / "DeepFakesON-Phys"
DEFAULT_CHECKPOINT_PATH = (
    DEFAULT_REPO_PATH / "pretrained models" / "DeepFakesON-Phys_CelebDF_V2.h5"
)


class DeepFakesOnPhysAdapter:
    """
    Modernised in-memory adapter around BiDAlab/DeepFakesON-Phys.

    Computes 36x36 standardised appearance (RawFrames) and temporal difference
    (DeepFrames) tensors from tracked face crops and runs the Convolutional
    Attention Network (.h5 checkpoint) without launching legacy subprocesses.
    """

    def __init__(
        self,
        repository_path: Optional[str] = None,
        checkpoint_path: Optional[str] = None,
    ):
        self.repository_path = Path(
            repository_path
            or os.getenv("DEEPFAKESON_PHYS_REPO", str(DEFAULT_REPO_PATH))
        )
        self.checkpoint_path = Path(
            checkpoint_path
            or os.getenv("DEEPFAKESON_PHYS_WEIGHTS", str(DEFAULT_CHECKPOINT_PATH))
        )
        self._model = None

        if not self.repository_path.exists():
            raise FileNotFoundError(
                f"DeepFakesON-Phys repository not found at {self.repository_path}."
            )
        if not self.checkpoint_path.exists():
            raise FileNotFoundError(
                f"DeepFakesON-Phys checkpoint not found at {self.checkpoint_path}."
            )

    def _load_model(self):
        if self._model is not None:
            return self._model

        try:
            from tensorflow.keras.models import load_model
        except ImportError as exc:
            raise RuntimeError(
                "TensorFlow is required to run DeepFakesON-Phys .h5 checkpoints. "
                "Install tensorflow in a compatible Python environment (3.10/3.11)."
            ) from exc

        self._model = load_model(str(self.checkpoint_path), compile=False)
        return self._model

    @staticmethod
    def preprocess_face_crops(
        frames: List[np.ndarray],
        boxes: List[Optional[Tuple[int, int, int, int]]],
        size: int = 36,
    ) -> Tuple[np.ndarray, np.ndarray]:
        """
        Reproduces DeepFakesON-Phys vid_to_deepframes_rawframes.py in memory.
        Returns (diff_frames, raw_frames) each of shape (N-1, 3, 36, 36).
        """
        crops = []
        for frame, box in zip(frames, boxes):
            if box is None:
                continue
            x0, y0, x1, y1 = box
            crop = frame[y0:y1, x0:x1]
            if crop.size == 0 or min(crop.shape[:2]) < 16:
                continue
            resized = cv2.resize(crop, (size, size), interpolation=cv2.INTER_AREA)
            crops.append(resized.astype(np.float32))

        if len(crops) < 2:
            return np.empty((0, 3, size, size), dtype=np.float32), np.empty(
                (0, 3, size, size), dtype=np.float32
            )

        raw_stack = np.stack(crops, axis=0)  # (T, H, W, 3)

        # Temporal difference frames: (C_t - C_{t-1}) / (C_t + C_{t-1})
        prev_frames = raw_stack[:-1]
        curr_frames = raw_stack[1:]
        denom = curr_frames + prev_frames
        denom = np.where(np.abs(denom) < 1e-6, 1e-6, denom)
        diff_stack = (curr_frames - prev_frames) / denom

        # Per-pixel standardisation across time, matching original script
        diff_mean = diff_stack.mean(axis=0, keepdims=True)
        diff_std = diff_stack.std(axis=0, keepdims=True) + 1e-6
        diff_norm = (diff_stack - diff_mean) / diff_std

        raw_sub = curr_frames
        raw_mean = raw_sub.mean(axis=0, keepdims=True)
        raw_std = raw_sub.std(axis=0, keepdims=True) + 1e-6
        raw_norm = (raw_sub - raw_mean) / raw_std

        # Channels-first (N, 3, 36, 36) matching img.transpose((-1, 0, 1))
        diff_nchw = np.transpose(diff_norm, (0, 3, 1, 2)).astype(np.float32)
        raw_nchw = np.transpose(raw_norm, (0, 3, 1, 2)).astype(np.float32)
        return diff_nchw, raw_nchw

    def predict_frames(
        self,
        frames: List[np.ndarray],
        boxes: List[Optional[Tuple[int, int, int, int]]],
        batch_size: int = 128,
    ) -> dict:
        diff_frames, raw_frames = self.preprocess_face_crops(frames, boxes)
        if len(diff_frames) == 0:
            return {"scores": [], "aggregate": None, "median": None, "suspicious_mean": None}

        model = self._load_model()
        raw_preds = model.predict([diff_frames, raw_frames], batch_size=batch_size, verbose=0)
        # DeepFakesON-Phys outputs genuine-like score in [0, 1] or fake probability depending on checkpoint;
        # clip to [0, 1] and convert to manipulation score (1 - genuine_score) when needed.
        scores = np.clip(np.asarray(raw_preds, dtype=np.float64).reshape(-1), 0.0, 1.0)

        sorted_scores = np.sort(scores)
        trim = max(1, len(sorted_scores) // 5)
        trimmed_mean = (
            sorted_scores[trim:-trim].mean()
            if len(sorted_scores) > trim * 2
            else sorted_scores.mean()
        )
        suspicious_mean = sorted_scores[-trim:].mean()
        aggregate = 0.70 * trimmed_mean + 0.30 * suspicious_mean

        return {
            "model_id": f"DeepFakesON-Phys ({self.checkpoint_path.name})",
            "scores": scores.tolist(),
            "aggregate": float(aggregate),
            "median": float(np.median(scores)),
            "suspicious_mean": float(suspicious_mean),
        }

    def predict_video(self, video_path: str) -> dict:
        from ..video_io import read_video
        from ..face_tracking import FaceTracker, face_box

        video = read_video(video_path)
        frames = video["frames"]
        tracker = FaceTracker()
        boxes = []
        try:
            for frame in frames:
                landmarks = tracker.detect(frame)
                boxes.append(
                    face_box(landmarks, frame.shape) if landmarks is not None else None
                )
        finally:
            tracker.close()

        return self.predict_frames(frames, boxes)
