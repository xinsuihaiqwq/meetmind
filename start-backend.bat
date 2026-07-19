@echo off
chcp 65001 >nul 2>&1
REM Kill zombie on port 8000
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8000.*LISTENING"') do taskkill //F //PID %%a >nul 2>&1
pushd "%~dp0backend"
echo MeetMind Backend: http://127.0.0.1:8000
uvicorn app.main:app --port 8000
popd
pause
