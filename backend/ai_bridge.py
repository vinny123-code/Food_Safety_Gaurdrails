"""
FoodBridge Ultra — Python AI Agent Bridge
Connects Food_Inside/food_detection_and_calories_estimator to the Node.js backend
Runs as a FastAPI microservice on port 5001

How it works:
  - Node.js backend (port 5000) calls this service for YOLO detection
  - This service runs the food_detection.py + main.py logic
  - Returns JSON detection results to the frontend via the Node.js proxy

Usage:
  pip install fastapi uvicorn
  python ai_bridge.py

Then the Node.js backend at /api/yolo and /api/usda will proxy here.
"""

import sys
import os

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

import asyncio
import logging
import binascii
from typing import List, Dict, Any, Optional
import base64
import io
import time

# Add Food_Inside to path
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
FOOD_INSIDE_PATH = os.path.join(PROJECT_ROOT, 'Food_Inside', 'food_detection_and_calories_estimator')
sys.path.insert(0, PROJECT_ROOT)
sys.path.insert(1, FOOD_INSIDE_PATH)

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] %(message)s')
logger = logging.getLogger(__name__)

# ── Try to import FastAPI (install with: pip install fastapi uvicorn pillow httpx python-dotenv) ──
try:
    from fastapi import FastAPI, HTTPException
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.responses import JSONResponse
    from pydantic import BaseModel
    import uvicorn
    FASTAPI_AVAILABLE = True
except ImportError:
    FASTAPI_AVAILABLE = False
    logger.warning("FastAPI not installed. Run: pip install fastapi uvicorn")

# ── Try to import YOLO ──
try:
    from ultralytics import YOLO
    import numpy as np
    YOLO_AVAILABLE = True
    logger.info("✅ YOLOv8 available")
except ImportError:
    YOLO_AVAILABLE = False
    logger.warning("⚠️  Ultralytics not installed. Run: pip install ultralytics")

# ── Try to import PIL for image processing ──
try:
    from PIL import Image, UnidentifiedImageError
    PIL_AVAILABLE = True
except ImportError:
    PIL_AVAILABLE = False
    UnidentifiedImageError = Exception
    logger.warning("⚠️  Pillow not installed. Run: pip install Pillow")

# ── Try to import httpx for USDA API ──
try:
    import httpx
    HTTPX_AVAILABLE = True
except ImportError:
    HTTPX_AVAILABLE = False
    logger.warning("⚠️  httpx not installed. Run: pip install httpx")

# ── Load .env ──
try:
    from dotenv import load_dotenv
    load_dotenv(os.path.join(FOOD_INSIDE_PATH, '.env'))
    load_dotenv()
except ImportError:
    pass

USDA_API_KEY = os.getenv('USDA_API_KEY', '')
USDA_BASE    = 'https://api.nal.usda.gov/fdc/v1'

# ── FoodBridge custom YOLO model (loaded once at startup) ──
yolo_model = None

try:
    from ml.foodvision.inference import WEIGHTS as CUSTOM_YOLO_WEIGHTS, detect_image, load_model
except ImportError as import_error:
    CUSTOM_YOLO_WEIGHTS = os.getenv('FOODBRIDGE_YOLO_WEIGHTS', '')
    detect_image = None
    load_model = None
    logger.warning('FoodBridge vision module is unavailable: %s', import_error)


def load_yolo():
    global yolo_model
    if yolo_model is None and YOLO_AVAILABLE and load_model:
        try:
            if not os.path.isfile(CUSTOM_YOLO_WEIGHTS):
                logger.warning('Custom FoodBridge weights are not installed; attempting the limited COCO baseline.')
            yolo_model = load_model()
            if yolo_model is not None:
                logger.info('YOLO model loaded (%s): %s', yolo_model.foodbridge_taxonomy, yolo_model.foodbridge_model_path)
        except Exception as e:
            logger.error(f"❌ YOLO load error: {e}")
    return yolo_model


async def usda_lookup(food_name: str, portion_g: float = 100.0) -> Dict[str, Any]:
    """Mirrors search_food_calories() in main.py"""
    if not USDA_API_KEY or USDA_API_KEY == 'DEMO_KEY':
        return {'food_name': food_name, 'error': 'USDA API key is not configured', 'source': 'error'}
    if not HTTPX_AVAILABLE:
        return {'food_name': food_name, 'error': 'httpx is not installed', 'source': 'error'}
    try:
        async with httpx.AsyncClient() as client:
            r = await client.get(
                f"{USDA_BASE}/foods/search",
                params={'api_key': USDA_API_KEY, 'query': food_name, 'pageSize': 1,
                        'dataType': ['Survey (FNDDS)', 'Foundation', 'SR Legacy']},
                timeout=8.0
            )
            r.raise_for_status()
            data = r.json()
            if not data.get('foods'):
                return {'food_name': food_name, 'error': 'Food was not found in USDA FoodData Central', 'source': 'error'}

            item = data['foods'][0]
            nuts = {n['nutrientName']: n['value'] for n in item.get('foodNutrients', [])}
            cal100 = nuts.get('Energy', 0)
            return {
                'food_name': item.get('description', food_name),
                'calories':  round(cal100 * portion_g / 100, 1),
                'protein_g': round(nuts.get('Protein', 0) * portion_g / 100, 1),
                'carbs_g':   round(nuts.get('Carbohydrate, by difference', 0) * portion_g / 100, 1),
                'fat_g':     round(nuts.get('Total lipid (fat)', 0) * portion_g / 100, 1),
                'source': 'USDA',
            }
    except Exception as e:
        return {'food_name': food_name, 'error': str(e), 'source': 'error'}


