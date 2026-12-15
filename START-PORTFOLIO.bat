@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22 or later to preview this portfolio.
  pause
  exit /b 1
)
set PORT=4527
node serve.mjs --open
pause
