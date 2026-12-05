import math
import numpy as np


def safe_logit(probability, epsilon=1e-6):
    probability = float(np.clip(probability, epsilon, 1 - epsilon))
    return math.log(probability / (1 - probability))


def sigmoid(value):
    return 1.0 / (1.0 + math.exp(-value))


def physiological_evidence(features):
    if not features:
        return 0.0

    score = 0.0
    score += 3.0 * (0.55 - features["mean_coherence"])
    score += 0.10 * (features["bpm_spread"] - 9.0)
    score += 0.20 * (-2.0 - features["mean_snr_db"])
    score += 0.06 * (features["window_bpm_std"] - 10.0)

    bpm = features.get("median_bpm")
    if bpm is not None and not 45 <= bpm <= 190:
        score += 0.80

    return float(np.clip(score, -1.5, 1.5))


def fuse_scores(visual_score, rppg_features, quality_weight):
    visual_logit = safe_logit(visual_score)
    rppg_logit = physiological_evidence(rppg_features)

    combined_logit = -0.35 + visual_logit + quality_weight * rppg_logit
    score = sigmoid(combined_logit)

    if quality_weight < 0.20:
        label = "Uncertain"
        confidence = "Low"
    elif score >= 0.85:
        label = "Likely Manipulated"
        confidence = "High"
    elif score >= 0.65:
        label = "Likely Manipulated"
        confidence = "Medium"
    elif score <= 0.25 and quality_weight >= 0.50:
        label = "No Strong Manipulation Signal"
        confidence = "Medium"
    else:
        label = "Uncertain"
        confidence = "Low"

    return {
        "label": label,
        "score": round(score, 4),
        "confidence": confidence,
        "visual_score": round(visual_score, 4),
        "rppg_evidence": round(rppg_logit, 4),
        "quality_weight": round(quality_weight, 4),
    }