if FASTAPI_AVAILABLE:
    app = FastAPI(title="FoodBridge AI Bridge", description="YOLO + USDA nutrition microservice", version="2.0")
    app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

    class DetectRequest(BaseModel):
        image_b64: Optional[str] = None  # base64 encoded image
        simulate: bool = False           # if true, return demo detections

    class NutritionRequest(BaseModel):
        food_name: str
        portion_g: float = 100.0

    @app.get("/health")
    async def health():
        return {
            "status": "ok",
            "yolo_library": YOLO_AVAILABLE,
            "yolo":  yolo_model is not None,
            "model_path": str(CUSTOM_YOLO_WEIGHTS),
            "model_loaded": yolo_model is not None,
            "taxonomy": getattr(yolo_model, "foodbridge_taxonomy", "not-loaded"),
            "model_file": getattr(yolo_model, "foodbridge_model_path", None),
            "httpx": HTTPX_AVAILABLE,
            "pil":   PIL_AVAILABLE,
            "usda_configured": bool(USDA_API_KEY and USDA_API_KEY != 'DEMO_KEY'),
        }

    @app.post("/detect")
    @app.post("/detect/frame")
    async def detect_food(req: DetectRequest):
        """
        Detect food in a base64-encoded image using YOLOv8.
        Mirrors FoodDetectionProcessor.process_image() in food_detection.py
        """
        if req.simulate:
            raise HTTPException(status_code=400, detail="Simulated detections are disabled")
        if not YOLO_AVAILABLE or not PIL_AVAILABLE or not detect_image:
            raise HTTPException(status_code=503, detail="Install ml/foodvision/requirements.txt and train/install the FoodBridge YOLO model to enable local detection")
        if not req.image_b64:
            raise HTTPException(status_code=400, detail="image_b64 is required")
        image_data = req.image_b64
        if image_data.startswith('data:'):
            if ',' not in image_data:
                raise HTTPException(status_code=400, detail="Invalid image data URL")
            image_data = image_data.split(',', 1)[1]
        try:
            img_bytes = base64.b64decode(image_data, validate=True)
        except (ValueError, binascii.Error):
            raise HTTPException(status_code=400, detail="Image data is not valid base64")
        if not img_bytes or len(img_bytes) > 8 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Image must be between 1 byte and 8 MB")

        try:
            model = load_yolo()
            if model is None:
                raise HTTPException(status_code=503, detail="Custom FoodBridge YOLO weights are not available. Train the model before enabling local detection.")
            image = Image.open(io.BytesIO(img_bytes)).convert('RGB')
            if image.width * image.height > 30_000_000:
                raise HTTPException(status_code=413, detail="Image dimensions exceed the 30 megapixel limit")
            return detect_image(image, model)

        except HTTPException:
            raise
        except (ValueError, UnidentifiedImageError) as e:
            raise HTTPException(status_code=400, detail=str(e))
        except Exception as e:
            logger.error(f"Detection error: {e}")
            raise HTTPException(status_code=500, detail="Local food detection failed. No safety decision was made.")

    @app.post("/nutrition")
    async def get_nutrition(req: NutritionRequest):
        """Direct USDA nutrition lookup"""
        result = await usda_lookup(req.food_name, req.portion_g)
        return {"success": True, "nutrition": result}

    @app.get("/nutrition/{food_name}")
    async def get_nutrition_get(food_name: str, portion_g: float = 100.0):
        result = await usda_lookup(food_name, portion_g)
        return {"success": True, "nutrition": result}

    # ── FOOD SAFETY GUARD ANALYSIS ──
    @app.post("/safety-analysis")
    async def analyze_food_safety(req: dict):
        raise HTTPException(status_code=503, detail="This service does not certify food safety. Use a qualified inspector and follow local food-safety requirements.")


def main():
    if not FASTAPI_AVAILABLE:
        print("❌ FastAPI not installed.")
        print("   Run: pip install fastapi uvicorn httpx pillow python-dotenv")
        print("")
        print("   Or install all deps:")
        print("   cd Food_Inside/food_detection_and_calories_estimator")
        print("   uv sync")
        sys.exit(1)

    # Pre-load YOLO model
    print("🔄 Loading YOLOv8 model...")
    load_yolo()

    print("")
    print("╔══════════════════════════════════════════╗")
    print("║  🤖 FoodBridge AI Bridge v2               ║")
    print("║  YOLO + USDA Nutrition Microservice       ║")
    print("║  http://localhost:5001                    ║")
    print("║                                           ║")
    print("║  Endpoints:                               ║")
    print("║    POST /detect      → YOLOv8 detection   ║")
    print("║    POST /nutrition   → USDA lookup        ║")
    print("║    GET  /health      → Status check       ║")
    print("╚══════════════════════════════════════════╝")
    print("")

    uvicorn.run(app, host="127.0.0.1", port=5001, log_level="warning")


if __name__ == "__main__":
    main()
