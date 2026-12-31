@echo off
setlocal
cd /d "%~dp0"
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node.exe >nul 2>&1 || goto missing
where npm.cmd >nul 2>&1 || goto missing
if not exist "node_modules\.bin\vite.cmd" (
  call npm.cmd ci
  if errorlevel 1 goto failed
)
echo Open http://127.0.0.1:5173/ when Vite is ready. Stop with Ctrl+C.
call npm.cmd run dev -- --strictPort
if errorlevel 1 goto failed
exit /b 0
:missing
echo Node.js 24.15+ and npm are required. See docs\SETUP.md
:failed
pause
exit /b 1
