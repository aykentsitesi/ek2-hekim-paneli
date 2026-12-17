#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
EK-2 Hekim Paneli — Modüler Arayüz Derleyicisi (build.py)
src/ altındaki CSS, HTML görünüm ve JS modüllerini tek komutla:
  1) Index.html             (Yerel / GitHub sürümü — %100 çevrimdışı)
  2) Index_Bulut_v1.2.0.html (Bulut / EK2_CORE Apps Script sürümü)
  3) version.json           (app.py ve Index.html SHA-256 doğrulama özetleri)
dosyalarına derler ve bütünlük denetimi yapar.
"""

import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"

VERSION = "1.2.2"
RELEASE_NOTES = (
    "v1.2.2 KVKK & Güvenlik Sertleştirme Sürümü: Tarayıcı Web Storage tıbbi veri temizliği, "
    "Path Traversal / ZIP Bomb / aktif dosya (XSS) / CSV enjeksiyonu koruması, Gemini URL & system_instruction KVKK kalkanı, "
    "Bulut dispatch() yetki doğrulaması, 15 dk oturum zaman aşımı, zorunlu lisans HMAC ve göç ID çakışma koruması."
)

HEAD_LOCAL = """<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <base target="_top">
  <title>EK-2 Hekim Paneli</title>
  <meta name="theme-color" content="#0b1628">
  <link rel="manifest" href="/manifest.json">
  <link rel="icon" type="image/svg+xml" href="/icon.svg">
  <script defer src="/static/pdf-lib.min.js"></script>
  <script defer src="/static/fontkit.umd.min.js"></script>
  <script defer src="/static/xlsx.full.min.js"></script>
  <style>"""

HEAD_CLOUD = """<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <base target="_top">
  <title>EK-2 Hekim Paneli</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <script defer src="https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js"></script>
  <script defer src="https://unpkg.com/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js"></script>
  <script defer src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"></script>
  <style>"""


def read_group(subdir, exclude=()):
    parts = []
    for p in sorted((SRC / subdir).glob("*")):
        if p.is_file() and p.name not in exclude:
            parts.append(p.read_text(encoding="utf-8"))
    return "\n".join(parts)


def strip_local_only(text):
    return re.sub(r"<!--LOCAL_ONLY_START-->.*?<!--LOCAL_ONLY_END-->", "", text, flags=re.S)


def apply_cloud_transforms(html):
    html = strip_local_only(html)
    # Remove local backup/update buttons in Doctor settings for Cloud
    html = html.replace(
        '<a href="/backup" class="both-btn" style="padding:8px 13px;border-radius:9px;text-decoration:none;font-size:13px;font-weight:600;margin-left:auto">💾 Yedek İndir (ZIP)</a>\n        <button type="button" class="secondary" id="btnCheckUpd" onclick="checkLocalUpdate(true)">🔄 Güncelleme Kontrol</button>\n        <button type="button" class="secondary" onclick="clearPdfAssetCache()">🗑 PDF Önbelleğini Temizle</button>',
        '<button type="button" class="secondary" style="margin-left:auto" onclick="clearPdfAssetCache()">🗑 PDF Önbelleğini Temizle</button>',
    )
    html = html.replace(
        "Yerel · v" + VERSION,
        "Bulut · v" + VERSION,
    )
    html = html.replace("✓ Onayla ve Yerel Klasöre Kaydet", "✓ Onayla ve Drive'a Kaydet")
    html = html.replace("Yerel kaşe klasörüne kaydediliyor...", "Drive klasörünüze kaydediliyor...")
    html = html.replace("3/3 Yerel arşive kaydediliyor...", "3/3 Drive arşivine yükleniyor...")
    html = html.replace("4/4 EK-3 yerel arşive kaydediliyor...", "4/4 EK-3 Drive arşivine yükleniyor...")
    html = html.replace("Kaydediliyor ve yerel arşive ekleniyor...", "Kaydediliyor ve Drive arşivine yükleniyor...")
    html = html.replace(">PDF\\'i Aç</a>", ">Drive\\'da Aç</a>")
    html = html.replace(
        "Tüm veriler yalnızca bu bilgisayarda yerel olarak kalır.",
        "Tüm veriler yalnızca Google Drive/Sheets ortamında kalır.",
    )
    # Ensure isLocalRuntime() is cleanly defined on Cloud too (returns false)
    if "function isLocalRuntime()" not in html:
        html = html.replace(
            "/* ===== v1.2.0 P2:",
            "function isLocalRuntime() { return !(window.google && google.script && google.script.run); }\n/* ===== v1.2.0 P2:",
            1,
        )
    return html


def build_target(target):
    is_local = (target == "local")
    css = read_group("css")
    views = read_group("views")
    exclude_js = () if is_local else ("07_local_security.js",)
    js = read_group("js", exclude=exclude_js)

    head = HEAD_LOCAL if is_local else HEAD_CLOUD
    doc = (
        head
        + "\n"
        + css
        + "\n  </style>\n</head>\n<body>\n"
        + views
        + "\n<script>\n"
        + js
        + "\n</script>\n</body>\n</html>\n"
    )

    # Bump version tokens cleanly
    doc = doc.replace("1.1.0", VERSION).replace("1.2.0", VERSION).replace("1.2.1", VERSION)
    if is_local:
        doc = doc.replace("<!--LOCAL_ONLY_START-->", "").replace("<!--LOCAL_ONLY_END-->", "")
    else:
        doc = apply_cloud_transforms(doc)
    return doc


def verify_output(html, is_local):
    assert html.startswith("<!DOCTYPE html>"), "Missing DOCTYPE"
    assert len(re.findall(r"<script\b", html)) == html.count("</script>"), "Unbalanced <script> tags"
    assert len(re.findall(r"<style\b", html)) == html.count("</style>"), "Unbalanced <style> tags"
    assert "ek2_pub_v104_8f3a9c2d1e" in html, "Telemetry client key missing"
    assert 'id="handoverModal"' in html, "Handover modal missing"
    assert "gemini-3.5-flash-lite" in html, "Updated Gemini default model missing"
    assert "gemini-2.5-flash-lite" not in html, "Deprecated Gemini 2.5 model found"
    assert "initSmartFieldMemory" in html, "Smart field memory missing"
    assert "sessionStorage.setItem(AUTO_DRAFT_KEY" not in html, "KVKK: sessionStorage medical draft write must not exist"
    assert "localStorage.setItem('ek2_saved_addresses'" not in html, "KVKK: address cache write must not exist"
    assert "_maskGeminiPayloadDeep_" in html, "KVKK: deep Gemini payload masker missing"
    assert "sanitizeEmployerOutcome" in html, "KVKK: employer outcome allowlist missing"
    if is_local:
        assert "fonts.googleapis.com" not in html, "Local build must not reference Google Fonts"
        assert "Drive" not in html, "Local build must not contain 'Drive' text"
        assert 'id="demoBanner"' in html, "Local build missing demo banner"
        assert 'id="btnSidebarShutdown"' in html, "Local build missing shutdown button"
        assert 'id="pinLockOverlay"' in html, "Local build missing PIN lock"
    else:
        assert 'id="pinLockOverlay"' not in html, "Cloud build must not contain local PIN lock"
        assert 'id="demoBanner"' not in html, "Cloud build must not contain local Demo banner"
        assert "Bulut · v" + VERSION in html, "Cloud env badge missing"


def main():
    local_html = build_target("local")
    verify_output(local_html, is_local=True)
    local_path = ROOT / "Index.html"
    local_path.write_text(local_html.replace("\r\n", "\n"), encoding="utf-8", newline="\n")

    cloud_html = build_target("cloud")
    verify_output(cloud_html, is_local=False)
    cloud_path = ROOT / f"Index_Bulut_v{VERSION}.html"
    cloud_path.write_text(cloud_html.replace("\r\n", "\n"), encoding="utf-8", newline="\n")

    app_path = ROOT / "app.py"
    if app_path.exists():
        ver_path = ROOT / "version.json"
        prev_exe_url = ""
        prev_exe_sha = ""
        if ver_path.exists():
            try:
                old_v = json.loads(ver_path.read_text(encoding="utf-8"))
                prev_exe_url = str(old_v.get("exeUrl") or "")
                prev_exe_sha = str((old_v.get("sha256") or {}).get("EK2_Hekim_Paneli.exe") or "")
            except Exception:
                pass
        dist_exe = ROOT / "dist" / "EK2_Hekim_Paneli.exe"
        if dist_exe.exists() and dist_exe.is_file():
            prev_exe_sha = hashlib.sha256(dist_exe.read_bytes()).hexdigest()
        ver = {
            "version": VERSION,
            "notes": RELEASE_NOTES,
            "aiModel": "gemini-3.5-flash-lite",
            "exeUrl": prev_exe_url,
            "sha256": {
                "app.py": hashlib.sha256(app_path.read_bytes().replace(b"\r\n", b"\n")).hexdigest(),
                "Index.html": hashlib.sha256(local_path.read_bytes().replace(b"\r\n", b"\n")).hexdigest(),
                "EK2_Hekim_Paneli.exe": prev_exe_sha,
            },
        }
        ver_path.write_text(json.dumps(ver, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")

    print(f"[OK] Built {local_path.name} ({len(local_html):,} B)")
    print(f"[OK] Built {cloud_path.name} ({len(cloud_html):,} B)")
    if app_path.exists():
        print(f"[OK] Updated version.json (v{VERSION})")


if __name__ == "__main__":
    main()
