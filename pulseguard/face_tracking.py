from pathlib import Path
import cv2
import numpy as np

try:
    import mediapipe as mp
    HAS_MEDIAPIPE = hasattr(mp, "solutions") and hasattr(mp.solutions, "face_mesh")
except ImportError:
    mp = None
    HAS_MEDIAPIPE = False


ROI_INDICES = {
    "forehead": [10, 338, 297, 332, 284, 251, 109, 67, 103, 54, 21],
    "left_cheek": [116, 123, 147, 213, 192, 214, 205, 36, 142],
    "right_cheek": [345, 352, 376, 433, 416, 434, 425, 266, 371],
}


class FaceTracker:
    """Tracks the prominent face using MediaPipe Face Mesh with OpenCV Haar fallback."""

    def __init__(self):
        self._use_mediapipe = HAS_MEDIAPIPE
        self.mesh = None
        self.cascade = None

        if self._use_mediapipe:
            self.mesh = mp.solutions.face_mesh.FaceMesh(
                static_image_mode=False,
                max_num_faces=1,
                refine_landmarks=True,
                min_detection_confidence=0.55,
                min_tracking_confidence=0.55,
            )
        else:
            cascade_path = Path(cv2.data.haarcascades) / "haarcascade_frontalface_default.xml"
            self.cascade = cv2.CascadeClassifier(str(cascade_path))

    def close(self):
        if self.mesh is not None:
            self.mesh.close()

    def detect(self, frame):
        if self._use_mediapipe and self.mesh is not None:
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            result = self.mesh.process(rgb)
            if not result.multi_face_landmarks:
                return None

            height, width = frame.shape[:2]
            landmarks = result.multi_face_landmarks[0].landmark
            return np.asarray(
                [[point.x * width, point.y * height] for point in landmarks],
                dtype=np.float32,
            )

        # OpenCV Haar cascade fallback returns a 4-corner bounding box
        if self.cascade is None or self.cascade.empty():
            return None

        grey = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        faces = self.cascade.detectMultiScale(
            grey, scaleFactor=1.1, minNeighbors=4, minSize=(48, 48)
        )
        if len(faces) == 0:
            return None

        x, y, w, h = max(faces, key=lambda rect: rect[2] * rect[3])
        return np.asarray(
            [[x, y], [x + w, y], [x + w, y + h], [x, y + h]],
            dtype=np.float32,
        )


def polygon_mean_rgb(frame, points):
    mask = np.zeros(frame.shape[:2], dtype=np.uint8)
    hull = cv2.convexHull(points.astype(np.int32))
    cv2.fillConvexPoly(mask, hull, 255)
    mask = cv2.erode(mask, np.ones((5, 5), np.uint8), iterations=1)

    if np.count_nonzero(mask) < 50:
        return None

    blue, green, red = cv2.mean(frame, mask=mask)[:3]
    return np.asarray([red, green, blue], dtype=np.float64)


def extract_fallback_roi_rgb(frame, bbox_points, region_name: str):
    """Extracts forehead/cheek RGB from a 4-point Haar bounding box when MediaPipe is absent."""
    x0, y0 = bbox_points.min(axis=0)
    x1, y1 = bbox_points.max(axis=0)
    w = x1 - x0
    h = y1 - y0
    fh, fw = frame.shape[:2]

    if region_name == "forehead":
        rx0, ry0, rx1, ry1 = x0 + 0.25 * w, y0 + 0.08 * h, x0 + 0.75 * w, y0 + 0.28 * h
    elif region_name == "left_cheek":
        rx0, ry0, rx1, ry1 = x0 + 0.15 * w, y0 + 0.45 * h, x0 + 0.38 * w, y0 + 0.72 * h
    else:  # right_cheek
        rx0, ry0, rx1, ry1 = x0 + 0.62 * w, y0 + 0.45 * h, x0 + 0.85 * w, y0 + 0.72 * h

    ix0, iy0 = max(0, int(rx0)), max(0, int(ry0))
    ix1, iy1 = min(fw, int(rx1)), min(fh, int(ry1))
    crop = frame[iy0:iy1, ix0:ix1]
    if crop.size == 0 or crop.shape[0] < 4 or crop.shape[1] < 4:
        return None
    blue, green, red = cv2.mean(crop)[:3]
    return np.asarray([red, green, blue], dtype=np.float64)


def face_box(landmarks, frame_shape, padding=0.20):
    x0, y0 = landmarks.min(axis=0)
    x1, y1 = landmarks.max(axis=0)

    width = x1 - x0
    height = y1 - y0

    x0 -= width * padding
    x1 += width * padding
    y0 -= height * padding
    y1 += height * padding

    frame_height, frame_width = frame_shape[:2]

    return (
        max(0, int(x0)),
        max(0, int(y0)),
        min(frame_width, int(x1)),
        min(frame_height, int(y1)),
    )
