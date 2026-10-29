# Road-damage model

LATTICE uses the ONNX export of `vinothvikas1987/pothole-detection-yolov8`, pinned to revision `b001687443175e43442f63bef4691c3546629def`. The model card lists the Apache 2.0 license and five output classes: longitudinal crack, transverse crack, alligator crack, pothole, and other. The model card reports its own evaluation metrics; LATTICE has not independently validated those metrics for local roads.

Vercel's Python service build downloads the model into its function bundle. Local development downloads it on first analysis into the temporary directory. Uploaded report images are processed by the LATTICE API; only the model weights are fetched from Hugging Face.

The saved suggestion uses the highest-confidence detected category. Its rough severity estimate is a simple heuristic based on detected box area and count, not a calibrated safety rating. The `other` class can include varied objects and does not distinguish each supported hazard type. A reviewer must inspect the image and make the final decision.

Model source: [Hugging Face model card](https://huggingface.co/vinothvikas1987/pothole-detection-yolov8). The model card also documents known weaknesses in adverse weather, at night, and for thin cracks.
