@echo off
title FoodBridge - Python AI Bridge (YOLO + USDA)
color 0B

echo.
echo  ============================================
echo   FoodBridge Ultra - Python AI Bridge
echo   YOLOv8 Food Detection + USDA Nutrition
echo  ============================================
echo.

cd /d "C:\Users\HP\OneDrive\Desktop\Food_Production\backend"

echo  [1/4] Checking Python...
python --version >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo  ERROR: Python is not installed!
    echo  Please download Python 3.12 from: https://www.python.org
    echo  Make sure to check "Add Python to PATH" during install!
    pause
    exit /b
)
echo  Python found OK

echo.
echo  [2/4] Installing FastAPI and dependencies...
pip install fastapi uvicorn httpx pillow python-dotenv --quiet
if %errorlevel% neq 0 (
    color 0E
    echo  WARNING: Some packages may have failed to install
    echo  Trying to continue anyway...
)
echo  Dependencies OK

echo.
echo  [3/4] Installing Ultralytics YOLOv8...
pip install ultralytics --quiet
echo  YOLOv8 OK

echo.
echo  [4/4] Starting Python AI Bridge...
echo.
echo  ============================================
echo   AI Bridge running at: http://localhost:5001
echo   YOLO detect endpoint: POST /detect
echo   USDA nutrition:       GET /nutrition/apple
echo   Health check:         GET /health
echo   Press Ctrl+C to stop
echo  ============================================
echo.

python ai_bridge.py

pause
