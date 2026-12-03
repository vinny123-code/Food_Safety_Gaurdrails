@echo off
setlocal EnableExtensions EnableDelayedExpansion
title FoodBridge Ultra - Starting...
color 0A

echo.
echo  ============================================
echo   FoodBridge Ultra - Starting Backend Server
echo  ============================================
echo.

echo  [0/4] Checking Node.js...
node --version >nul 2>&1
if errorlevel 1 (
    color 0C
    echo  ERROR: Node.js is not installed!
    echo  Please download from: https://nodejs.org
    pause
    exit /b 1
)
echo  Node.js found OK

echo.
echo  [1/4] Finding an available website port...
set "APP_PORT="
for /f %%P in ('node "%~dp0backend\find-available-port.js" 5000 5020 2^>nul') do set "APP_PORT=%%P"
if not defined APP_PORT (
    color 0C
    echo  ERROR: No available port was found between 5000 and 5020.
    echo  Check the local services or choose a different port range.
    pause
    exit /b 1
)
if not "%APP_PORT%"=="5000" echo  Port 5000 is occupied; using available port %APP_PORT%.
if "%APP_PORT%"=="5000" echo  Port 5000 is available.
set "PORT=%APP_PORT%"
set "FRONTEND_ORIGIN=http://localhost:%APP_PORT%"
echo.
cd /d "%~dp0backend"
if not exist .env (
    echo backend\.env is missing. Copy backend\.env.example and configure your services first.
    pause
    exit /b 1
)

echo.
echo  [2/4] Installing dependencies (first time only)...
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
echo  [3/4] Starting FoodBridge Ultra server...
echo.
echo  ============================================
echo   Website:     http://localhost:%APP_PORT%
echo   AI Scanner:  http://localhost:%APP_PORT%/pages/ai-scanner.html
echo   Live Track:  http://localhost:%APP_PORT%/pages/live-tracking.html
echo   Dashboard:   http://localhost:%APP_PORT%/pages/dashboard.html
echo   Press Ctrl+C to stop
echo  ============================================
echo.

timeout /t 2 /nobreak >nul
start "" "http://localhost:%APP_PORT%"

node server.js

pause
