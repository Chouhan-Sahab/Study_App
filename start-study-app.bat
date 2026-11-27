@echo off
setlocal
cd /d "%~dp0"
if not exist "node_modules" (
  echo Dependencies are missing. Run setup-study-app.bat first.
  pause
  exit /b 1
)
if not exist "backend\.env" (
  echo backend\.env is missing. Run setup-study-app.bat first.
  pause
  exit /b 1
)
echo Starting Study Platform...
echo Website: http://localhost:5173
echo API:     http://localhost:4000
echo Keep this window open while using the website.
call npm run dev
