"""Shared YOLO26 inference and cautious donation-pre-screening post-processing."""
from __future__ import annotations

import os
from collections import Counter
from pathlib import Path
from typing import Any

from PIL import Image, ImageStat
import yaml

ROOT = Path(__file__).resolve().parent
WEIGHTS = Path(os.getenv("FOODBRIDGE_YOLO_WEIGHTS", str(ROOT / "weights" / "best.pt"))).expanduser()
PROJECT_ROOT = ROOT.parents[1]
COCO_BASELINE_WEIGHTS = Path(os.getenv("FOODBRIDGE_COCO_BASELINE_WEIGHTS", str(PROJECT_ROOT / "backend" / "yolov8n.pt"))).expanduser()
EDIBLE_THRESHOLD = float(os.getenv("FOODBRIDGE_EDIBLE_CONF", "0.35"))
SAFETY_THRESHOLD = float(os.getenv("FOODBRIDGE_SAFETY_CONF", "0.25"))
PACKAGING_THRESHOLD = float(os.getenv("FOODBRIDGE_PACKAGING_CONF", "0.35"))
SAFETY_CLASSES = {"spoiled_food", "mold_visible", "opened_package", "damaged_package", "expired_label", "mixed_food_waste", "packaging_open_or_damaged", "mold_like_visual_cue", "deterioration_visual_cue"}
PACKAGING_CLASSES = {"steel_container", "plastic_container", "paper_container", "aluminum_foil", "glass_jar", "food_tray", "food_bag", "sealed_meal_box", "food_container"}
EDIBLE_CLASSES = {
    "cooked_meal", "rice", "bread", "roti_flatbread", "sandwich", "pizza", "curry", "dal",
    "vegetables_cooked", "fruits", "fruits_cut", "vegetables_raw", "raw_vegetables", "salad", "dairy",
    "sweets_dessert", "bakery_item", "beverage_bottled", "beverage_canned", "packaged_snack", "canned_food",
    "cooked_food", "bread_bakery", "sandwich_wrap", "whole_fruit", "cut_fruit", "cooked_vegetables_salad",
    "beverage_container", "packaged_food",
}
CATEGORY_BY_CLASS = {
    **{name: "cooked" for name in {"cooked_meal", "rice", "roti_flatbread", "curry", "dal", "vegetables_cooked"}},
    **{name: "bakery" for name in {"bread", "sandwich", "pizza", "sweets_dessert", "bakery_item"}},
    **{name: "fresh" for name in {"fruits", "fruits_cut", "vegetables_raw", "salad"}},
    **{name: "dairy" for name in {"dairy"}},
    **{name: "beverages" for name in {"beverage_bottled", "beverage_canned"}},
    **{name: "packaged" for name in {"packaged_snack", "sealed_meal_box", "canned_food"}},
    **{name: "cooked" for name in {"cooked_food", "cooked_vegetables_salad"}},
    **{name: "bakery" for name in {"bread_bakery", "sandwich_wrap"}},
    **{name: "fresh" for name in {"whole_fruit", "cut_fruit"}},
    **{name: "beverages" for name in {"beverage_container"}},
    **{name: "packaged" for name in {"packaged_food"}},
}
COCO_BASELINE_FOODS = {
    "apple": "fresh", "banana": "fresh", "orange": "fresh", "broccoli": "fresh", "carrot": "fresh",
    "sandwich": "bakery", "pizza": "bakery", "donut": "bakery", "cake": "bakery", "hot dog": "cooked",
}


