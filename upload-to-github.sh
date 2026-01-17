#!/bin/bash

echo "========================================"
echo "SmartKharch - GitHub Upload Script"
echo "========================================"
echo

# Check if Git is installed
if ! command -v git &> /dev/null; then
    echo "ERROR: Git is not installed"
    echo "Please install Git first:"
    echo "  - macOS: brew install git"
    echo "  - Ubuntu/Debian: sudo apt-get install git"
    echo "  - CentOS/RHEL: sudo yum install git"
    exit 1
fi

echo "Git is installed! ✓"
echo

echo "Initializing Git repository..."
git init

echo "Adding remote repository..."
git remote add origin https://github.com/Anshi2111/Prime.git

echo "Checking current status..."
git status

echo
echo "Adding all files to staging..."
git add .

echo
echo "Creating initial commit..."
git commit -m "Initial commit: SmartKharch - Production-ready personal finance app

Features:
- Complete authentication system with JWT and Google OAuth
- Mandatory onboarding flow with salary setup
- Budget Planning with percentage/fixed allocation
- Real UPI payment integration with app selection
- Advanced Analytics with interactive charts
- AI Financial Guidance with explainable recommendations
- Mobile-first responsive design with dark theme
- Comprehensive security and error handling
- Production-ready codebase with full documentation"

echo
echo "Pushing to GitHub..."
git push -u origin main

if [ $? -ne 0 ]; then
    echo
    echo "If the above failed, try pushing to master branch instead:"
    echo "git push -u origin master"
    echo
    echo "Or if you need authentication, use:"
    echo "git remote set-url origin https://your-username@github.com/Anshi2111/Prime.git"
fi

echo
echo "========================================"
echo "Upload completed!"
echo "Check your repository at:"
echo "https://github.com/Anshi2111/Prime"
echo "========================================"