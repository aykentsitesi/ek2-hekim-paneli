@echo off
chcp 65001 >nul
title EK-2 Hekim Paneli v1.2.0 (Yerel)
cd /d "%~dp0"
echo EK-2 Hekim Paneli (v1.2.0) baslatiliyor...
if exist "EK2_Hekim_Paneli.exe" (
  start "" "EK2_Hekim_Paneli.exe"
  exit /b 0
)
where python >nul 2>&1
if %errorlevel%==0 (
  python app.py
  goto :check_err
)
where py >nul 2>&1
if %errorlevel%==0 (
  py -3 app.py
  goto :check_err
)
echo.
echo [HATA] Python 3 bulunamadi.
echo Lutfen python.org adresinden Python 3 kurup "Add python.exe to PATH" secenegini isaretleyin.
pause
exit /b 1

:check_err
if errorlevel 1 (
  echo.
  echo [UYARI] Panel beklenmedik bir hata ile kapandi. Detaylar icin ek2_error.log dosyasina bakabilirsiniz.
  pause
)