def load_model(weights: Path = WEIGHTS):
    from ultralytics import YOLO

    is_baseline = not weights.is_file()
    selected_weights = COCO_BASELINE_WEIGHTS if is_baseline else weights
    if not selected_weights.is_file():
        return None
    model = YOLO(str(selected_weights))
    names = model.names
    names = [names[index] for index in sorted(names)] if isinstance(names, dict) else list(names)
    accepted_taxonomies = {
        "bootstrap": ROOT / "taxonomy-bootstrap.yaml",
        "full": ROOT / "taxonomy.yaml",
    }
    expected = {}
    for label, taxonomy_path in accepted_taxonomies.items():
        taxonomy = yaml.safe_load(taxonomy_path.read_text(encoding="utf-8"))
        class_names = taxonomy["names"]
        expected[label] = [class_names[str(index)] if str(index) in class_names else class_names[index]
                           for index in range(len(class_names))]
    matched = [label for label, class_names in expected.items() if names == class_names]
    if not matched and is_baseline and COCO_BASELINE_WEIGHTS == selected_weights:
        model.foodbridge_taxonomy = "coco-baseline"
        model.foodbridge_model_path = str(selected_weights)
        return model
    if not matched:
        raise ValueError("FoodBridge model taxonomy mismatch: class names and order must match the approved bootstrap or full taxonomy")
    model.foodbridge_taxonomy = matched[0]
    model.foodbridge_model_path = str(selected_weights)
    return model


def _image_warnings(image: Image.Image) -> list[str]:
    grayscale = image.convert("L")
    stats = ImageStat.Stat(grayscale)
    warnings: list[str] = []
    if stats.mean[0] < 38:
        warnings.append("low_light")
    if stats.stddev[0] < 12:
        warnings.append("low_contrast_or_insufficient_detail")
    try:
        import cv2
        import numpy as np

        gray = np.asarray(grayscale)
        if float(cv2.Laplacian(gray, cv2.CV_64F).var()) < 18:
            warnings.append("possible_blur")
    except ImportError:
        pass
    return warnings


def _inside(point: tuple[float, float], box: list[float]) -> bool:
    return box[0] <= point[0] <= box[2] and box[1] <= point[1] <= box[3]


