"""Run a bounded YOLO hyperparameter search against the validation split."""
from __future__ import annotations

import argparse
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=ROOT / "data-bootstrap.yaml")
    parser.add_argument("--model", default=os.getenv("FOODBRIDGE_BASE_MODEL", "yolo26n.pt"))
    parser.add_argument("--iterations", type=int, default=12)
    parser.add_argument("--epochs", type=int, default=30)
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--device", default=os.getenv("FOODBRIDGE_DEVICE", ""))
    args = parser.parse_args()
    if args.iterations < 1 or args.iterations > 50:
        raise SystemExit("Use 1–50 bounded trials; tune on val, then evaluate the test split once.")
    dataset_root = (args.data.parent / "../../datasets/foodbridge-v1").resolve()
    if not (dataset_root / "images/train").is_dir() or not (dataset_root / "images/val").is_dir():
        raise SystemExit("Approved train and validation images are required before tuning.")
    try:
        from ultralytics import YOLO
    except ImportError as error:
        raise SystemExit("Install ml/foodvision/requirements.txt first.") from error
    model = YOLO(args.model)
    model.tune(
        data=str(args.data.resolve()),
        iterations=args.iterations,
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=-1,
        device=args.device or None,
        optimizer="AdamW",
        seed=2026,
        cache=False,
        plots=False,
        save=True,
        val=True,
        project=str(ROOT / "runs"),
        name="foodbridge-hpo-bootstrap",
    )
    print("Tuning used the validation split only. Select a candidate, retrain with train.py, then run evaluate.py on test.")


if __name__ == "__main__":
    main()
