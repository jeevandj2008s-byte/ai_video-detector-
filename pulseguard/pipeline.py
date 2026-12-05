import numpy as np

from .explanations import STANDARD_DISCLAIMER, build_explanation
from .face_tracking import (
    FaceTracker,
    ROI_INDICES,
    extract_fallback_roi_rgb,
    face_box,
    polygon_mean_rgb,
)
from .fusion import fuse_scores
from .models.rppg_pos import (
    bandpass,
    calculate_coherence,
    compute_window_bpm_std,
    estimate_heart_rate,
    interpolate_missing,
    pos_signal,
)
from .quality import assess_quality
from .video_io import read_video


class PulseGuardPipeline:
    def __init__(self, visual_detector):
        self.visual_detector = visual_detector

    def analyse(self, video_path: str):
        video = read_video(video_path)
        frames = video["frames"]
        fps = video["fps"]

        tracker = FaceTracker()
        traces = {name: [] for name in ROI_INDICES}
        boxes = []

        try:
            for frame in frames:
                landmarks = tracker.detect(frame)

                if landmarks is None:
                    boxes.append(None)
                    for name in traces:
                        traces[name].append([np.nan, np.nan, np.nan])
                    continue

                boxes.append(face_box(landmarks, frame.shape))

                for name, indices in ROI_INDICES.items():
                    if len(landmarks) >= 468:
                        value = polygon_mean_rgb(frame, landmarks[indices])
                    else:
                        value = extract_fallback_roi_rgb(frame, landmarks, name)

                    if value is None:
                        value = [np.nan, np.nan, np.nan]
                    traces[name].append(value)
        finally:
            tracker.close()

        waveforms = {}
        heart_rates = {}
        snr_values = {}

        for name, values in traces.items():
            values = interpolate_missing(values)
            if values is None:
                continue

            waveform = bandpass(pos_signal(values, fps), fps)
            bpm, snr_db = estimate_heart_rate(waveform, fps)

            if bpm is not None:
                waveforms[name] = waveform
                heart_rates[name] = bpm
                snr_values[name] = snr_db

        quality = assess_quality(frames, boxes, fps)
        visual = self.visual_detector.predict(frames, boxes)

        if visual["aggregate"] is None:
            raise ValueError("No valid face crops were available for analysis.")

        bpm_values = list(heart_rates.values())
        snr_list = list(snr_values.values())
        valid_face_frames = sum(1 for b in boxes if b is not None)

        features = {
            "median_bpm": float(np.median(bpm_values)) if bpm_values else None,
            "bpm_spread": float(np.std(bpm_values)) if bpm_values else 99.0,
            "mean_snr_db": float(np.mean(snr_list)) if snr_list else -20.0,
            "max_snr_db": float(np.max(snr_list)) if snr_list else -20.0,
            "mean_coherence": calculate_coherence(waveforms, fps),
            "window_bpm_std": compute_window_bpm_std(waveforms, fps),
            "face_coverage_pct": round(
                100.0 * valid_face_frames / max(len(frames), 1), 1
            ),
        }

        result = fuse_scores(
            visual_score=visual["aggregate"],
            rppg_features=features,
            quality_weight=quality["weight"],
        )

        result.update(
            {
                "video": {
                    "fps": fps,
                    "duration": video["duration"],
                    "frames_processed": len(frames),
                    "raw_size": list(video["raw_size"]) if video["raw_size"] else None,
                },
                "physiology": features,
                "per_region_bpm": heart_rates,
                "quality": quality,
                "visual": visual,
                "waveforms": {
                    k: (v / (np.std(v) + 1e-9)).tolist()
                    for k, v in waveforms.items()
                },
            }
        )
        result["explanation"] = build_explanation(result)
        result["disclaimer"] = STANDARD_DISCLAIMER
        return result
