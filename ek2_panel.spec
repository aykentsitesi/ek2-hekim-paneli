# -*- mode: python ; coding: utf-8 -*-
# EK-2 Hekim Paneli v1.2.1 — PyInstaller Tek Dosya (.exe) Yapılandırması
# Not: upx=False ayarı antivirüs yanlış alarmlarını önlemek için bilinçli seçilmiştir.

from pathlib import Path

block_cipher = None

bundled_datas = [
    ('Index.html', '.'),
    ('version.json', '.'),
]

# Derleme klasöründe bulunan boş PDF şablonlarını .exe içine otomatik göm
tpl_dir = Path('02_PDF_SABLONLARI')
if tpl_dir.exists() and tpl_dir.is_dir():
    for pdf_file in sorted(tpl_dir.glob('*.pdf')):
        bundled_datas.append((str(pdf_file), '02_PDF_SABLONLARI'))

# Güncel kök SSL sertifikalarını (certifi) .exe içine otomatik göm
try:
    from PyInstaller.utils.hooks import collect_data_files
    bundled_datas.extend(collect_data_files('certifi'))
except Exception:
    pass

# Çevrimdışı JS kütüphanelerini (pdf-lib, fontkit, xlsx) .exe içine otomatik göm
static_dir = Path('static')
if static_dir.exists() and static_dir.is_dir():
    for asset in sorted(static_dir.iterdir()):
        if asset.is_file():
            bundled_datas.append((str(asset), 'static'))

a = Analysis(
    ['app.py'],
    pathex=[],
    binaries=[],
    datas=bundled_datas,
    hiddenimports=['sqlite3', 'http.server', 'urllib.request', 'ssl', 'certifi', 'zipfile', 'json', 'csv'],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=['tkinter', 'matplotlib', 'numpy', 'pandas', 'scipy'],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.zipfiles,
    a.datas,
    [],
    name='EK2_Hekim_Paneli',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
