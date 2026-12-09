@echo off
setlocal
title NEXUS - Shutdown

:: First try graceful close (triggers window closing handler to flush data and stop media)
taskkill /IM NEXUS.exe >nul 2>&1
if %errorlevel% equ 0 (
    timeout /t 1 /nobreak >nul
)

:: Force-close NEXUS process tree if still running (including child WebView2/ffmpeg processes)
tasklist /FI "IMAGENAME eq NEXUS.exe" 2>nul | find /I "NEXUS.exe" >nul
if %errorlevel% equ 0 (
    taskkill /F /IM NEXUS.exe /T >nul 2>&1
)

exit /b 0
