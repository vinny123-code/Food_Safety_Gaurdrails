"""Export a trained detector; benchmark every target device before deployment."""
from __future__ import annotations

import argparse
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent
CALIBRATED_FORMATS = {"onnx", "engine", "openvino", "litert", "edgetpu", "saved_model"}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--weights", type=Path, required=True)
    parser.add_argument("--format", choices=["onnx", "engine", "coreml", "litert", "openvino"], default="onnx")
    parser.add_argument("--data", type=Path, default=ROOT / "data-bootstrap.yaml")
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--int8", action="store_true", help="Use representative calibration images where supported")
    parser.add_argument("--device", default=None)
    args = parser.parse_args()
    if not args.weights.is_file():
        raise SystemExit(f"Checkpoint not found: {args.weights}")
    if args.int8 and args.format in CALIBRATED_FORMATS and not args.data.is_file():
        raise SystemExit("INT8 export requires the representative dataset YAML for calibration.")
    try:
        from ultralytics import YOLO
    except ImportError as error:
        raise SystemExit("Install ml/foodvision/requirements.txt first.") from error

    model = YOLO(str(args.weights.resolve()))
    options = {"format": args.format, "imgsz": args.imgsz, "device": args.device}
    if args.int8:
        options["quantize"] = 8
        if args.format in CALIBRATED_FORMATS:
            config = yaml.safe_load(args.data.read_text(encoding="utf-8"))
            root = Path(config["path"])
            if not root.is_absolute():
                root = (args.data.parent / root).resolve()
            if not (root / config["val"]).is_dir():
                raise SystemExit("Calibration requires a real validation image set.")
            options["data"] = str(args.data.resolve())
            options["fraction"] = 0.25
    output = model.export(**options)
    print(f"Exported: {output}")
    print("Measure file size, peak memory, accuracy drift, and end-to-end latency on the actual phone/kitchen hardware before rollout.")


if __name__ == "__main__":
    main()
