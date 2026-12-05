import numpy as np
from pulseguard.quality import assess_quality


def test_no_faces_returns_zero_weight():
    frames = [np.zeros((240, 320, 3), dtype=np.uint8) for _ in range(30)]
    boxes = [None] * 30
    res = assess_quality(frames, boxes, fps=30.0)
    assert res["weight"] == 0.0
    assert "No stable face was detected." in res["warnings"]


def test_small_blurry_face_reduces_weight():
    frames = [np.full((240, 320, 3), 128, dtype=np.uint8) for _ in range(150)]
    boxes = [(10, 10, 80, 80)] * 150  # width 70 < 120, flat grey => sharpness 0
    res = assess_quality(frames, boxes, fps=30.0)
    assert res["weight"] < 0.20
    assert any("too small" in w for w in res["warnings"])
