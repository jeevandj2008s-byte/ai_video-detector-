from pathlib import Path
import cv2
import numpy as np

from .config import SETTINGS

ALLOWED_SUFFIXES = {".mp4", ".mov", ".avi", ".webm", ".mkv"}


class VideoValidationError(ValueError):
    pass


def validate_video(path: str) -> None:
    video_path = Path(path)

    if not video_path.exists():
        raise VideoValidationError("The uploaded video could not be found.")

    if video_path.suffix.lower() not in ALLOWED_SUFFIXES:
        raise VideoValidationError(
            "Unsupported format. Upload MP4, MOV, AVI, WebM or MKV."
        )

    size_mb = video_path.stat().st_size / (1024 * 1024)
    if size_mb > SETTINGS.max_video_mb:
        raise VideoValidationError(
            f"Video exceeds the {SETTINGS.max_video_mb} MB limit."
        )


def read_video(path: str):
    validate_video(path)

    capture = cv2.VideoCapture(path)
    if not capture.isOpened():
        raise VideoValidationError("OpenCV could not decode this video.")

    fps = float(capture.get(cv2.CAP_PROP_FPS))
    if not np.isfinite(fps) or fps < 1:
        fps = 30.0

    frame_count = int(capture.get(cv2.CAP_PROP_FRAME_COUNT))
    duration = frame_count / fps if frame_count > 0 else 0.0

    frames = []
    timestamps = []
    raw_size = None

    try:
        while len(frames) < SETTINGS.maximum_frames:
            success, frame = capture.read()
            if not success:
                break

            if raw_size is None:
                raw_size = (int(frame.shape[1]), int(frame.shape[0]))

            if frame.shape[1] > SETTINGS.processing_width:
                scale = SETTINGS.processing_width / frame.shape[1]
                frame = cv2.resize(
                    frame,
                    None,
                    fx=scale,
                    fy=scale,
                    interpolation=cv2.INTER_AREA,
                )

            frames.append(frame)
            timestamps.append(capture.get(cv2.CAP_PROP_POS_MSEC) / 1000.0)

            if timestamps[-1] >= SETTINGS.max_duration_seconds:
                break
    finally:
        capture.release()

    if len(frames) < int(SETTINGS.minimum_duration_seconds * fps):
        raise VideoValidationError(
            f"Use a clip of at least {SETTINGS.minimum_duration_seconds} seconds."
        )

    return {
        "frames": frames,
        "timestamps": np.asarray(timestamps),
        "fps": fps,
        "duration": min(duration, SETTINGS.max_duration_seconds),
        "raw_size": raw_size,
    }
