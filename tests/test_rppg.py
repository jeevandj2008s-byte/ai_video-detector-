import numpy as np
from pulseguard.models.rppg_pos import (
    bandpass,
    calculate_coherence,
    estimate_heart_rate,
    interpolate_missing,
    pos_signal,
)


def test_interpolate_missing_handles_nans():
    arr = np.array([[1.0, 2.0, 3.0], [np.nan, np.nan, np.nan], [3.0, 4.0, 5.0]])
    out = interpolate_missing(arr)
    assert out is not None
    assert np.allclose(out[1], [2.0, 3.0, 4.0])


def test_pos_and_heart_rate_recovers_synthetic_72bpm():
    fps = 30.0
    t = np.arange(0, 12.0, 1.0 / fps)
    # 72 BPM = 1.2 Hz pulse modulated onto green channel
    pulse = 2.0 * np.sin(2 * np.pi * 1.2 * t)
    rgb = np.column_stack([
        120.0 + 0.2 * pulse,
        140.0 + pulse,
        100.0 + 0.1 * pulse,
    ])
    raw_pos = pos_signal(rgb, fps)
    filtered = bandpass(raw_pos, fps)
    bpm, snr_db = estimate_heart_rate(filtered, fps)
    assert bpm is not None
    assert abs(bpm - 72.0) < 6.0
    assert snr_db > 0.0

    coh = calculate_coherence({"forehead": filtered, "left_cheek": filtered}, fps)
    assert coh > 0.9
