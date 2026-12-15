@echo off
chcp 65001 >nul
title EK-2 Hekim Paneli — Guvenli Kapatma (Port 8765)
echo EK-2 Hekim Paneli (Port 8765) kontrol ediliyor...
set FOUND=0
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8765" ^| findstr "LISTENING"') do (
  set FOUND=1
  echo Port 8765 uzerindeki surec (PID %%a) sonlandiriliyor...
  taskkill /F /PID %%a >nul 2>&1
)
taskkill /F /IM EK2_Hekim_Paneli.exe >nul 2>&1
if "%FOUND%"=="0" (
  echo [BILGI] Port 8765 uzerinde acik bir EK-2 sunucusu bulunamadi.
) else (
  echo [TAMAM] Port 8765 serbest birakildi ve yerel sunucu kapatildi.
)
timeout /t 2 >nul
