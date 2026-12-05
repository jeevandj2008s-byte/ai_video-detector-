from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class VideoMetadata(BaseModel):
    fps: float
    duration: float
    frames_processed: int
    raw_size: Optional[List[int]] = None


class QualityMetrics(BaseModel):
    sharpness: Optional[float] = None
    face_width: Optional[float] = None
    motion_index: Optional[float] = None
    face_coverage: Optional[float] = None
    duration_seconds: Optional[float] = None
    fps: Optional[float] = None


class QualityReport(BaseModel):
    weight: float
    warnings: List[str] = Field(default_factory=list)
    metrics: QualityMetrics = Field(default_factory=QualityMetrics)


class PhysiologyFeatures(BaseModel):
    median_bpm: Optional[float] = None
    bpm_spread: float
    mean_snr_db: float
    max_snr_db: Optional[float] = None
    mean_coherence: float
    window_bpm_std: float
    face_coverage_pct: Optional[float] = None


class VisualReport(BaseModel):
    model_id: str = "deepfakes_on_phys"
    scores: List[float] = Field(default_factory=list)
    aggregate: Optional[float] = None
    median: Optional[float] = None
    suspicious_mean: Optional[float] = None


class AnalysisResponse(BaseModel):
    label: str
    score: float
    confidence: str
    visual_score: float
    rppg_evidence: float
    quality_weight: float
    explanation: str
    disclaimer: str
    video: VideoMetadata
    physiology: PhysiologyFeatures
    per_region_bpm: Dict[str, float] = Field(default_factory=dict)
    quality: QualityReport
    visual: VisualReport
    waveforms: Dict[str, List[float]] = Field(default_factory=dict)
