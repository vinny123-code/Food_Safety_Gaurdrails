@echo off
title FoodBridge - Local Website and Services
color 0A

echo.
echo  =============================================
echo   FoodBridge - Local Website and Service Check
echo  =============================================
echo.

node --version >nul 2>&1
if errorlevel 1 (
  echo Node.js is required. Install it, then run this file again.
  pause
  exit /b 1
)

python --version >nul 2>&1
if errorlevel 1 (
  echo Python is not installed. The website can still start, but local AI services will be unavailable.
)

netstat -aon | findstr ":5000 " >nul 2>&1
if not errorlevel 1 (
  echo Port 5000 is already in use. No process was stopped.
  echo Open http://localhost:5000 if FoodBridge is already running.
  pause
  exit /b 1
)
netstat -aon | findstr ":5001 " >nul 2>&1
if not errorlevel 1 (
  echo Port 5001 is already in use. No process was stopped.
  echo Check the local AI bridge before starting another copy.
  pause
  exit /b 1
)

cd /d "%~dp0backend"
if not exist .env (
  echo backend\.env is missing. Copy backend\.env.example and add your own service settings.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing the website dependencies for the first run...
  call npm install
  if errorlevel 1 (
    echo Dependency installation failed.
    pause
    exit /b 1
  )
)

python --version >nul 2>&1
if not errorlevel 1 (
  echo Starting the local AI bridge...
  start "FoodBridge AI Bridge" /min cmd /c "cd /d ""%~dp0backend"" && python ai_bridge.py"
  timeout /t 2 /nobreak >nul
)

start "" "http://localhost:5000"
echo Starting the FoodBridge website at http://localhost:5000
node server.js
pause