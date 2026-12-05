from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    max_video_mb: int = 100
    max_duration_seconds: int = 30
    minimum_duration_seconds: int = 8
    maximum_frames: int = 900
    processing_width: int = 640

    minimum_face_coverage: float = 0.70
    minimum_face_width: int = 120
    minimum_rppg_quality: float = 0.40

    rppg_low_hz: float = 0.70
    rppg_high_hz: float = 4.00

    visual_samples: int = 24
    uncertain_low: float = 0.35
    uncertain_high: float = 0.65
    manipulated_threshold: float = 0.85


SETTINGS = Settings()
