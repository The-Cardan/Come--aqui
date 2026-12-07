@echo off
chcp 65001 >nul
title Come Aqui POS
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   No se encontro Node.js. Instalalo desde https://nodejs.org ^(version LTS^) y vuelve a intentarlo.
  echo.
  pause
  exit /b 1
)
start "" cmd /c "timeout /t 2 >nul & start http://localhost:3000"
node --disable-warning=ExperimentalWarning server.js
pause
