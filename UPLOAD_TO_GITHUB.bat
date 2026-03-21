@echo off
title FoodBridge Ultra - GitHub Upload Helper
color 0A
echo.
echo  ============================================
echo   FoodBridge Ultra - Upload to GitHub
echo  ============================================
echo.
echo  This will upload your project to GitHub so
echo  it can be deployed as a real live website.
echo.
echo  BEFORE RUNNING THIS:
echo  1. Install Git from: https://git-scm.com/download/win
echo  2. Create a FREE account at: https://github.com
echo  3. Create a new repo called: foodbridge-ultra
echo.
set /p GITHUB_USERNAME=Enter your GitHub username: 
echo.
echo  Setting up Git...

cd /d "C:\Users\HP\OneDrive\Desktop\Food_Production"

git init
git add .
git commit -m "FoodBridge Ultra v3 - AI Food Rescue Platform"
git branch -M main
git remote remove origin 2>nul
git remote add origin https://github.com/%GITHUB_USERNAME%/foodbridge-ultra.git
git push -u origin main

echo.
echo  ============================================
echo   SUCCESS! Your code is now on GitHub!
echo  ============================================
echo.
echo  Next steps:
echo  1. Go to https://render.com - deploy backend
echo  2. Go to https://vercel.com - deploy frontend
echo  3. Go to https://console.firebase.google.com
echo.
echo  See DEPLOY_LIVE_WEBSITE.txt for full instructions!
echo.
pause
