"""Queue a redacted, consent-cleared edge case without copying the source photo."""
from __future__ import annotations

import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image", type=Path, help="Path to an already redacted and approved image")
    parser.add_argument("--reason", required=True, choices=["false_positive", "missed_food", "wrong_class", "poor_box", "low_light", "blur", "occlusion", "regional_food", "safety_review"])
    parser.add_argument("--prediction", default="[]", help="JSON list of model prediction labels only")
    parser.add_argument("--event-id", required=True, help="Pseudonymous event ID; do not use a person, business, or address")
    parser.add_argument("--privacy-review", required=True, choices=["passed"])
    parser.add_argument("--consent", required=True, choices=["granted", "public-license"])
    parser.add_argument("--approved-root", type=Path, required=True, help="Controlled folder containing only approved redacted review images")
    parser.add_argument("--queue", type=Path, default=Path(__file__).resolve().parent / "review-queue.jsonl")
    args = parser.parse_args()
    image = args.image.resolve()
    approved_root = args.approved_root.resolve()
    if not image.is_file():
        raise SystemExit(f"Image not found: {image}")
    if not image.is_relative_to(approved_root):
        raise SystemExit("The image must be inside --approved-root; raw/unreviewed images are not queued.")
    try:
        labels = json.loads(args.prediction)
    except json.JSONDecodeError as error:
        raise SystemExit("--prediction must be a JSON list of labels.") from error
    if not isinstance(labels, list) or any(not isinstance(label, str) for label in labels):
        raise SystemExit("--prediction must contain label strings only.")
    digest = hashlib.sha256(image.read_bytes()).hexdigest()
    record = {
        "queued_at": datetime.now(timezone.utc).isoformat(),
        "image_sha256": digest,
        "approved_image_path": image.relative_to(approved_root).as_posix(),
        "issue": args.reason,
        "predicted_labels": labels,
        "event_id": args.event_id,
        "privacy_review": args.privacy_review,
        "consent": args.consent,
        "review_state": "pending_two_person_review",
        "resolution": None,
    }
    args.queue.parent.mkdir(parents=True, exist_ok=True)
    with args.queue.open("a", encoding="utf-8") as stream:
        stream.write(json.dumps(record, ensure_ascii=False) + "\n")
    print(f"Queued redacted image digest {digest[:16]} for two-person review. Source image was not copied.")


if __name__ == "__main__":
    main()
