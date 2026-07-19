@echo off
chcp 65001 >nul 2>&1
REM Kill zombie on port 3000
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000.*LISTENING"') do taskkill //F //PID %%a >nul 2>&1
pushd "%~dp0frontend"
echo MeetMind Frontend: http://localhost:3000
npm run dev
popd
pause
