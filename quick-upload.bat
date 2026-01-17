@echo off
echo ========================================
echo SmartKharch - Quick GitHub Upload
echo ========================================
echo.

echo Step 1: Initializing Git repository...
git init

echo Step 2: Adding your GitHub repository...
git remote add origin https://github.com/Anshi2111/Prime.git

echo Step 3: Adding all files...
git add .

echo Step 4: Creating commit...
git commit -m "SmartKharch: Complete personal finance app with AI guidance

- Production-ready React + Node.js application
- Real UPI payment integration for Indian users
- AI-powered financial guidance with explainable recommendations
- Advanced analytics with interactive charts
- Mobile-first responsive design with dark theme
- Comprehensive authentication and security features
- Complete documentation and setup guides"

echo Step 5: Pushing to GitHub...
git push -u origin main

echo.
if errorlevel 1 (
    echo ========================================
    echo If push failed, try these alternatives:
    echo 1. git push -u origin master
    echo 2. Or visit: https://github.com/Anshi2111/Prime
    echo    and use the web interface to upload files
    echo ========================================
) else (
    echo ========================================
    echo SUCCESS! Your project is now on GitHub!
    echo Visit: https://github.com/Anshi2111/Prime
    echo ========================================
)

pause