@echo off
setlocal
title Retorna - Compilacao

set "ROOT_DIR=%~dp0"
set "BACKEND_DIR=%ROOT_DIR%backend"
set "FRONTEND_DIR=%ROOT_DIR%frontend"
set "PRISMA_CLIENT_DIR=%BACKEND_DIR%\node_modules\.prisma\client"

echo ==========================================
echo   Compilando sistema Retorna...
echo ==========================================

where node >nul 2>&1
if errorlevel 1 (
  echo.
  echo [ERRO] Node.js nao encontrado no PATH.
  pause
  exit /b 1
)

echo.
echo [0/5] Limpando processos que travam Prisma...
for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":3001" ^| findstr "LISTENING"') do taskkill /f /pid %%P >nul 2>&1
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$backend = [System.IO.Path]::GetFullPath('%BACKEND_DIR%');" ^
  "Get-CimInstance Win32_Process -Filter ""name = 'node.exe'"" | ForEach-Object {" ^
  "  $cmd = $_.CommandLine;" ^
  "  if ($cmd -and $cmd.Contains($backend)) { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" ^
  "}" >nul 2>&1
if exist "%PRISMA_CLIENT_DIR%" rd /s /q "%PRISMA_CLIENT_DIR%" >nul 2>&1

echo.
echo [1/5] Instalando dependencias do backend...
cd /d "%BACKEND_DIR%"
call npm install
if errorlevel 1 (
  echo.
  echo [ERRO] Falha ao instalar dependencias do backend.
  pause
  exit /b 1
)

echo.
echo [2/5] Instalando dependencias do frontend...
cd /d "%FRONTEND_DIR%"
call npm install
if errorlevel 1 (
  echo.
  echo [ERRO] Falha ao instalar dependencias do frontend.
  pause
  exit /b 1
)

echo.
echo [3/5] Preparando backend e banco...
cd /d "%BACKEND_DIR%"
call npx prisma generate
if errorlevel 1 (
  echo [WARN] Primeira tentativa do Prisma falhou. Tentando de novo...
  timeout /t 2 /nobreak >nul
  if exist "%PRISMA_CLIENT_DIR%" rd /s /q "%PRISMA_CLIENT_DIR%" >nul 2>&1
  call npx prisma generate
  if errorlevel 1 (
    echo.
    echo [ERRO] Falha ao gerar Prisma Client. Feche processos Node/Prisma que usem backend e tente novamente.
    pause
    exit /b 1
  )
)
call npx prisma migrate deploy
if errorlevel 1 (
  echo.
  echo [ERRO] Falha ao aplicar migracoes.
  pause
  exit /b 1
)
call npx tsx prisma/seed.ts
if errorlevel 1 (
  echo.
  echo [ERRO] Falha ao executar seed do banco.
  pause
  exit /b 1
)
call npm run build
if errorlevel 1 (
  echo.
  echo [ERRO] Falha no build do backend.
  pause
  exit /b 1
)

echo.
echo [4/5] Compilando frontend estatico...
cd /d "%FRONTEND_DIR%"
call npm run build
if errorlevel 1 (
  echo.
  echo [ERRO] Falha no build do frontend.
  pause
  exit /b 1
)

echo.
echo [5/5] Publicando frontend no backend...
if exist "%BACKEND_DIR%\public" rd /s /q "%BACKEND_DIR%\public"
xcopy /e /i /y "%FRONTEND_DIR%\out" "%BACKEND_DIR%\public" >nul
if errorlevel 1 (
  echo.
  echo [ERRO] Falha ao copiar frontend para backend\public.
  pause
  exit /b 1
)

echo.
echo ==========================================
echo   Compilacao concluida com sucesso!
echo   Usuarios admin: danny / mateusnunes
echo   As senhas estao definidas no seed atual do projeto.
echo   Use iniciar-sistema.bat para executar.
echo ==========================================
pause
