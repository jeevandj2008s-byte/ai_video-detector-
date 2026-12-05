import cv2
import numpy as np


def assess_quality(frames, boxes, fps):
    valid = [(index, box) for index, box in enumerate(boxes) if box is not None]

    if not valid:
        return {
            "weight": 0.0,
            "warnings": ["No stable face was detected."],
            "metrics": {},
        }

    sharpness_values = []
    centres = []
    widths = []

    step = max(1, len(valid) // 20)

    for index, box in valid[::step]:
        x0, y0, x1, y1 = box
        crop = frames[index][y0:y1, x0:x1]
        if crop.size == 0:
            continue

        grey = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        sharpness_values.append(cv2.Laplacian(grey, cv2.CV_64F).var())
        centres.append(((x0 + x1) / 2, (y0 + y1) / 2))
        widths.append(x1 - x0)

    sharpness = float(np.median(sharpness_values)) if sharpness_values else 0.0
    face_width = float(np.median(widths)) if widths else 0.0

    motion = 0.0
    if len(centres) > 1 and face_width > 0:
        centres_arr = np.asarray(centres)
        displacement = np.linalg.norm(np.diff(centres_arr, axis=0), axis=1)
        motion = float(np.median(displacement) / face_width)

    coverage = len(valid) / max(len(frames), 1)
    duration = len(frames) / fps

    weight = 1.0
    warnings = []

    if sharpness < 60:
        weight *= 0.35
        warnings.append("The video is blurred or heavily compressed.")
    elif sharpness < 150:
        weight *= 0.70
        warnings.append("Moderate blur or compression was detected.")

    if face_width < 120:
        weight *= 0.40
        warnings.append("The face is too small for reliable pulse extraction.")

    if motion > 0.02:
        weight *= 0.50
        warnings.append("Head or camera movement reduced signal reliability.")

    if coverage < 0.80:
        weight *= coverage
        warnings.append("The face could not be tracked throughout the clip.")

    if duration < 10:
        weight *= 0.60
        warnings.append("A 10-30 second clip gives a more stable spectrum.")

    if fps < 20:
        weight *= 0.60
        warnings.append("The video frame rate is low.")

    return {
        "weight": float(np.clip(weight, 0.0, 1.0)),
        "warnings": warnings,
        "metrics": {
            "sharpness": round(sharpness, 1),
            "face_width": round(face_width, 1),
            "motion_index": round(motion, 4),
            "face_coverage": round(coverage, 3),
            "duration_seconds": round(duration, 1),
            "fps": round(fps, 2),
        },
    }
