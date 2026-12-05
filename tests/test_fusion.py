from pulseguard.fusion import fuse_scores


def test_low_quality_forces_uncertainty():
    result = fuse_scores(
        visual_score=0.50,
        rppg_features={
            "mean_coherence": 0.20,
            "bpm_spread": 30.0,
            "mean_snr_db": -15.0,
            "window_bpm_std": 40.0,
            "median_bpm": 220.0,
        },
        quality_weight=0.10,
    )
    assert result["label"] == "Uncertain"
    assert result["confidence"] == "Low"


def test_strong_visual_signal_is_flagged():
    result = fuse_scores(
        visual_score=0.98,
        rppg_features={
            "mean_coherence": 0.60,
            "bpm_spread": 5.0,
            "mean_snr_db": 1.0,
            "window_bpm_std": 5.0,
            "median_bpm": 72.0,
        },
        quality_weight=0.80,
    )
    assert result["score"] > 0.65
    assert result["label"] == "Likely Manipulated"


def test_clean_physiological_and_visual_returns_no_strong_signal():
    result = fuse_scores(
        visual_score=0.10,
        rppg_features={
            "mean_coherence": 0.80,
            "bpm_spread": 2.0,
            "mean_snr_db": 5.0,
            "window_bpm_std": 3.0,
            "median_bpm": 68.0,
        },
        quality_weight=0.90,
    )
    assert result["label"] == "No Strong Manipulation Signal"
    assert result["score"] <= 0.25
