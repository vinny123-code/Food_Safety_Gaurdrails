@echo off
title FoodBridge - Python AI Bridge (Custom YOLO + USDA)
color 0B

echo.
echo  ============================================
echo   FoodBridge - Python AI Bridge
echo   Custom YOLO26 Food Detection + USDA
echo  ============================================
echo.

cd /d "%~dp0backend"

echo  [0/4] Checking port 5001...
netstat -aon | findstr ":5001 " >nul 2>&1
if %errorlevel% equ 0 (
    echo  Port 5001 is already occupied. The script will not stop another process.
    echo  If the AI bridge is already running, leave it in place.
    pause
    exit /b 1
)
echo  Port 5001 is available.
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
echo  [2/4] Installing Python AI dependencies...
pip install -r ..\ml\foodvision\requirements.txt --quiet
if %errorlevel% neq 0 (
    color 0E
    echo  WARNING: Some packages may have failed to install
    echo  Trying to continue anyway...
)
echo  Dependencies OK

echo.
echo  [3/4] Checking for trained FoodBridge model...
if not exist "..\ml\foodvision\weights\best.pt" (
    echo  No FoodBridge-trained checkpoint found. The limited COCO YOLO baseline will be used if yolov8n.pt is available in backend.
    echo  Prepare an approved dataset and train using ml\foodvision\train.py.
)

echo.
echo  [4/4] Starting Python AI Bridge...
echo.
echo  ============================================
echo   AI Bridge running at: http://localhost:5001
echo   YOLO frame endpoint:  POST /detect/frame
echo   YOLO still endpoint:  POST /detect
echo   USDA nutrition:       GET /nutrition/apple
echo   Health check:         GET /health
echo   Press Ctrl+C to stop
echo  ============================================
echo.

python ai_bridge.py

pause
