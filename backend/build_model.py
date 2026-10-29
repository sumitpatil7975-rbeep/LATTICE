"""Fetch the pinned road-damage ONNX model into the Vercel function bundle."""

import os
from pathlib import Path
from urllib.request import Request, urlopen


MODEL_URL = (
    "https://huggingface.co/vinothvikas1987/pothole-detection-yolov8/"
    "resolve/b001687443175e43442f63bef4691c3546629def/best.onnx?download=true"
)
DESTINATION = Path(__file__).resolve().parent / "app" / "road_damage.onnx"


def main() -> None:
    temporary = DESTINATION.with_suffix(f".{os.getpid()}.download")
    request = Request(MODEL_URL, headers={"User-Agent": "LATTICE-road-reporting/1.0"})
    try:
        with urlopen(request, timeout=60) as response, temporary.open("wb") as output:
            while chunk := response.read(1024 * 1024):
                output.write(chunk)
        if temporary.stat().st_size < 1_000_000:
            raise RuntimeError("The road-damage model download was incomplete")
        os.replace(temporary, DESTINATION)
        print(f"Bundled road-damage model ({DESTINATION.stat().st_size} bytes)")
    finally:
        temporary.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
