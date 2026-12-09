@echo off
set "TARGET="
if exist "%~dp0..\package.json" (
    cd /d "%~dp0.."
    goto :ready
)
for /d %%D in ("%USERPROFILE%\Downloads\nexus*") do (
    set "TARGET=%%D"
    goto :found
)
:found
if defined TARGET cd /d "%TARGET%"
:ready
title NEXUS - Command Prompt
echo ========================================================
echo   Command Prompt opened in:
echo   %CD%
echo ========================================================
echo.
cmd.exe /k
