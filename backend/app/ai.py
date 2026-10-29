"""Advisory road-damage detection using a public ONNX model."""

from functools import lru_cache
from io import BytesIO
import os
from pathlib import Path
import tempfile
from threading import Lock
from urllib.request import Request, urlopen

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps

MODEL_URL = (
    "https://huggingface.co/vinothvikas1987/pothole-detection-yolov8/"
    "resolve/b001687443175e43442f63bef4691c3546629def/best.onnx?download=true"
)
PACKAGED_MODEL_PATH = Path(__file__).with_name("road_damage.onnx")
MODEL_PATH = PACKAGED_MODEL_PATH if PACKAGED_MODEL_PATH.is_file() else Path(tempfile.gettempdir()) / "lattice-road-damage-yolov8s.onnx"
MODEL_SIZE = 640
MODEL_CLASSES = (
    "longitudinal_crack",
    "transverse_crack",
    "alligator_crack",
    "pothole",
    "other",
)
_MODEL_LOCK = Lock()


@lru_cache(maxsize=1)
def model_session() -> ort.InferenceSession:
    with _MODEL_LOCK:
        if not MODEL_PATH.is_file():
            temporary_path = MODEL_PATH.with_suffix(f".{os.getpid()}-{os.urandom(4).hex()}.download")
            request = Request(MODEL_URL, headers={"User-Agent": "LATTICE-road-reporting/1.0"})
            try:
                with urlopen(request, timeout=20) as response, temporary_path.open("wb") as output:
                    while chunk := response.read(1024 * 1024):
                        output.write(chunk)
                if temporary_path.stat().st_size < 1_000_000:
                    raise RuntimeError("The road-damage model download was incomplete")
                os.replace(temporary_path, MODEL_PATH)
            finally:
                temporary_path.unlink(missing_ok=True)
        options = ort.SessionOptions()
        options.intra_op_num_threads = 1
        options.inter_op_num_threads = 1
        return ort.InferenceSession(str(MODEL_PATH), sess_options=options, providers=["CPUExecutionProvider"])


def preprocess(image_bytes: bytes) -> tuple[np.ndarray, tuple[int, int, float, float, float]]:
    with Image.open(BytesIO(image_bytes)) as source:
        image = ImageOps.exif_transpose(source).convert("RGB")
    original_width, original_height = image.size
    scale = min(MODEL_SIZE / original_width, MODEL_SIZE / original_height)
    resized_width = max(1, round(original_width * scale))
    resized_height = max(1, round(original_height * scale))
    resized = image.resize((resized_width, resized_height), Image.Resampling.BILINEAR)
    canvas = Image.new("RGB", (MODEL_SIZE, MODEL_SIZE), (114, 114, 114))
    pad_x = (MODEL_SIZE - resized_width) // 2
    pad_y = (MODEL_SIZE - resized_height) // 2
    canvas.paste(resized, (pad_x, pad_y))
    tensor = np.asarray(canvas, dtype=np.float32) / 255.0
    tensor = np.transpose(tensor, (2, 0, 1))[None, ...]
    return tensor, (original_width, original_height, scale, pad_x, pad_y)


def intersection_over_union(left: np.ndarray, right: np.ndarray) -> float:
    x1 = max(float(left[0]), float(right[0]))
    y1 = max(float(left[1]), float(right[1]))
    x2 = min(float(left[2]), float(right[2]))
    y2 = min(float(left[3]), float(right[3]))
    intersection = max(0.0, x2 - x1) * max(0.0, y2 - y1)
    left_area = max(0.0, float(left[2] - left[0])) * max(0.0, float(left[3] - left[1]))
    right_area = max(0.0, float(right[2] - right[0])) * max(0.0, float(right[3] - right[1]))
    return intersection / max(left_area + right_area - intersection, 1e-9)


def decode_detections(output: np.ndarray, transform: tuple[int, int, float, float, float]) -> list[dict]:
    output = np.asarray(output)
    if output.ndim == 3:
        output = output[0]
    if output.ndim != 2:
        raise ValueError("The road-damage model returned an unsupported output shape")
    if output.shape[0] < output.shape[1] and output.shape[0] <= 64:
        output = output.T
    if output.shape[1] < 4 + len(MODEL_CLASSES):
        raise ValueError("The road-damage model returned too few class scores")

    original_width, original_height, scale, pad_x, pad_y = transform
    class_scores = output[:, 4 : 4 + len(MODEL_CLASSES)]
    class_ids = np.argmax(class_scores, axis=1)
    scores = class_scores[np.arange(len(class_scores)), class_ids]
    centers_x, centers_y, widths, heights = (output[:, index] for index in range(4))
    boxes = np.column_stack(
        (
            centers_x - widths / 2,
            centers_y - heights / 2,
            centers_x + widths / 2,
            centers_y + heights / 2,
        )
    )
    order = np.argsort(scores)[::-1]
    kept: list[int] = []
    for index in order:
        if scores[index] < 0.25:
            break
        if all(class_ids[index] != class_ids[other] or intersection_over_union(boxes[index], boxes[other]) < 0.45 for other in kept):
            kept.append(int(index))
        if len(kept) >= 100:
            break

    detections = []
    for index in kept:
        x1, y1, x2, y2 = boxes[index]
        x1 = min(max((float(x1) - pad_x) / scale, 0.0), float(original_width))
        y1 = min(max((float(y1) - pad_y) / scale, 0.0), float(original_height))
        x2 = min(max((float(x2) - pad_x) / scale, 0.0), float(original_width))
        y2 = min(max((float(y2) - pad_y) / scale, 0.0), float(original_height))
        if x2 <= x1 or y2 <= y1:
            continue
        detections.append(
            {
                "category": MODEL_CLASSES[int(class_ids[index])],
                "confidence": float(scores[index]),
                "area_ratio": ((x2 - x1) * (y2 - y1)) / (original_width * original_height),
            }
        )
    return detections


def analyze_road_image(image_bytes: bytes) -> dict:
    try:
        tensor, transform = preprocess(image_bytes)
        session = model_session()
        model_input = session.get_inputs()[0].name
        model_output = session.get_outputs()[0].name
        prediction = session.run([model_output], {model_input: tensor})[0]
        detections = decode_detections(prediction, transform)
        if not detections:
            return {
                "status": "no_detection",
                "suggested_category": None,
                "suggested_severity": None,
                "confidence": None,
                "detections": 0,
                "note": "No road damage was detected by the model. A reviewer should still inspect the photo.",
            }
        most_confident = max(detections, key=lambda item: item["confidence"])
        largest_area = max(item["area_ratio"] for item in detections)
        severity = "high" if largest_area >= 0.10 or len(detections) >= 3 else "moderate" if largest_area >= 0.03 or len(detections) >= 2 else "low"
        return {
            "status": "complete",
            "suggested_category": most_confident["category"],
            "suggested_severity": severity,
            "confidence": round(most_confident["confidence"], 4),
            "detections": len(detections),
            "note": "AI suggestions are advisory. Severity is a rough estimate from detected area and count; reviewer confirmation is required.",
        }
    except Exception:
        return {
            "status": "unavailable",
            "suggested_category": None,
            "suggested_severity": None,
            "confidence": None,
            "detections": 0,
            "note": "Image analysis is temporarily unavailable. A reviewer can still assess the report manually.",
        }
