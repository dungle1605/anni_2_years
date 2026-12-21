@echo off
title 2 Nam Ben Nhau - Pixel Ludo Movie
echo Dang khoi dong Pixel Ludo Movie Ky Niem 2 Nam...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3456 " ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
start "" http://127.0.0.1:3456
node server.js
pause
