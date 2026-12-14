@echo off
rem Abre o Crizztam Social Studio no navegador. Basta dar dois cliques neste arquivo.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo O Node.js nao esta instalado. Baixe em https://nodejs.org e rode este arquivo de novo.
  pause
  exit /b 1
)
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:4300/"
echo Crizztam Social Studio em http://127.0.0.1:4300/  (feche esta janela para desligar)
node server\index.js
pause
