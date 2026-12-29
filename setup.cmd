@echo off
setlocal
cd /d "%~dp0"
if "%~1"=="" (
  echo Usage: setup.cmd "PATH_TO_ZIP_OR_EXTRACTED_DIRECTORY"
  echo Supports v1.86.43 full ZIP, no-models ZIP, models ZIP, or an extracted folder.
  echo ZIP import uses local runtime\python.exe if already installed, otherwise Python 3.10+.
  exit /b 2
)
set "PYTHONDONTWRITEBYTECODE=1"
set "PYTHONNOUSERSITE=1"
if /i "%~x1"==".zip" goto local
if not exist "%~1\manifest.json" if not exist "%~1\models-manifest.json" (
  echo Missing manifest.json or models-manifest.json. Check the portable package path.
  exit /b 2
)
if not exist "%~1\runtime\python.exe" goto local
"%~1\runtime\python.exe" -B "%~dp0scripts\bootstrap.py" "%~1"
exit /b %errorlevel%

:local
if not exist "%~dp0runtime\python.exe" goto system
"%~dp0runtime\python.exe" -B "%~dp0scripts\bootstrap.py" "%~1"
exit /b %errorlevel%

:system
python -I -B "%~dp0scripts\bootstrap.py" "%~1"
exit /b %errorlevel%
