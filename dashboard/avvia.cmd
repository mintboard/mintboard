@echo off
rem Avvia la Mintboard Dashboard (se non gira gia) e la apre nel browser.
cd /d "%~dp0.."
netstat -ano | findstr /R /C:":4747 .*LISTENING" >nul
if errorlevel 1 (
  start "Mintboard - server (non chiudere)" /min node dashboard\server.mjs
  timeout /t 2 /nobreak >nul
)
start "" http://localhost:4747
