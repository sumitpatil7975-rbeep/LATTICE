@echo off
title LATTICE - Civic Road Response Platform
color 0A
echo ========================================================
echo   LATTICE: Civic Road Infrastructure Platform
echo   Starting local presentation server (Direct Dashboard)...
echo ========================================================
echo.

cd /d "%~dp0"

if not exist "node_modules" (
    echo Installing dependencies...
    call npm install
)

echo Starting web server on http://localhost:5173 ...
timeout /t 2 /nobreak >nul
start "" "http://localhost:5173"
call npm run dev
