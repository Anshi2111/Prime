@echo off
echo ========================================
echo SmartKharch - GitHub Upload Script
echo ========================================
echo.

echo Checking if Git is installed...
git --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Git is not installed or not in PATH
    echo.
    echo Please follow these steps:
    echo 1. Go to: https://git-scm.com/download/windows
    echo 2. Download and install Git with default settings
    echo 3. Restart this command prompt
    echo 4. Run this script again
    echo.
    pause
    exit /b 1
)

echo Git is installed! ✓
echo.

echo Step 1: Initializing Git repository...
git init

echo Step 2: Adding your GitHub repository...
git remote add origin https://github.com/Anshi2111/Prime.git

echo Step 3: Checking what files we have...
git status

echo.
echo Step 4: Adding all files to staging...
git add .

echo.
echo Step 5: Creating initial commit...
git commit -m "SmartKharch: Complete personal finance app with AI guidance

✅ Production-ready React + Node.js application
✅ Real UPI payment integration for Indian users  
✅ AI-powered financial guidance with explainable recommendations
✅ Advanced analytics with interactive charts (Recharts)
✅ Mobile-first responsive design with dark theme
✅ Comprehensive authentication and security features
✅ Budget planning with percentage/fixed allocation
✅ Complete documentation and setup guides
✅ SQLite database with proper schema
✅ All features tested and working

Tech Stack: React 18, Node.js, Express, SQLite, JWT, bcrypt, Recharts
Features: Authentication, Budget Planning, UPI Payments, Analytics, AI Guidance"

echo.
echo Step 6: Pushing to GitHub...
git push -u origin main

if errorlevel 1 (
    echo.
    echo ========================================
    echo If push failed, trying alternative methods...
    echo ========================================
    echo.
    echo Trying to push to 'master' branch instead...
    git branch -M master
    git push -u origin master
    
    if errorlevel 1 (
        echo.
        echo ========================================
        echo Manual steps needed:
        echo ========================================
        echo 1. Go to: https://github.com/Anshi2111/Prime
        echo 2. If repository is empty, use web upload
        echo 3. Or try: git remote set-url origin https://Anshi2111@github.com/Anshi2111/Prime.git
        echo 4. Then run: git push -u origin main
        echo.
    )
) else (
    echo.
    echo ========================================
    echo SUCCESS! Your SmartKharch app is now on GitHub!
    echo ========================================
    echo.
    echo Repository URL: https://github.com/Anshi2111/Prime
    echo.
    echo Your complete personal finance app is now live with:
    echo ✅ Real UPI payment integration
    echo ✅ AI financial guidance
    echo ✅ Advanced analytics with charts
    echo ✅ Mobile-first responsive design
    echo ✅ Production-ready security features
    echo.
)

pause