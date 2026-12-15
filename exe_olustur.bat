@echo off
chcp 65001 >nul
title EK-2 Hekim Paneli v1.2.0 — Tek Tik .exe Derleyici
cd /d "%~dp0"
echo ============================================================
echo   EK-2 Hekim Paneli v1.2.0 — Windows .exe Olusturuluyor
echo ============================================================
where pyinstaller >nul 2>&1
if errorlevel 1 (
  echo [BILGI] PyInstaller yuklu degil, pip ile kuruluyor...
  python -m pip install --upgrade pyinstaller
  if errorlevel 1 (
    echo [HATA] PyInstaller kurulamadi. Python ve internet baglantinizi kontrol edin.
    pause
    exit /b 1
  )
)
echo [1/4] Cevrimdisi JS kutuphaneleri hazirlaniyor (static/)...
python -c "import app; app.prepare_offline_libs()"
if exist "build.py" (
  echo [2/4] Arayuz modulleri derleniyor (build.py)...
  python build.py
)
echo [3/4] EK2_Hekim_Paneli.exe derleniyor (ek2_panel.spec)...
pyinstaller --clean --noconfirm ek2_panel.spec
if errorlevel 1 (
  echo [HATA] Derleme basarisiz oldu.
  pause
  exit /b 1
)
if exist "build.py" (
  echo [4/4] version.json icindeki .exe SHA-256 ozeti guncelleniyor...
  python build.py
)
echo.
echo [BASARILI] dist\EK2_Hekim_Paneli.exe hazir!
echo Not: 02_PDF_SABLONLARI klasorunde bos PDF sablonlariniz varsa .exe icine otomatik gomuldu.
echo Not: Veritabaniniz ve 01_PDF_ARSIVI klasoru .exe dosyasinin yaninda olusturulur.
pause
