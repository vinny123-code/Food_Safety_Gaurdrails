"""Build a leakage-resistant YOLO dataset from an approved CSV manifest.

Manifest columns: image_path,label_path,event_id,source,license,consent,privacy_review
Paths may be absolute or relative to the manifest. Images are copied only after
license/consent/privacy gates pass. No names, phone numbers, or addresses belong
in this manifest.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import shutil
from collections import defaultdict
from pathlib import Path

from PIL import Image

SPLITS = ((70, "train"), (20, "val"), (10, "test"))
REQUIRED = {"image_path", "label_path", "event_id", "source", "license", "consent", "privacy_review"}


def stable_split(event_id: str) -> str:
    bucket = int(hashlib.sha256(event_id.encode("utf-8")).hexdigest()[:8], 16) % 100
    cursor = 0
    for size, name in SPLITS:
        cursor += size
        if bucket < cursor:
            return name
    raise AssertionError("Split percentages must sum to 100")


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def validate_label(path: Path, class_count: int) -> None:
    if not path.exists():
        raise ValueError(f"Missing label file: {path}")
    for line_no, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not raw.strip():
            continue
        fields = raw.split()
        if len(fields) != 5:
            raise ValueError(f"{path}:{line_no}: expected class_id x_center y_center width height")
        class_id = int(fields[0])
        coords = [float(value) for value in fields[1:]]
        if class_id < 0 or class_id >= class_count:
            raise ValueError(f"{path}:{line_no}: class id {class_id} is out of range")
        if any(value < 0 or value > 1 for value in coords):
            raise ValueError(f"{path}:{line_no}: normalized values must be within [0,1]")
        if coords[2] <= 0 or coords[3] <= 0:
            raise ValueError(f"{path}:{line_no}: box width and height must be positive")


def build(manifest: Path, output: Path, class_count: int = 35) -> dict[str, int]:
    with manifest.open(newline="", encoding="utf-8-sig") as stream:
        rows = list(csv.DictReader(stream))
    columns = set(rows[0]) if rows else set()
    missing = REQUIRED - columns
    if missing:
        raise ValueError(f"Manifest is missing columns: {', '.join(sorted(missing))}")
    if not rows:
        raise ValueError("Manifest has no samples.")

    base = manifest.parent
    hashes: dict[str, str] = {}
    groups: dict[str, set[str]] = defaultdict(set)
    staged = []
    for row_num, row in enumerate(rows, 2):
        event = row["event_id"].strip()
        if not event:
            raise ValueError(f"Manifest row {row_num}: event_id is required for split isolation.")
        if not row["license"].strip():
            raise ValueError(f"Manifest row {row_num}: source license/terms are required.")
        if row["source"].strip().lower() in {"user", "user_upload", "donation_upload"} and row["consent"].strip().lower() not in {"yes", "granted", "true"}:
            raise ValueError(f"Manifest row {row_num}: user-uploaded images require recorded training consent.")
        if row["privacy_review"].strip().lower() not in {"passed", "yes", "true"}:
            raise ValueError(f"Manifest row {row_num}: privacy review and face/plate redaction must pass first.")
        image = Path(row["image_path"])
        label = Path(row["label_path"])
        if not image.is_absolute():
            image = (base / image).resolve()
        if not label.is_absolute():
            label = (base / label).resolve()
        if not image.is_file():
            raise ValueError(f"Missing image: {image}")
        with Image.open(image) as opened:
            opened.verify()
        validate_label(label, class_count)
        image_hash = sha256_file(image)
        previous_event = hashes.get(image_hash)
        if previous_event is not None and previous_event != event:
            raise ValueError(f"Duplicate image content is assigned to multiple events: {image.name}")
        hashes[image_hash] = event
        groups[event].add(image_hash)
        staged.append((row, image, label, image_hash, event))

    output.mkdir(parents=True, exist_ok=True)
    counts = {name: 0 for _, name in SPLITS}
    class_counts = {name: [0] * class_count for _, name in SPLITS}
    for row, image, label, image_hash, event in staged:
        split = stable_split(event)
        name = f"{image_hash[:16]}{image.suffix.lower()}"
        image_dir = output / "images" / split
        label_dir = output / "labels" / split
        image_dir.mkdir(parents=True, exist_ok=True)
        label_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy2(image, image_dir / name)
        copied_label = label_dir / f"{Path(name).stem}.txt"
        shutil.copy2(label, copied_label)
        counts[split] += 1
        for line in copied_label.read_text(encoding="utf-8").splitlines():
            if line.strip():
                class_counts[split][int(line.split()[0])] += 1
    split_report = {
        "split_method": "stable sha256(event_id) bucket; all event images remain in one split",
        "image_counts": counts,
        "class_object_counts": class_counts,
        "classes_missing_from_val": [i for i, count in enumerate(class_counts["val"]) if count == 0],
        "classes_missing_from_test": [i for i, count in enumerate(class_counts["test"]) if count == 0],
    }
    (output / "split-report.json").write_text(json.dumps(split_report, indent=2), encoding="utf-8")
    return counts


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[2] / "datasets" / "foodbridge-v1")
    parser.add_argument("--classes", type=int, default=35)
    args = parser.parse_args()
    counts = build(args.manifest.resolve(), args.output.resolve(), args.classes)
    print("Prepared YOLO splits (events remain in one split):")
    for split, count in counts.items():
        print(f"  {split}: {count} images")


if __name__ == "__main__":
    main()
