@echo off
title FoodBridge Ultra - Starting...
color 0A

echo.
echo  ============================================
echo   FoodBridge Ultra - Starting Backend Server
echo  ============================================
echo.

echo  [0/3] Clearing port 5000 if already in use...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5000 " 2^>nul') do (
    echo  Killing process %%a on port 5000...
    taskkill /PID %%a /F >nul 2>&1
)
timeout /t 2 /nobreak >nul
echo  Port 5000 is free!

echo.
cd /d "C:\Users\HP\OneDrive\Desktop\Food_Production\backend"

echo  [1/3] Checking Node.js...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo  ERROR: Node.js is not installed!
    echo  Please download from: https://nodejs.org
    pause
    exit /b
)
echo  Node.js found OK

echo.
echo  [2/3] Installing dependencies (first time only)...
if not exist node_modules (
    npm install
    if %errorlevel% neq 0 (
        color 0C
        echo  ERROR: npm install failed!
        pause
        exit /b
    )
)
echo  Dependencies OK

echo.
echo  [3/3] Starting FoodBridge Ultra server...
echo.
echo  ============================================
echo   Website:     http://localhost:5000
echo   AI Scanner:  http://localhost:5000/pages/ai-scanner.html
echo   Live Track:  http://localhost:5000/pages/live-tracking.html
echo   Dashboard:   http://localhost:5000/pages/dashboard.html
echo   Press Ctrl+C to stop
echo  ============================================
echo.

timeout /t 2 /nobreak >nul
start "" "http://localhost:5000"

node server.js

pause
