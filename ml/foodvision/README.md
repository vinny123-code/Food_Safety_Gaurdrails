# FoodBridge YOLO food pre-screen

This folder contains a reproducible path from approved images and YOLO labels to a custom Ultralytics model, held-out evaluation, export, and the local FastAPI detector. It does **not** contain an annotated FoodBridge dataset or trained FoodBridge weights. The project does include a COCO-pretrained `yolov8n.pt` checkpoint, which the local service can use as a clearly labeled limited baseline when the custom checkpoint is absent. That baseline detects only common COCO food classes (apple, banana, orange, broccoli, carrot, sandwich, pizza, donut, cake, and hot dog). It cannot identify most meals, packaging, spoilage, expiry, quantity by weight, or food safety. For unsupported foods the web application may use Groq name suggestions. A custom FoodBridge checkpoint is required for the approved 18- or 35-class taxonomy.

The default model is **YOLO26n** for an edge-first starting point. YOLO26 is the current Ultralytics release and supports training and export to ONNX, TensorRT, CoreML, LiteRT/TFLite, and OpenVINO. A YOLO26s cloud/desktop experiment can be compared after the small model baseline. Do not claim the 150 ms or 20 MB target until it is measured on the actual mobile devices and exports. [Ultralytics model list](https://docs.ultralytics.com/models), [training](https://docs.ultralytics.com/modes/train), [export](https://docs.ultralytics.com/modes/export).

## Model readiness

The repo has no FoodBridge dataset, trained `.pt` checkpoint, or recorded metrics. **No custom model has been trained and no model performance is claimed.** `data-bootstrap.yaml` is the starting 18-class taxonomy. `data.yaml` is the 35-class expansion target. Training with empty placeholder directories is explicitly rejected.

## Coarse bootstrap taxonomy (18 classes)

Start here while fine-grained classes have too few quality examples. Names are intentionally broad; do not force a specific dish or risk diagnosis when the photo does not support it.

| ID | Class | Includes | Excludes / review |
|---:|---|---|---|
| 0 | `cooked_food` | Clearly visible cooked meals, rice, dal, curry | Do not infer ingredients, age, or storage history |
| 1 | `bread_bakery` | Bread, buns, pastries | Do not split subtypes before enough data |
| 2 | `roti_flatbread` | Roti, naan, chapati, other flatbreads | Label only when the flatbread is visible |
| 3 | `sandwich_wrap` | Sandwiches and wraps | Exclude packaging-only images |
| 4 | `pizza` | Pizza and visible slices | Exclude printed menus or pictures on boxes |
| 5 | `whole_fruit` | Whole fruit | Do not infer hidden fruit or weight |
| 6 | `cut_fruit` | Cut/sliced fruit | Do not infer freshness or edible condition |
| 7 | `raw_vegetables` | Uncooked visible vegetables | Exclude printed images and decorative plants |
| 8 | `cooked_vegetables_salad` | Cooked vegetables and salads | Keep mixed dishes broad until sufficient data |
| 9 | `dairy` | Visible dairy products | Exclude plant-based substitutes unless annotated separately |
| 10 | `beverage_container` | Bottled or canned beverages | Label the visible vessel, not assumed contents |
| 11 | `packaged_food` | Sealed meals and packaged snacks | Do not infer sealed contents when not visible |
| 12 | `food_container` | Containers or food trays holding donation items | Empty containers are hard negatives unless a separate container task is intended |
| 13 | `packaging_open_or_damaged` | Visible open seals, tears, dents, leaks | Human inspection required; not proof contents are unsafe |
| 14 | `mold_like_visual_cue` | Confirmed visible mold-like appearance | Mark ambiguous spots for review; never use as a safety verdict |
| 15 | `deterioration_visual_cue` | Human-verified visible deterioration cues | Do not label from age, color alone, or model guesses |
| 16 | `mixed_food_waste` | Mixed food with visible non-food waste | Label each identifiable food separately when possible |
| 17 | `non_food_item` | Utensils, trash, cleaning supplies, pets, empty plates | Include hard negatives; never label these as food |

## Full expansion taxonomy (35 classes)

IDs and ordering exactly match `taxonomy.yaml` and `data.yaml`. Each class should have at least **1,000–1,500 quality images** before fine-grained use; favor the higher end for visually variable cuisine classes.

| ID | Class | Examples | Exclusion rule |
|---:|---|---|---|
| 0 | `cooked_meal` | Mixed plated or boxed meals | Do not duplicate component labels unless clearly separable |
| 1 | `rice` | Cooked rice | Uncooked grain is not this class |
| 2 | `bread` | Loaves, buns | Flatbreads use ID 3 |
| 3 | `roti_flatbread` | Roti, chapati, naan | Exclude bread loaves |
| 4 | `sandwich` | Sandwiches | Wraps only if taxonomy rules extend them |
| 5 | `pizza` | Pizza and slices | Exclude printed images |
| 6 | `curry` | Visible curry dishes | Do not infer recipe or ingredients |
| 7 | `dal` | Lentil dal | Other soups remain `cooked_meal` |
| 8 | `vegetables_cooked` | Cooked vegetable sides | Raw produce goes to ID 11 |
| 9 | `fruits` | Whole fruit | Cut fruit goes to ID 10 |
| 10 | `fruits_cut` | Cut/sliced fruit | Do not infer freshness |
| 11 | `vegetables_raw` | Whole or uncut produce | Exclude plants/decor |
| 12 | `salad` | Prepared salads | Do not infer dressing/ingredients |
| 13 | `dairy` | Milk, yogurt, cheese | Label visible product only |
| 14 | `sweets_dessert` | Indian and global desserts | Bakery staples use ID 15 when taxonomy guidance says so |
| 15 | `bakery_item` | Pastries, cakes, breads | Apply consistent project annotation rules for overlaps |
| 16 | `beverage_bottled` | Bottled beverages | Bottle/container may also get ID 27 when relevant |
| 17 | `beverage_canned` | Canned beverages | Exclude unlabeled non-food cans |
| 18 | `packaged_snack` | Sealed packaged snacks | Open/damaged state also gets a condition label |
| 19 | `sealed_meal_box` | Closed meal boxes | Do not label hidden food contents |
| 20 | `canned_food` | Food cans/jars | Exclude cleaning/chemical containers |
| 21 | `steel_container` | Steel bowls/tiffins | Empty vessels are not donated food |
| 22 | `plastic_container` | Food-safe plastic tubs | Exclude generic plastic waste |
| 23 | `paper_container` | Paper food cartons | Exclude paper bags with no food context |
| 24 | `aluminum_foil` | Foil wrap around food | Label visible foil only |
| 25 | `glass_jar` | Food jars | Exclude empty unrelated glass |
| 26 | `food_tray` | Meal trays | Exclude empty trays unless container count is the task |
| 27 | `food_bag` | Bags holding food | Do not infer unseen contents |
| 28 | `spoiled_food` | Human-confirmed visible spoiled-food examples | Never infer from age; safety reviewer remains required |
| 29 | `mold_visible` | Confirmed visible mold | Ambiguous specks go to review queue, not forced labels |
| 30 | `opened_package` | Open package/seal | Not a safety verdict by itself |
| 31 | `damaged_package` | Torn, leaking, or damaged packaging | Not a safety verdict by itself |
| 32 | `expired_label` | Readable evidence of an expiry label to review | Model does not OCR or determine whether date has passed |
| 33 | `mixed_food_waste` | Food mixed with visible non-food waste | Do not label all mixed contents as one edible item |
| 34 | `non_food_item` | Hard negatives such as trash, utensils, cleaning items | Never count as donatable food |

For overlaps, the labeler handbook wins: a meal box can have one container box plus separate boxes for visible contents; an `opened_package` or `mold_visible` box is a separate condition annotation on the same scene. Keep labeler notes and adjudication in the edge-case log.

## Dataset plan and minimums

1. Collect restaurant/hotel kitchen, household donor, NGO handoff, and pickup-point photos across Indian and global cuisines. Use only assets with documented licenses permitting this use. User-uploaded photos need an explicit, separate opt-in for training; app analysis alone is not training consent.
2. Use a pseudonymous `event_id` for a donation event, kitchen session, or continuous camera sequence. Never include names, phone numbers, addresses, or other personal details in the manifest.
3. Before ingestion, redact faces, license plates, screens, receipts, and addresses; a human privacy reviewer must mark each image `passed`. Raw app photos are analyzed in memory and are not retained by this detector.
4. Aim for at least 1,500 independent, quality images per bootstrap class, spread across 100+ donation events where feasible. For the 35-class taxonomy aim for 1,000–1,500 images per fine class, with more for rice, mixed trays, and packaging. Maintain at least 3,000 human-confirmed positive examples for each safety-critical visible cue and at least 10,000 hard-negative images overall; no safety class ships based on synthetic examples alone.
5. Keep an event, kitchen, or video sequence wholly in one split. The preparation script assigns events deterministically to a nominal 70/20/10 split and copies approved images/labels to YOLO layout. Review class coverage after splitting; add events rather than moving individual frames across splits.
6. Use a 70% train, 20% validation, 10% test split. The test set remains untouched during HPO. Include low-light, flash, blur, reflections, occlusion, broad shots, and clutter in every split.
7. Synthetic images and augmentations are supplementary only. Keep synthetic derivatives in their original source split, record generator/version, and never let similar derivatives cross train/val/test.

### Dataset manifest

Copy `manifest-template.csv` and fill the exact columns. Paths are relative to the CSV or absolute; `license` records the exact source/license identifier. For user images, `consent` must be `granted`. Every row must have `privacy_review=passed`. The script refuses unlicensed, unconsented, unreviewed, unreadable, malformed, out-of-range, or cross-event duplicate samples.

```powershell
python ml/foodvision/prepare_dataset.py path/to/approved-manifest.csv --classes 18
```

Use `--classes 35` after labels are converted to the fine taxonomy. YOLO label rows are `class_id x_center y_center width height` with all four coordinates normalized to 0–1. Empty label files are valid hard negatives. Keep at least 90% box-F1 agreement on a double-annotated sample before scaling; measure matched label directories with `python ml/foodvision/annotation_agreement.py labels/reviewer-a labels/reviewer-b`. Adjudicate disagreements and log edge cases rather than forcing uncertain classes. Review `split-report.json` for classes missing from validation or test.

## Train, tune, evaluate, export

Create a dedicated Python environment and install `requirements.txt`. Training uses the YOLO26 nano checkpoint by default, auto batch sizing, AMP, modest lighting/geometry augmentation, seed 2026, and event-isolated train/validation data. Adjust `FOODBRIDGE_DEVICE` to `cpu`, `0`, `mps`, or another supported device after checking the installed hardware.

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r ml/foodvision/requirements.txt
python ml/foodvision/train.py --data ml/foodvision/data-bootstrap.yaml --epochs 150 --imgsz 640
python ml/foodvision/tune.py --data ml/foodvision/data-bootstrap.yaml --iterations 12 --epochs 30
python ml/foodvision/export.py --weights ml/foodvision/runs/foodbridge-yolo26n-bootstrap/weights/best.pt --format onnx --int8 --data ml/foodvision/data-bootstrap.yaml
python ml/foodvision/evaluate.py --weights ml/foodvision/runs/foodbridge-yolo26n-bootstrap/weights/best.pt --artifact ml/foodvision/runs/foodbridge-yolo26n-bootstrap/weights/best.onnx --data ml/foodvision/data-bootstrap.yaml
```

HPO searches the validation split only. Compare at least three reproducible seeds or configurations before selecting. After promotion, run evaluation exactly once on the locked test split. The evaluation creates `metrics.json`, `per_class.csv`, `dashboard.html`, and Ultralytics confusion-matrix/PR plots under `ml/foodvision/runs/`.

Acceptance targets from the product specification: mAP@0.5 ≥ 0.85, edible recall ≥ 0.90, unsafe-cue precision ≥ 0.85, no safety class below 0.75 F1 without enforced human review, edge inference under 150 ms/frame on named mid-range devices, and an exported model under 20 MB. `evaluate.py` reports which gates pass on its current test/device; do not treat desktop timing as mobile latency. Report per-class precision/recall/F1, false-negative rate for edible foods, safety false-positive rate (1 − precision), mAP@0.5, mAP@0.5:0.95, confusion matrix, memory, model size, and latency by image condition.

## Inference API

`backend/ai_bridge.py` exposes local `POST /detect` and `POST /detect/frame`. Both accept one base64 image frame and run stateless detection; callers can feed sampled Android/iOS or kitchen-camera frames. Stream sessions, device scheduling, and multi-object identity tracking belong in a per-camera client/service layer, not a single global model tracker shared between donors.

Response fields include detections with class IDs, class names, confidence, pixel and normalized bounding boxes; packaging classes; visible object counts; image-quality warnings; safety flags; `human_review_required`; suggested handling reminders; `decision: pre_screen_only`; and `safety_certification: null`. Visible detections are **not** serving, weight, food condition, or storage-history estimates. Expiry labels are not OCRed. Every detected condition routes to human review; no model response certifies or rejects food safety.

Node `/api/ai/vision` tries the custom local YOLO model first, then the limited COCO baseline. If neither returns a supported food, it may send the image to Groq for food-name and possible visible-condition-cue suggestions. Cloud results have no boxes or counts and cannot confirm freshness, spoilage, expiry, or safety. A human must inspect every condition cue; donors still confirm actual quantity, handling notes, expiry, and allergens before listing.

## Live model configuration

After training and human acceptance, copy the checkpoint into the ignored path `ml/foodvision/weights/best.pt` (or set `FOODBRIDGE_YOLO_WEIGHTS`). Install the Python dependencies, start the AI bridge, and check `/health` reports `model_loaded: true` before enabling local YOLO. Never point the service at a generic COCO checkpoint and present it as a trained FoodBridge model.

## Continuous learning and edge cases

Use `review_queue.py` only for images already redacted and consent-cleared. It records a hash, pseudonymous event ID, reason, and predicted labels; it does not copy the photo. Two reviewers resolve each issue, assign the corrected box/class, and add it to a new versioned dataset after adjudication. Re-run split assignment by event, leakage checks, training, and validation. Keep the production checkpoint immutable and version it with taxonomy, dataset manifest hash, training seed, Ultralytics version, evaluation report, export format, and device benchmarks. Monitor cuisine, packaging, lighting, and location slices; pause/rollback a release if safety precision or edible recall regresses.
