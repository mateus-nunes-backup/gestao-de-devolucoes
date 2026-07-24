@echo off
setlocal
title Retorna - Sistema Ativo
echo ==========================================
echo   Iniciando Retorna...
echo ==========================================

set "ROOT_DIR=%~dp0"
set "BACKEND_DIR=%ROOT_DIR%backend"
set "SERVER_ENTRY=%BACKEND_DIR%\dist\index.js"
set "DB_FILE=%BACKEND_DIR%\prisma\dev.db"
set "PUBLIC_DIR=%BACKEND_DIR%\public"

where node >nul 2>&1
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado no PATH.
  echo Instale o Node.js e rode compilar-sistema.bat.
  pause
  exit /b 1
)

if not exist "%SERVER_ENTRY%" (
  echo [ERRO] Backend compilado nao encontrado em backend\dist\index.js.
  echo Execute compilar-sistema.bat primeiro.
  pause
  exit /b 1
)

if not exist "%DB_FILE%" (
  echo [ERRO] Banco de dados nao encontrado em backend\prisma\dev.db.
  echo Execute compilar-sistema.bat primeiro.
  pause
  exit /b 1
)

if not exist "%PUBLIC_DIR%\login.html" (
  echo [ERRO] Frontend estatico nao encontrado em backend\public.
  echo Execute compilar-sistema.bat primeiro.
  pause
  exit /b 1
)

for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":3001" ^| findstr "LISTENING"') do taskkill /f /pid %%P >nul 2>&1

start "Retorna Server" /min cmd /c "cd /d "%BACKEND_DIR%" && set DATABASE_URL=file:./prisma/dev.db && set PORT=3001 && node "%SERVER_ENTRY%""

echo Aguardando servidor responder em http://localhost:3001...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ok = $false; for ($i = 0; $i -lt 20; $i++) { try { Invoke-WebRequest 'http://localhost:3001/api/health' -UseBasicParsing | Out-Null; $ok = $true; break } catch { Start-Sleep -Milliseconds 750 } }; if (-not $ok) { exit 1 }"

if errorlevel 1 (
  echo [ERRO] O servidor nao respondeu na porta 3001.
  echo Verifique se ha outro processo ocupando a porta ou se o build esta incompleto.
  pause
  exit /b 1
)

echo Abrindo navegador em http://localhost:3001...
start "" "http://localhost:3001"

echo ==========================================
echo   Sistema ativo!
echo   Frontend publicado via backend em http://localhost:3001
echo   Usuarios admin do seed: danny / mateusnunes
echo ==========================================
