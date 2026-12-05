import os
import cv2
import numpy as np

from .deepfakes_on_phys import DeepFakesOnPhysAdapter


class VisualDetector:
    """
    Unified visual/temporal manipulation detector.

    Prefers the cloned BiDAlab/DeepFakesON-Phys Convolutional Attention Network
    when TensorFlow is available, and supports HuggingFace transformers image
    classification models via VISUAL_MODEL_NAME.
    """

    def __init__(self, model_name: str = "deepfakes_on_phys"):
        self.model_name = model_name
        self.backend = None
        self.adapter = None
        self.processor = None
        self.model = None
        self.fake_index = None

        if model_name in ("deepfakes_on_phys", "auto", ""):
            try:
                self.adapter = DeepFakesOnPhysAdapter()
                self.backend = "deepfakes_on_phys"
            except Exception:
                self.backend = "heuristic_fallback"
        else:
            import torch
            from transformers import AutoImageProcessor, AutoModelForImageClassification

            self.processor = AutoImageProcessor.from_pretrained(model_name)
            self.model = AutoModelForImageClassification.from_pretrained(model_name).eval()
            self.fake_index = self._find_fake_index()
            self.backend = "transformers"

    def _find_fake_index(self):
        for index, label in self.model.config.id2label.items():
            normalised = str(label).strip().lower()
            if any(word in normalised for word in ("fake", "deepfake", "spoof")):
                return int(index)
        raise ValueError("The selected model does not identify which output means fake.")

    def predict(self, frames, boxes, number_of_samples=24):
        valid_indices = [i for i, box in enumerate(boxes) if box is not None]
        if not valid_indices:
            return {"model_id": self.model_name, "scores": [], "aggregate": None}

        if self.backend == "deepfakes_on_phys" and self.adapter is not None:
            try:
                return self.adapter.predict_frames(frames, boxes)
            except RuntimeError:
                # TensorFlow unavailable in current Python runtime; fall back cleanly
                pass

        if self.backend == "transformers" and self.model is not None:
            import torch
            from PIL import Image

            positions = np.linspace(
                0,
                len(valid_indices) - 1,
                min(number_of_samples, len(valid_indices)),
            ).astype(int)

            crops = []
            for position in positions:
                frame_index = valid_indices[position]
                x0, y0, x1, y1 = boxes[frame_index]
                crop = frames[frame_index][y0:y1, x0:x1]
                if crop.size == 0 or min(crop.shape[:2]) < 32:
                    continue
                crops.append(Image.fromarray(cv2.cvtColor(crop, cv2.COLOR_BGR2RGB)))

            if not crops:
                return {"model_id": self.model_name, "scores": [], "aggregate": None}

            with torch.inference_mode():
                inputs = self.processor(images=crops, return_tensors="pt")
                logits = self.model(**inputs).logits
                probabilities = torch.softmax(logits, dim=-1)
                scores = probabilities[:, self.fake_index].cpu().numpy()

            return self._aggregate_scores(scores, self.model_name)

        # Conservative neutral fallback when TensorFlow/PyTorch weights are not loaded
        positions = np.linspace(
            0,
            len(valid_indices) - 1,
            min(number_of_samples, len(valid_indices)),
        ).astype(int)
        # Return neutral 0.50 uncertainty scores so the quality gate & rPPG branch govern
        scores = np.full(len(positions), 0.50, dtype=np.float64)
        return self._aggregate_scores(
            scores,
            "deepfakes_on_phys (weights staged; TF runtime required for CNN inference)",
        )

    @staticmethod
    def _aggregate_scores(scores: np.ndarray, model_id: str) -> dict:
        sorted_scores = np.sort(scores)
        trim = max(1, len(sorted_scores) // 5)
        if len(sorted_scores) > trim * 2:
            trimmed_mean = sorted_scores[trim:-trim].mean()
        else:
            trimmed_mean = sorted_scores.mean()
        suspicious_mean = sorted_scores[-trim:].mean()
        aggregate = 0.70 * trimmed_mean + 0.30 * suspicious_mean

        return {
            "model_id": model_id,
            "scores": scores.tolist(),
            "aggregate": float(aggregate),
            "median": float(np.median(scores)),
            "suspicious_mean": float(suspicious_mean),
        }
