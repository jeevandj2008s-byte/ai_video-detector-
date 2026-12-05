def build_explanation(result: dict) -> str:
    label = result["label"]
    quality_weight = result["quality_weight"]
    visual_score = result["visual_score"]
    physiology = result.get("physiology", {})
    warnings = result.get("quality", {}).get("warnings", [])

    parts = []

    if label == "Uncertain":
        if quality_weight < 0.20:
            parts.append(
                "Signal quality was too low to make a reliable screening assessment, so the system returned Uncertain."
            )
        else:
            parts.append(
                "Visual and physiological signals did not cross a decisive threshold, resulting in an Uncertain screening result."
            )
    elif label == "Likely Manipulated":
        parts.append(
            f"The visual branch flagged elevated manipulation evidence ({visual_score * 100:.1f}%)."
        )
        if quality_weight >= 0.40 and result["rppg_evidence"] > 0.2:
            parts.append(
                "Physiological rPPG coherence across facial regions was also weak or inconsistent."
            )
    else:
        parts.append(
            f"No strong spatial or temporal manipulation signal was detected ({visual_score * 100:.1f}% visual score)."
        )
        bpm = physiology.get("median_bpm")
        if bpm is not None and quality_weight >= 0.40:
            parts.append(
                f"Facial pulse traces showed usable coherence with an estimated heart rate near {bpm:.0f} BPM."
            )

    if warnings:
        parts.append(f"Quality notes: {' '.join(warnings)}")

    return " ".join(parts)


STANDARD_DISCLAIMER = (
    "This is an experimental screening result, not forensic or legal proof of authenticity. "
    "Modern manipulated videos may preserve realistic pulse signals, and poor lighting or compression can mask real ones."
)
