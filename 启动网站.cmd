@echo off
chcp 65001 >nul
cd /d "%~dp0"
set PYTHONNOUSERSITE=1
set PYTHONDONTWRITEBYTECODE=1
if exist "runtime\python.exe" (
  "runtime\python.exe" launch.py %*
) else if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" launch.py %*
) else (
  echo 未找到运行环境。请按 README.md 运行 setup.cmd 导入无模型包或完整包，再运行 dev.cmd。
  pause
  exit /b 1
)
if errorlevel 1 (
  echo 启动遇到问题，请查看上方信息。
  pause
)
