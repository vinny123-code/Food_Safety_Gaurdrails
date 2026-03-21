@echo off
title FoodBridge Ultra - Full Setup (First Time)
color 0A

echo.
echo  ====================================================
echo   FoodBridge Ultra - First Time Setup
echo   This will install ALL dependencies automatically
echo  ====================================================
echo.

REM ── Check Node.js ──
echo  [STEP 1] Checking Node.js...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo.
    echo  *** Node.js NOT FOUND ***
    echo.
    echo  Please install Node.js from: https://nodejs.org
    echo  Download the LTS version (green button)
    echo  After installing, run this file again.
    echo.
    pause
    exit /b
)
for /f "tokens=*" %%v in ('node --version') do echo  Node.js %%v - OK

REM ── Check Python ──
echo.
echo  [STEP 2] Checking Python...
python --version >nul 2>&1
if %errorlevel% neq 0 (
    color 0E
    echo  WARNING: Python not found. AI Scanner will run in demo mode.
    echo  For full YOLOv8 detection, install Python 3.12 from python.org
) else (
    for /f "tokens=*" %%v in ('python --version') do echo  Python %%v - OK
)

REM ── Install Node.js backend deps ──
echo.
echo  [STEP 3] Installing Node.js dependencies...
cd /d "C:\Users\HP\OneDrive\Desktop\Food_Production\backend"
npm install
if %errorlevel% neq 0 (
    color 0C
    echo  ERROR: npm install failed! Check your internet connection.
    pause
    exit /b
)
echo  Node.js packages installed OK

REM ── Install Python AI bridge deps ──
echo.
echo  [STEP 4] Installing Python packages...
python --version >nul 2>&1
if %errorlevel% equ 0 (
    pip install fastapi uvicorn httpx pillow python-dotenv ultralytics --quiet
    echo  Python packages installed OK
) else (
    echo  Skipping Python install (Python not found)
)

REM ── Create .env if not exists ──
echo.
echo  [STEP 5] Setting up environment files...
if not exist "C:\Users\HP\OneDrive\Desktop\Food_Production\backend\.env" (
    copy "C:\Users\HP\OneDrive\Desktop\Food_Production\backend\.env.example" "C:\Users\HP\OneDrive\Desktop\Food_Production\backend\.env"
    echo  Created backend\.env - add your API keys to this file
) else (
    echo  backend\.env already exists
)

echo.
echo  ====================================================
echo   SETUP COMPLETE!
echo  ====================================================
echo.
echo  HOW TO RUN:
echo.
echo    OPTION 1 (Website only - works without any API keys):
echo    Double-click: START_WEBSITE.bat
echo    Then open:    http://localhost:5000
echo.
echo    OPTION 2 (Website + Real YOLO AI detection):
echo    Step 1: Double-click START_WEBSITE.bat
echo    Step 2: Double-click START_AI_BRIDGE.bat (separate window)
echo    Then open: http://localhost:5000/pages/ai-scanner.html
echo.
echo    OPTION 3 (Full stack - all features):
echo    Step 1: Double-click START_WEBSITE.bat
echo    Step 2: Double-click START_AI_BRIDGE.bat
echo    Step 3: Add API keys to backend\.env (see HOW_TO_RUN.txt)
echo.
echo  FILES TO EDIT (for real data):
echo    backend\.env       - Add Firebase, Twilio, SendGrid keys
echo    js\firebase-config.js line 10-17 - Add Firebase web config
echo.
echo  Opening HOW_TO_RUN.txt for full instructions...
timeout /t 3 /nobreak >nul
start notepad "C:\Users\HP\OneDrive\Desktop\Food_Production\HOW_TO_RUN.txt"

echo.
pause
