@echo off
setlocal

:: Locate the project directory
set "PROJECT_DIR=%~dp0"
if not exist "%PROJECT_DIR%package.json" (
    for /d %%D in ("%USERPROFILE%\Downloads\nexus*") do (
        set "PROJECT_DIR=%%D\"
        goto :found
    )
)
:found
cd /d "%PROJECT_DIR%"

title NEXUS - Close, Build ^& Run
echo ========================================================
echo   NEXUS: Close + Build + Launch
echo   Target Directory: %CD%
echo ========================================================
echo.

echo [1/4] Closing running NEXUS instance (if any) ...
echo --------------------------------------------------------
taskkill /F /IM NEXUS.exe /T >nul 2>&1
ping -n 2 127.0.0.1 >nul

echo [2/4] Running: npm run build ...
echo --------------------------------------------------------
call npm run build
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] 'npm run build' failed with code %errorlevel%.
    exit /b %errorlevel%
)

echo.
echo [3/4] Running PyInstaller (fast onedir mode) ...
echo --------------------------------------------------------
if exist "build_onedir" rmdir /s /q "build_onedir"
python -m PyInstaller --noconsole --onedir --noconfirm --contents-directory "_internal" --add-data "dist;dist" --exclude-module numpy --exclude-module matplotlib --exclude-module scipy --exclude-module tkinter --distpath "build_onedir" --name "NEXUS" main.py
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] PyInstaller failed with code %errorlevel%.
    exit /b %errorlevel%
)

taskkill /F /IM NEXUS.exe /T >nul 2>&1
ping -n 2 127.0.0.1 >nul
if exist "_internal" rmdir /s /q "_internal"
if exist "NEXUS.exe" del /f /q "NEXUS.exe"
move /Y "build_onedir\NEXUS\NEXUS.exe" "NEXUS.exe" >nul
move /Y "build_onedir\NEXUS\_internal" "_internal" >nul
if exist "build_onedir" rmdir /s /q "build_onedir"

echo.
echo [4/4] Launching NEXUS.exe ...
echo --------------------------------------------------------
start "" "%CD%\NEXUS.exe"

echo.
echo ========================================================
echo   Done! NEXUS has been rebuilt and launched.
echo ========================================================
exit /b 0
