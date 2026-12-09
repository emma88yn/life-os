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

title Building NEXUS...
echo ========================================================
echo   NEXUS Build Process
echo   Target Directory: %CD%
echo ========================================================
echo.

echo [1/2] Running: npm run build ...
echo --------------------------------------------------------
call npm run build
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] 'npm run build' failed with code %errorlevel%.
    echo Build process aborted.
    pause
    exit /b %errorlevel%
)

echo.
echo [2/2] Running PyInstaller (fast onedir mode) ...
echo --------------------------------------------------------
if exist "build_onedir" rmdir /s /q "build_onedir"
python -m PyInstaller --noconsole --onedir --noconfirm --icon "public\nexus-icon.ico" --contents-directory "_internal" --add-data "dist;dist" --exclude-module numpy --exclude-module matplotlib --exclude-module scipy --exclude-module tkinter --exclude-module unittest --exclude-module pydoc --exclude-module doctest --exclude-module test --exclude-module lib2to3 --exclude-module pdb --exclude-module xmlrpc --exclude-module ftplib --exclude-module imaplib --exclude-module poplib --exclude-module smtplib --exclude-module telnetlib --exclude-module curses --exclude-module idlelib --distpath "build_onedir" --name "NEXUS" main.py
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] PyInstaller failed with code %errorlevel%.
    pause
    exit /b %errorlevel%
)

if exist "_internal" rmdir /s /q "_internal"
move /Y "build_onedir\NEXUS\NEXUS.exe" "NEXUS.exe" >nul
move /Y "build_onedir\NEXUS\_internal" "_internal" >nul
if exist "build_onedir" rmdir /s /q "build_onedir"

echo.
echo ========================================================
echo   Build completed successfully!
echo   Output: %CD%\NEXUS.exe
echo ========================================================
echo.
pause
