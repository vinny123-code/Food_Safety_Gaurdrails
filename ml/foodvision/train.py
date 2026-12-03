"""Fine-tune the small YOLO26 detector after the approved dataset is prepared."""
from __future__ import annotations

import argparse
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DEFAULT_DATA = ROOT / "data.yaml"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=ROOT / "data-bootstrap.yaml")
    parser.add_argument("--model", default=os.getenv("FOODBRIDGE_BASE_MODEL", "yolo26n.pt"))
    parser.add_argument("--epochs", type=int, default=150)
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--batch", default="-1", help="-1 lets Ultralytics auto-size the batch")
    parser.add_argument("--device", default=os.getenv("FOODBRIDGE_DEVICE", ""), help="0, cpu, mps, or blank for auto")
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--seed", type=int, default=2026)
    parser.add_argument("--name", default="foodbridge-yolo26n-bootstrap")
    args = parser.parse_args()

    if not args.data.is_file():
        raise SystemExit(f"Dataset YAML not found: {args.data}")
    dataset_root = (args.data.parent / "../../datasets/foodbridge-v1").resolve()
    if not (dataset_root / "images/train").is_dir() or not any((dataset_root / "images/train").iterdir()):
        raise SystemExit("No training images found. Prepare an approved, labeled dataset first; no model will be trained on placeholder data.")
    try:
        from ultralytics import YOLO
    except ImportError as error:
        raise SystemExit("Install ml/foodvision/requirements.txt in a dedicated Python environment first.") from error

    model = YOLO(args.model)  # official pretrained initialization; download occurs only when training is explicitly run
    batch: int | str = int(args.batch) if args.batch.lstrip("-").isdigit() else args.batch
    model.train(
        data=str(args.data.resolve()),
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=batch,
        device=args.device or None,
        workers=args.workers,
        seed=args.seed,
        deterministic=True,
        optimizer="AdamW",
        lr0=0.001,
        cos_lr=True,
        patience=25,
        amp=True,
        cache=False,
        plots=True,
        save=True,
        project=str(ROOT / "runs"),
        name=args.name,
        exist_ok=False,
        close_mosaic=10,
        mosaic=0.5,
        mixup=0.05,
        degrees=4.0,
        translate=0.08,
        scale=0.35,
        fliplr=0.5,
        flipud=0.0,
        hsv_h=0.01,
        hsv_s=0.25,
        hsv_v=0.25,
        rect=False,
    )
    print(f"Best checkpoint: {ROOT / 'runs' / args.name / 'weights' / 'best.pt'}")
    print("Do not deploy until the event-isolated test split meets the acceptance gates in README.md.")


if __name__ == "__main__":
    main()
