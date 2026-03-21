@echo off
title FoodBridge - Python Voice Agent (GetStream + OpenAI)
color 0D

echo.
echo  ============================================
echo   FoodBridge Ultra - Python Voice Agent
echo   YOLOv8 + OpenAI GPT-4o-mini + GetStream
echo  ============================================
echo.

cd /d "C:\Users\HP\OneDrive\Desktop\Food_Production\Food_Inside\food_detection_and_calories_estimator"

echo  Checking .env file...
if not exist .env (
    echo.
    echo  Creating .env file - you need to fill in your API keys!
    echo.
    (
        echo STREAM_API_KEY=your_getstream_api_key_here
        echo STREAM_API_SECRET=your_getstream_api_secret_here
        echo OPENAI_API_KEY=sk-your_openai_key_here
        echo USDA_API_KEY=DEMO_KEY
    ) > .env
    echo  .env file created at:
    echo  %cd%\.env
    echo.
    echo  Please open this file and add your API keys:
    echo   - STREAM_API_KEY  from: https://getstream.io
    echo   - OPENAI_API_KEY  from: https://platform.openai.com/api-keys
    echo   - USDA_API_KEY    from: https://fdc.nal.usda.gov/api-key-signup.html
    echo.
    pause
)

echo.
echo  Checking uv package manager...
uv --version >nul 2>&1
if %errorlevel% neq 0 (
    echo  uv not found. Installing uv...
    pip install uv
)

echo.
echo  Installing Python dependencies via uv...
uv sync

echo.
echo  ============================================
echo   Starting Voice Agent...
echo   A browser window will open automatically
echo   Point your camera at food and speak!
echo   Press Ctrl+C to stop
echo  ============================================
echo.

uv run python main.py

pause
