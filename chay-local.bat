@echo off
rem ARIADNE - chay ban tai cho (de dung duoc camera ESP32 http)
rem Chay bang cach bam doi vao file nay. Dung that: bam Ctrl+C.
cd /d "%~dp0"
title ARIADNE - ban chay tai cho

echo ==============================================
echo  ARIADNE - chay ban tai cho
echo ==============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [LOI] Chua cai Node.js. Hay cai ban LTS tai https://nodejs.org roi chay lai file nay.
  pause
  exit /b 1
)

if not exist ".env.local" (
  echo [CHU Y] Chua co file .env.local.
  echo   - Sao chep .env.example thanh .env.local roi dien gia tri.
  echo   - Chua dien thi web chay bang du lieu gia, camera dung dia chi mac dinh.
  echo.
)

if not exist "node_modules" (
  echo Dang cai thu vien lan dau ^(npm install^), co the mat vai phut...
  call npm install
  if errorlevel 1 (
    echo [LOI] npm install that bai. Kiem tra mang roi thu lai.
    pause
    exit /b 1
  )
)

echo Dang dong goi web ^(npm run build^)...
call npm run build
if errorlevel 1 (
  echo [LOI] Dong goi that bai. Chup man hinh loi gui cho nguoi phu trach.
  pause
  exit /b 1
)

echo.
echo ==============================================
echo  Mo trinh duyet tai dia chi: http://localhost:3000
echo  ^(Giu cua so nay mo. Bam Ctrl+C de dung.^)
echo ==============================================
echo.
call npm run start
pause
