export interface VideoMetadata {
  fps: number;
  duration: number;
  frames_processed: number;
  raw_size: number[] | null;
}

export interface QualityMetrics {
  sharpness?: number;
  face_width?: number;
  motion_index?: number;
  face_coverage?: number;
  duration_seconds?: number;
  fps?: number;
}

export interface QualityReport {
  weight: number;
  warnings: string[];
  metrics: QualityMetrics;
}

export interface PhysiologyFeatures {
  median_bpm: number | null;
  bpm_spread: number;
  mean_snr_db: number;
  max_snr_db: number | null;
  mean_coherence: number;
  window_bpm_std: number;
  face_coverage_pct: number | null;
}

export interface VisualReport {
  model_id: string;
  scores: number[];
  aggregate: number | null;
  median: number | null;
  suspicious_mean: number | null;
}

export interface AnalysisResponse {
  label: "Likely Manipulated" | "No Strong Manipulation Signal" | "Uncertain";
  score: number;
  confidence: "Low" | "Medium" | "High";
  visual_score: number;
  rppg_evidence: number;
  quality_weight: number;
  explanation: string;
  disclaimer: string;
  video: VideoMetadata;
  physiology: PhysiologyFeatures;
  per_region_bpm: Record<string, number>;
  quality: QualityReport;
  visual: VisualReport;
  waveforms: Record<string, number[]>;
}
