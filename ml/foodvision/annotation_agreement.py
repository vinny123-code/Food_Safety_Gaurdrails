"""Compare double-annotated YOLO boxes and report class-aware match F1."""
from __future__ import annotations

import argparse
from pathlib import Path


def parse(path: Path) -> list[tuple[int, tuple[float, float, float, float]]]:
    boxes = []
    for line_no, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        fields = line.split()
        if len(fields) != 5:
            raise ValueError(f"{path}:{line_no}: expected class_id x_center y_center width height")
        cls = int(fields[0])
        x, y, w, h = map(float, fields[1:])
        boxes.append((cls, (x - w / 2, y - h / 2, x + w / 2, y + h / 2)))
    return boxes


def iou(a, b) -> float:
    left, top = max(a[0], b[0]), max(a[1], b[1])
    right, bottom = min(a[2], b[2]), min(a[3], b[3])
    intersection = max(0.0, right - left) * max(0.0, bottom - top)
    area_a = max(0.0, a[2] - a[0]) * max(0.0, a[3] - a[1])
    area_b = max(0.0, b[2] - b[0]) * max(0.0, b[3] - b[1])
    return intersection / (area_a + area_b - intersection) if area_a + area_b > intersection else 0.0


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("annotator_a", type=Path)
    parser.add_argument("annotator_b", type=Path)
    parser.add_argument("--iou", type=float, default=0.5)
    parser.add_argument("--minimum", type=float, default=0.90)
    args = parser.parse_args()
    files_a = {path.name: path for path in args.annotator_a.glob("*.txt")}
    files_b = {path.name: path for path in args.annotator_b.glob("*.txt")}
    common = sorted(files_a.keys() & files_b.keys())
    if not common:
        raise SystemExit("No matching image label files found in both annotation directories.")
    tp = fp = fn = 0
    for name in common:
        a, b = parse(files_a[name]), parse(files_b[name])
        candidates = sorted(
            ((iou(box_a, box_b), ia, ib) for ia, (class_a, box_a) in enumerate(a) for ib, (class_b, box_b) in enumerate(b) if class_a == class_b),
            reverse=True,
        )
        matched_a, matched_b = set(), set()
        for overlap, ia, ib in candidates:
            if overlap >= args.iou and ia not in matched_a and ib not in matched_b:
                matched_a.add(ia)
                matched_b.add(ib)
        tp += len(matched_a)
        fp += len(b) - len(matched_b)
        fn += len(a) - len(matched_a)
    score = 2 * tp / (2 * tp + fp + fn) if 2 * tp + fp + fn else 1.0
    print(f"Matched images: {len(common)}; box F1 agreement at IoU {args.iou:.2f}: {score:.3f}")
    if score < args.minimum:
        raise SystemExit(f"Agreement is below {args.minimum:.0%}; adjudicate before scaling annotation.")


if __name__ == "__main__":
    main()