def detect_image(image: Image.Image, model: Any, *, imgsz: int = 640, device: str | None = None) -> dict[str, Any]:
    """Return detections in image pixel and normalized coordinates.

    Visible object counts are not weights or servings. Condition flags request a
    qualified human review and never constitute a safety decision.
    """
    image = image.convert("RGB")
    width, height = image.size
    if width < 32 or height < 32:
        raise ValueError("Images must be at least 32 by 32 pixels.")
    quality_warnings = _image_warnings(image)
    raw_results = model.predict(
        source=image,
        imgsz=imgsz,
        conf=SAFETY_THRESHOLD,
        iou=0.60,
        max_det=100,
        device=device,
        verbose=False,
    )
    result = raw_results[0] if raw_results else None
    raw_boxes = getattr(result, "boxes", None) if result is not None else None
    detections: list[dict[str, Any]] = []
    if raw_boxes is not None and len(raw_boxes):
        for index in range(len(raw_boxes)):
            class_id = int(raw_boxes.cls[index].item())
            confidence = float(raw_boxes.conf[index].item())
            name = str(result.names.get(class_id, f"class_{class_id}"))
            is_coco_baseline = getattr(model, "foodbridge_taxonomy", "") == "coco-baseline"
            if is_coco_baseline and name not in COCO_BASELINE_FOODS:
                continue
            threshold = SAFETY_THRESHOLD if name in SAFETY_CLASSES else PACKAGING_THRESHOLD if name in PACKAGING_CLASSES else EDIBLE_THRESHOLD
            if confidence < threshold:
                continue
            x1, y1, x2, y2 = [float(v) for v in raw_boxes.xyxy[index].tolist()]
            x1, x2 = max(0.0, min(width, x1)), max(0.0, min(width, x2))
            y1, y2 = max(0.0, min(height, y1)), max(0.0, min(height, y2))
            if x2 <= x1 or y2 <= y1:
                continue
            detections.append({
                "id": f"det-{len(detections) + 1}",
                "class_id": class_id,
                "class_name": name,
                "category": COCO_BASELINE_FOODS.get(name, CATEGORY_BY_CLASS.get(name, "unclassified")),
                "group": "safety_review" if name in SAFETY_CLASSES else "packaging" if name in PACKAGING_CLASSES else "edible_food" if name in EDIBLE_CLASSES or (is_coco_baseline and name in COCO_BASELINE_FOODS) else "non_food",
                "confidence": round(confidence, 4),
                "bbox_xyxy": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
                "bbox_normalized": [round(x1 / width, 6), round(y1 / height, 6), round(x2 / width, 6), round(y2 / height, 6)],
                "area_fraction": round(((x2 - x1) * (y2 - y1)) / (width * height), 6),
            })

    containers = [item for item in detections if item["class_name"] in PACKAGING_CLASSES]
    for item in detections:
        x1, y1, x2, y2 = item["bbox_xyxy"]
        center = ((x1 + x2) / 2, (y1 + y2) / 2)
        parent = next((container for container in containers if container is not item and _inside(center, container["bbox_xyxy"])), None)
        item["basket_id"] = parent["id"] if parent else "basket-1"

    counts = Counter(item["class_name"] for item in detections if item["group"] == "edible_food")
    condition_detections = [item for item in detections if item["class_name"] in SAFETY_CLASSES]
    safety_flags = [
        {
            "code": item["class_name"],
            "detection_id": item["id"],
            "confidence": item["confidence"],
            "message": {
                "spoiled_food": "Possible visible deterioration cue; isolate the item and request trained human inspection.",
                "mold_visible": "Possible mold-like appearance; isolate the item and request trained human inspection.",
                "opened_package": "Package appears open; inspect the seal and handling history in person.",
                "damaged_package": "Package damage may need review; inspect the contents and packaging in person.",
                "expired_label": "Read and verify the printed date manually; this model does not perform OCR or determine expiry.",
                "mixed_food_waste": "Possible food waste mixture; separate and inspect items in person.",
                "packaging_open_or_damaged": "Package appears open or damaged; inspect the seal and contents in person.",
                "mold_like_visual_cue": "Possible mold-like visual cue; isolate the item and request trained human inspection.",
                "deterioration_visual_cue": "Possible visible deterioration cue; isolate the item and request trained human inspection.",
            }[item["class_name"]],
        }
        for item in condition_detections
    ]
    if quality_warnings:
        safety_flags.append({"code": "image_quality", "confidence": None, "message": "Photo quality is limited; retake a clear, well-lit image and inspect the food in person."})
    if getattr(model, "foodbridge_taxonomy", "") == "coco-baseline":
        safety_flags.append({"code": "limited_food_coverage", "confidence": None, "message": "This general-purpose YOLO model detects only a few common foods. It cannot assess condition, packaging, quantity, or food safety; verify all items in person."})
    if not any(item["group"] == "edible_food" for item in detections):
        safety_flags.append({"code": "no_food_detection", "confidence": None, "message": "No donatable food was confidently identified; verify manually or retake the photo."})

    handling_instructions = ["Confirm food identity and actual quantity before creating a listing."]
    if any(item["class_name"] in {"cooked_meal", "rice", "curry", "dal", "vegetables_cooked", "dairy"} for item in detections):
        handling_instructions.append("Record preparation time and applicable temperature history; a photo cannot verify either.")
    if containers:
        handling_instructions.append("Inspect container integrity and label allergens and expiry information before handoff.")
    if safety_flags:
        handling_instructions.append("Hold for human review; this vision pre-screen does not approve or reject food safety.")

    return {
        "success": True,
        "mode": "yolo-coco-baseline" if getattr(model, "foodbridge_taxonomy", "") == "coco-baseline" else "yolo-custom",
        "model": "yolov8n-coco-limited-foods" if getattr(model, "foodbridge_taxonomy", "") == "coco-baseline" else "custom-foodbridge-yolo26",
        "image": {"width": width, "height": height, "quality_warnings": quality_warnings},
        "detections": detections,
        "donation_baskets": [{
            "basket_id": "basket-1",
            "container_detection_ids": [item["id"] for item in containers],
            "food_detection_ids": [item["id"] for item in detections if item["group"] == "edible_food"],
        }],
        "quantity_estimate": {
            "visible_item_counts": dict(counts),
            "unit": "visible_objects",
            "servings": None,
            "weight": None,
            "note": "Counts cover only detected visible objects. They are not weights, package contents, or serving counts; verify the real quantity manually.",
        },
        "packaging_types": sorted({item["class_name"] for item in containers}),
        "safety_flags": safety_flags,
        "human_review_required": bool(safety_flags) or getattr(model, "foodbridge_taxonomy", "") == "coco-baseline",
        "handling_instructions": handling_instructions,
        "decision": "pre_screen_only",
        "safety_certification": None,
    }
