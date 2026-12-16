@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo Installing the PDF and Word readers, first run only...
  call npm install
)
echo Starting SkillBridge Oman...
start "" http://127.0.0.1:3000
node server.js
pause
