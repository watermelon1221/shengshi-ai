@echo off
setlocal
if "%~2"=="" (
  echo Usage: trial.cmd "ORIGINAL_ZIP_OR_EXTRACTED_DIRECTORY" "EMPTY_TRIAL_DIRECTORY"
  echo ZIP import requires Python 3.10+. For the bundled Python, select the extracted folder.
  exit /b 2
)
if /i "%~x1"==".zip" (
  set "PYTHON_EXE=python"
  set "SOURCE=%~f1"
) else (
  if not exist "%~1\manifest.json" (
    echo Missing manifest.json. Check the original portable path.
    exit /b 2
  )
  if not exist "%~1\runtime\python.exe" (
    echo Missing runtime\python.exe. Extract the original portable ZIP first.
    exit /b 2
  )
  set "PYTHON_EXE=%~f1\runtime\python.exe"
  set "SOURCE=%~f1\."
)
"%PYTHON_EXE%" -I -X utf8 -B "%~dp0scripts\install_trial.py" "%SOURCE%" "%~f2\."
exit /b %errorlevel%
