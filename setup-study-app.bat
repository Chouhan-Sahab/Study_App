@echo off
setlocal
cd /d "%~dp0"
echo ========================================
echo Study Platform - First-time Setup
echo ========================================
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 20 or newer from https://nodejs.org/ and reopen this file.
  pause
  exit /b 1
)
if not exist "backend\.env" (
  copy ".env.example" "backend\.env" >nul
  if errorlevel 1 (
    echo Could not create backend\.env
    pause
    exit /b 1
  )
  echo Created backend\.env from .env.example
)
echo Installing dependencies and preparing the local database...
call npm run setup
if errorlevel 1 (
  echo Setup failed. Read the error above, then check README.md troubleshooting.
  pause
  exit /b 1
)
echo.
echo Setup completed. Run start-study-app.bat to launch the website.
pause
