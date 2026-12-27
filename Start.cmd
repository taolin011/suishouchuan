@echo off
cd /d "%~dp0"
set "PATH=%CD%\runtime;%PATH%"
where node.exe >nul 2>&1 || (echo Please install Node.js 20+ from https://nodejs.org/ & pause & exit /b 1)
start "" /b powershell.exe -NoProfile -Command "Start-Sleep -Milliseconds 900; Start-Process http://127.0.0.1:7788"
node server.mjs
if errorlevel 1 pause
