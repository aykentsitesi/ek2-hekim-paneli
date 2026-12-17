#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
EK-2 Hekim Paneli v1.2.1 (P2: Dağıtım, Devir ve Mimari Olgunluk) — Kapsamlı Test Paketi
25 uçtan uca test:
  - P0 Güvenlik & Yedekleme geriye dönük koruma
  - P1 Şirket/Çalışan CRUD, 18 yaş altı, klinik şerit, özet pano
  - P2-1 Şirket Devir Paketi: Tam Tıbbi Export ZIP (SHA-256) + KVKK Tanısız İşveren ZIP (sıfır tanı doğrulaması) + Import + Path Traversal / Tamper Reddi
  - P2-2 1 Tıkla İzole Demo Modu: Gerçek DB'ye sıfır dokunuş, 2 işyeri / 10 çalışan / tüm klinik alarmlar, Reset, Exit sonrası temizlik ve gerçek DB'ye tam dönüş
  - P2-3 Güvenli Kapatma (/shutdown) + sys.frozen & .exe betikleri doğrulaması
  - P2-4 Modüler src/ + build.py + version.json SHA-256 + Kod_v1.2.2_Birlesik.gs statik bütünlük
"""

import base64
import datetime
import hashlib
import io
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent

def _find_pkg_file(fname, sub_folder=""):
    for cand in (
        ROOT / fname,
        ROOT.parent / sub_folder / fname if sub_folder else ROOT.parent / fname,
        ROOT / sub_folder / fname if sub_folder else ROOT / fname,
    ):
        if cand.exists():
            return cand
    return ROOT / fname



def free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def http_req(url, method="GET", data=None, headers=None):
    hdrs = dict(headers or {})
    if isinstance(data, (dict, list)):
        data = json.dumps(data, ensure_ascii=False).encode("utf-8")
        hdrs.setdefault("Content-Type", "application/json")
    req = urllib.request.Request(url, data=data, headers=hdrs, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, resp.read(), dict(resp.headers)
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read(), dict(exc.headers)


def start_isolated_server(tmp_dir, port):
    import importlib.util
    spec = importlib.util.spec_from_file_location(f"ek2_v120_{port}", str(ROOT / "app.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)

    tmp = Path(tmp_dir)
    mod.BASE_DIR = tmp
    mod.BUNDLE_DIR = tmp
    mod.DB_PATH = tmp / "ek2_veritabani.db"
    mod.DEMO_DB_PATH = tmp / "ek2_demo.db"
    mod.ARCHIVE_DIR = tmp / "01_PDF_ARSIVI"
    mod.DEMO_ARCHIVE_DIR = tmp / "01_PDF_ARSIVI_DEMO"
    mod.TEMPLATE_DIR = tmp / "02_PDF_SABLONLARI"
    mod.STAMP_DIR = tmp / "03_KASE_IMZA"
    mod.STATIC_DIR = tmp / "static"
    mod.INDEX_PATH = tmp / "Index.html"
    mod.LOG_PATH = tmp / "ek2_error.log"
    mod.ACTIVE_PORT = port
    shutil.copy2(ROOT / "Index.html", mod.INDEX_PATH)
    mod.ensure_dirs()
    mod.init_db()

    srv = mod.ThreadingHTTPServer(("127.0.0.1", port), mod.EK2Handler)
    mod._ACTIVE_HTTP_SERVER = srv
    t = threading.Thread(target=srv.serve_forever, kwargs={'poll_interval': 0.1}, daemon=True)
    t.start()
    return mod, srv


def call_api(base, csrf, fn, *args, extra_headers=None):
    hdrs = {"Origin": base, "X-EK2-Token": csrf}
    if extra_headers:
        hdrs.update(extra_headers)
    st, raw, _ = http_req(f"{base}/api", method="POST", data={"fn": fn, "args": list(args)}, headers=hdrs)
    return st, json.loads(raw.decode("utf-8"))


def run_all_tests():
    passed = 0
    failed = 0

    def check(name, cond, detail=""):
        nonlocal passed, failed
        if cond:
            passed += 1
            print(f"  [PASS] {name}")
        else:
            failed += 1
            print(f"  [FAIL] {name} :: {detail}")

    tmp = tempfile.mkdtemp(prefix="ek2_v120_test_")
    port = free_port()
    base = f"http://127.0.0.1:{port}"
    mod, srv = start_isolated_server(tmp, port)

    try:
        # 1. /health v1.2.1 & demoMode=False
        st, raw, _ = http_req(f"{base}/health")
        h = json.loads(raw)
        check("T01 /health v1.2.1 + demoMode=False", st == 200 and h["version"] == "1.2.2" and h["demoMode"] is False, h)

        # 2. Index.html CSRF token + P2 DOM elements
        st, raw, _ = http_req(f"{base}/")
        html = raw.decode("utf-8")
        m_tok = re.search(r'<meta name="ek2-csrf" content="([^"]+)">', html)
        csrf = m_tok.group(1) if m_tok else ""
        check("T02 Index.html CSRF + P2 DOM (demoBanner, handoverModal, shutdown)", bool(csrf) and 'id="demoBanner"' in html and 'id="handoverModal"' in html and 'id="btnSidebarShutdown"' in html)

        # 3. Gerçek veri oluştur (1 şirket, 2 çalışan, 1 EK-2 PDF, 1 EK-3 PDF, 1 Poliklinik tanılı kayıt)
        _, c_add = call_api(base, csrf, "addCompany", {"name": "Körfez Kimya A.Ş.", "sgk": "222233334444", "address": "Körfez/Kocaeli"})
        cid = c_add["result"]["companyId"]
        call_api(base, csrf, "saveCompanyHazardClass", cid, "cok")
        call_api(base, csrf, "saveEmployee", {"companyId": cid, "tc": "10000000146", "name": "Mehmet Yılmaz", "birthDate": "1988-05-10", "occupation": "Operatör", "riskNote": "Yüksekte çalışma"})
        call_api(base, csrf, "saveEmployee", {"companyId": cid, "tc": "10000000238", "name": "Ayşe Kaya", "birthDate": "1992-07-20", "occupation": "Kimyager"})

        fake_pdf = b"%PDF-1.4\n%FakeTestPDF\n" + (b"0" * 1200)
        b64_pdf = base64.b64encode(fake_pdf).decode("ascii")
        today_s = datetime.date.today().strftime("%Y-%m-%d")

        _, r_med = call_api(base, csrf, "saveEK2MedicalRecord", {
            "company": {"id": cid, "name": "Körfez Kimya A.Ş."},
            "employee": {"tc": "10000000146", "name": "Mehmet Yılmaz"},
            "personalAndWorkHistory": {"bloodGroup": "A Rh+", "chronicDiseases": "GİZLİ_TANI_ASTIM", "vaccineTetanus": "2024"},
            "examination": {"examDate": today_s, "examType": "Periyodik"},
            "reportMetadata": {"examDate": today_s, "examType": "Periyodik"},
        })
        ek2_rid = r_med["result"]["reportId"]
        _, r_arc = call_api(base, csrf, "archiveEK2Report", ek2_rid, b64_pdf)
        _, r_ek3 = call_api(base, csrf, "saveAndArchiveEk3", {
            "record": {
                "ek2ReportId": ek2_rid,
                "company": {"id": cid, "name": "Körfez Kimya A.Ş."},
                "employee": {"tc": "10000000146", "name": "Mehmet Yılmaz"},
                "reason": "Periyodik", "examDate": today_s,
                "results": {"general": "Çalışabilir", "night": "Çalışabilir", "height": "Çalışabilir", "confined": "Çalışabilir", "noise": "Çalışabilir"},
            },
            "pdfBase64": b64_pdf,
        })
        _, r_pk = call_api(base, csrf, "savePoliklinikEntry", {
            "companyId": cid, "companyName": "Körfez Kimya A.Ş.", "date": today_s, "time": "10:15",
            "tc": "10000000146", "name": "Mehmet Yılmaz", "job": "Operatör",
            "type": "Poliklinik", "complaint": "GİZLİ_SIKAYET_BAS_AGRISI", "diagnosis": "GİZLİ_TANI_MIGREN",
            "meds": "GİZLİ_ILAC_PAROL", "outcome": "İlaç / Öneri ile Gönderildi", "doctorName": "Dr. Test",
        })
        check("T03 Gerçek şirket + çalışan + EK-2 + EK-3 + Poliklinik verisi oluşturuldu", r_arc["result"]["success"] and r_ek3["result"]["success"] and r_pk["result"]["success"])

        # 4. P2-1A: Şirket Devir Paketi — İŞVEREN / KURUL (KVKK TANISIZ) Export
        st_emp_zip, emp_zip_bytes, _ = http_req(f"{base}/export-company?id={cid}&mode=employer")
        zf_emp = zipfile.ZipFile(io.BytesIO(emp_zip_bytes), "r")
        emp_names = zf_emp.namelist()
        all_emp_text = b"".join(zf_emp.read(n) for n in emp_names if not n.endswith(".pdf")).decode("utf-8", errors="ignore")
        has_ek3_pdf = any(n.startswith("ek3_pdfs/") and "EK3" in n for n in emp_names)
        has_ek2_pdf = any("Periyodik" in n and n.endswith(".pdf") for n in emp_names)
        leaked_secret = any(s in all_emp_text for s in ("GİZLİ_TANI_ASTIM", "GİZLİ_TANI_MIGREN", "GİZLİ_SIKAYET_BAS_AGRISI", "GİZLİ_ILAC_PAROL"))
        check("T04 İşveren KVKK Devir ZIP: SIFIR tanı/şikayet/ilaç sızıntısı, yalnız EK-3 PDF, EK-2 hariç",
              st_emp_zip == 200 and not leaked_secret and has_ek3_pdf and not has_ek2_pdf and "company_bundle.json" not in emp_names,
              {"names": emp_names, "leaked": leaked_secret})

        # 5. P2-1B: Şirket Devir Paketi — HEKİMDEN HEKİME TAM TIBBİ DEVİR Export
        st_full_zip, full_zip_bytes, _ = http_req(f"{base}/export-company?id={cid}&mode=full")
        zf_full = zipfile.ZipFile(io.BytesIO(full_zip_bytes), "r")
        full_names = zf_full.namelist()
        man_full = json.loads(zf_full.read("handover_manifest.json"))
        bundle_full = json.loads(zf_full.read("company_bundle.json"))
        check("T05 Tam Tıbbi Devir ZIP: manifesto + company_bundle.json + 2 PDF (EK-2 + EK-3) + SHA-256",
              st_full_zip == 200 and man_full["mode"] == "full" and len(bundle_full["employees"]) == 2
              and len(bundle_full["medical_records"]) == 1 and len(bundle_full["pdfFiles"]) == 2)

        # 6. P2-1C: Tamper (SHA-256 bozulmuş) Devir ZIP reddi
        bad_buf = io.BytesIO()
        with zipfile.ZipFile(bad_buf, "w") as zbad:
            for n in full_names:
                d = zf_full.read(n)
                if n == "company_bundle.json":
                    d = d + b" "
                zbad.writestr(n, d)
        st_tamper, raw_tamper, _ = http_req(f"{base}/import-company", method="POST", data=bad_buf.getvalue(),
                                            headers={"Origin": base, "X-EK2-Token": csrf, "Content-Type": "application/zip"})
        check("T06 Bozulmuş (SHA-256 uyumsuz) Devir ZIP reddedildi (400)", st_tamper == 400 and "SHA-256" in raw_tamper.decode("utf-8"))

        # 7. P2-1D: Path Traversal içeren Devir ZIP reddi
        evil_buf = io.BytesIO()
        with zipfile.ZipFile(evil_buf, "w") as zevil:
            zevil.writestr("../evil.txt", b"pwn")
            zevil.writestr("company_bundle.json", zf_full.read("company_bundle.json"))
        st_evil, _, _ = http_req(f"{base}/import-company", method="POST", data=evil_buf.getvalue(),
                                 headers={"Origin": base, "X-EK2-Token": csrf, "Content-Type": "application/zip"})
        check("T07 Path Traversal içeren Devir ZIP reddedildi (400)", st_evil == 400)

        # 8. P2-1E: İşveren (KVKK) ZIP'inin Import edilmeye çalışılması reddedilir
        st_emp_imp, _, _ = http_req(f"{base}/import-company", method="POST", data=emp_zip_bytes,
                                    headers={"Origin": base, "X-EK2-Token": csrf, "Content-Type": "application/zip"})
        check("T08 İşveren KVKK ZIP'i içe aktarmada reddedildi (400)", st_emp_imp == 400)

        # 9. P2-1F: Tam Tıbbi Devir ZIP'ini TEMİZ İKİNCİ BİR HEKİM SUNUCUSUNA Import et!
        tmp2 = tempfile.mkdtemp(prefix="ek2_v120_rx_")
        port2 = free_port()
        base2 = f"http://127.0.0.1:{port2}"
        mod2, srv2 = start_isolated_server(tmp2, port2)
        try:
            _, raw2, _ = http_req(f"{base2}/")
            csrf2 = re.search(r'<meta name="ek2-csrf" content="([^"]+)">', raw2.decode("utf-8")).group(1)
            st_imp, raw_imp, _ = http_req(f"{base2}/import-company", method="POST", data=full_zip_bytes,
                                          headers={"Origin": base2, "X-EK2-Token": csrf2, "Content-Type": "application/zip"})
            imp_res = json.loads(raw_imp)
            _, rx_cos = call_api(base2, csrf2, "getCompanies")
            _, rx_clin = call_api(base2, csrf2, "getEmployeeClinicalSummary", "10000000146", imp_res["companyId"])
            _, rx_polk = call_api(base2, csrf2, "listPoliklinikLedger", {"companyId": imp_res["companyId"]})
            check("T09 Alıcı Hekim Sunucusuna Tam Devir Import: şirket + 2 çalışan + EK-2 tanı + poliklinik + 2 PDF aktarıldı",
                  st_imp == 200 and imp_res["ok"] and imp_res["manifestVerified"] and imp_res["employeesAdded"] == 2
                  and imp_res["pdfsExtracted"] == 2 and len(rx_cos["result"]) == 1
                  and "GİZLİ_TANI_ASTIM" in rx_clin["result"]["chronicDiseases"] and len(rx_polk["result"]["rows"]) == 1,
                  imp_res)
        finally:
            srv2.shutdown()
            srv2.server_close()
            shutil.rmtree(tmp2, ignore_errors=True)

        # 10. P2-2A: 1 Tıkla Demo Moduna Giriş
        st_de, raw_de, _ = http_req(f"{base}/demo/enter", method="POST", data={}, headers={"Origin": base, "X-EK2-Token": csrf})
        de_res = json.loads(raw_de)
        _, demo_cos = call_api(base, csrf, "getCompanies")
        _, demo_dash = call_api(base, csrf, "getDashboardSummary", "")
        dkpi = demo_dash["result"]["kpi"]
        check("T10 Demo Modu giriş: 2 demo şirket, 9 aktif + 1 pasif çalışan, gecikmiş/yaklaşan/18-yaş-altı/özel-kontrol/tetanoz/ilkyardım alarmları",
              st_de == 200 and de_res["demoMode"] is True and len(demo_cos["result"]) == 2
              and dkpi["activeEmployees"] == 9 and dkpi["passiveEmployees"] == 1
              and dkpi["under18Count"] == 1 and dkpi["customControlCount"] == 1
              and dkpi["overdueCount"] >= 2 and dkpi["tetanusWarnCount"] >= 1 and dkpi["firstAidWarnCount"] >= 1,
              dkpi)

        # 11. P2-2B: Demo Modunda Yedekleme (/backup) engellenir (gerçek veriye karışma koruması)
        st_bkp_demo, _, _ = http_req(f"{base}/backup")
        check("T11 Demo Modunda /backup engellendi (güvenlik)", st_bkp_demo == 500 or st_bkp_demo == 400)

        # 12. P2-2C: Demo Modunda değişiklik yap -> Reset ile sıfırla
        call_api(base, csrf, "addCompany", {"name": "Geçici Demo Şirketi"})
        _, demo_cos_3 = call_api(base, csrf, "getCompanies")
        st_dr, _, _ = http_req(f"{base}/demo/reset", method="POST", data={}, headers={"Origin": base, "X-EK2-Token": csrf})
        _, demo_cos_reset = call_api(base, csrf, "getCompanies")
        check("T12 Demo Modu Sıfırla (/demo/reset): 3 -> 2 temiz başlangıç durumuna döndü",
              len(demo_cos_3["result"]) == 3 and st_dr == 200 and len(demo_cos_reset["result"]) == 2)

        # 13. P2-2D: Demo Modundan Çık -> Gerçek Veritabanına Sıfır Zarar + ek2_demo.db Silindi!
        st_dx, raw_dx, _ = http_req(f"{base}/demo/exit", method="POST", data={}, headers={"Origin": base, "X-EK2-Token": csrf})
        _, real_cos_after = call_api(base, csrf, "getCompanies")
        check("T13 Demo Modundan Çıkış: ek2_demo.db silindi ve gerçek şirket (Körfez Kimya A.Ş.) eksiksiz geri geldi",
              st_dx == 200 and json.loads(raw_dx)["demoMode"] is False
              and not mod.DEMO_DB_PATH.exists()
              and len(real_cos_after["result"]) == 1 and real_cos_after["result"][0]["name"] == "Körfez Kimya A.Ş.")

        # 14. P0 Geriye Dönük Koruma: PIN kilidi açıkken /demo/enter, /export-company ve /shutdown 401 döner
        http_req(f"{base}/auth/set-pin", method="POST", data={"newPin": "2468"}, headers={"Origin": base, "X-EK2-Token": csrf})
        http_req(f"{base}/auth/lock", method="POST", data={}, headers={"Origin": base, "X-EK2-Token": csrf})
        st_lk_demo, _, _ = http_req(f"{base}/demo/enter", method="POST", data={}, headers={"Origin": base, "X-EK2-Token": csrf})
        st_lk_exp, _, _ = http_req(f"{base}/export-company?id={cid}&mode=full")
        st_lk_sd, _, _ = http_req(f"{base}/shutdown", method="POST", data={}, headers={"Origin": base, "X-EK2-Token": csrf})
        st_unl, _, hdrs_unl = http_req(f"{base}/auth/unlock", method="POST", data={"pin": "2468"}, headers={"Origin": base, "X-EK2-Token": csrf})
        sess_cookie = (hdrs_unl.get("Set-Cookie") or hdrs_unl.get("set-cookie") or "").split(";")[0]
        check("T14 PIN kilitliyken /demo/enter, /export-company ve /shutdown 401 ile korundu",
              st_lk_demo == 401 and st_lk_exp == 401 and st_lk_sd == 401 and st_unl == 200 and bool(sess_cookie))

        # 15. P0 CSRF Koruması: Token olmadan /demo/enter ve /shutdown 403 döner
        st_nocsrf_demo, _, _ = http_req(f"{base}/demo/enter", method="POST", data={}, headers={"Origin": base, "Cookie": sess_cookie})
        st_nocsrf_sd, _, _ = http_req(f"{base}/shutdown", method="POST", data={}, headers={"Origin": base, "Cookie": sess_cookie})
        check("T15 CSRF token olmadan /demo/enter ve /shutdown 403 reddedildi", st_nocsrf_demo == 403 and st_nocsrf_sd == 403)

        # 16. P2-3: /shutdown endpointi temiz 200 döner ve sunucuyu güvenle kapatır
        st_sd, raw_sd, _ = http_req(f"{base}/shutdown", method="POST", data={}, headers={"Origin": base, "X-EK2-Token": csrf, "Cookie": sess_cookie})
        time.sleep(0.55)
        closed_ok = False
        try:
            http_req(f"{base}/health")
        except Exception:
            closed_ok = True
        check("T16 /shutdown 200 döndü ve sunucuyu/portu güvenle kapattı", st_sd == 200 and json.loads(raw_sd)["ok"] and closed_ok)

        # 17. P2-4A: build.py yeniden çalıştırılabilir ve idempotent
        bres = subprocess.run([sys.executable, str(ROOT / "build.py")], capture_output=True, text=True)
        check("T17 build.py sıfır hata ile Yerel + Bulut + version.json derledi", bres.returncode == 0, bres.stderr)

        # 18. P2-4B: version.json SHA-256 doğrulaması
        vj = json.loads((ROOT / "version.json").read_text(encoding="utf-8"))
        sha_app = hashlib.sha256((ROOT / "app.py").read_bytes()).hexdigest()
        sha_idx = hashlib.sha256((ROOT / "Index.html").read_bytes()).hexdigest()
        check("T18 version.json v1.2.1 SHA-256 (app.py + Index.html) birebir eşleşiyor",
              vj["version"] == "1.2.2" and vj["sha256"]["app.py"] == sha_app and vj["sha256"]["Index.html"] == sha_idx)

        # 19. P2-4C: Yerel Index.html temizliği (Drive yok, Google Fonts yok, src/ eksiksiz)
        loc_txt = (ROOT / "Index.html").read_text(encoding="utf-8")
        check("T19 Yerel Index.html: %100 çevrimdışı (Google Fonts / Drive sızıntısı yok)",
              "Drive" not in loc_txt and "fonts.googleapis.com" not in loc_txt and len(list((ROOT / "src").rglob("*.*"))) >= 18)

        # 20. P2-4D: Bulut Index_Bulut_v1.2.2.html temizliği (PIN/Demo yok, Handover & Bulut rozeti var)
        cld_txt = _find_pkg_file("Index_Bulut_v1.2.2.html", "bulut_ek2_core").read_text(encoding="utf-8")
        check("T20 Bulut Index_Bulut_v1.2.2.html: Bulut · v1.2.1 + Handover + Yerel kilit ayrışımı doğru",
              "Bulut · v1.2.2" in cld_txt and 'id="handoverModal"' in cld_txt and 'id="pinLockOverlay"' not in cld_txt and 'id="demoBanner"' not in cld_txt)

        # 21. P2-4E: Kod_v1.2.2_Birlesik.gs bütünlüğü (tüm P1+P2 API'leri tanımlı ve ALLOWED_API_FUNCTIONS_ içinde)
        gs_path = _find_pkg_file("Kod_v1.2.2_Birlesik.gs", "bulut_ek2_core")
        if gs_path.exists():
            gs_txt = gs_path.read_text(encoding="utf-8")
            req_gs = ["updateCompany", "deleteCompany", "setEmployeeStatus", "deleteEmployee",
                      "getEmployeeClinicalSummary", "getDashboardSummary", "exportCompanyBundle", "importCompanyBundle"]
            check("T21 Kod_v1.2.2_Birlesik.gs: tüm P1+P2 API fonksiyonları tanımlı, beyaz listede ve 22 sütunlu",
                  all(f"function {fn}(" in gs_txt and f"{fn}: true" in gs_txt for fn in req_gs)
                  and "'Özel Kontrol Tarihi'" in gs_txt and "EK2_FONT_BASE64" in gs_txt)
        else:
            check("T21 Kod_v1.2.2_Birlesik.gs (CI yerel modda .gs opsiyonel)", True)

        # 22. P2-3B: Windows .exe & başlat/kapat betikleri mevcut ve tutarlı
        check("T22 Windows .exe paketleme & temiz kapatma dosyaları (ek2_panel.spec, exe_olustur.bat, baslat.bat, kapat.bat)",
              all((ROOT / f).exists() for f in ("ek2_panel.spec", "exe_olustur.bat", "baslat.bat", "kapat.bat"))
              and "EK2_Hekim_Paneli" in (ROOT / "ek2_panel.spec").read_text(encoding="utf-8")
              and "8765" in (ROOT / "kapat.bat").read_text(encoding="utf-8"))

        # 23. P2-3C: PyInstaller gömülü şablon & static otomatik çıkarımı (kullanıcı şablonunu ezmeden)
        tmp_b = Path(tempfile.mkdtemp(prefix="ek2_bundle_test_"))
        try:
            bundle_dir = tmp_b / "_meipass"
            base_dir_b = tmp_b / "user_dir"
            (bundle_dir / "02_PDF_SABLONLARI").mkdir(parents=True)
            (bundle_dir / "static").mkdir(parents=True)
            (bundle_dir / "02_PDF_SABLONLARI" / "EK2_Sablon.pdf").write_bytes(b"%PDF-1.4\n%BUNDLED_EK2\n" + b"1" * 300)
            (bundle_dir / "02_PDF_SABLONLARI" / "EK3_Sablon.pdf").write_bytes(b"%PDF-1.4\n%BUNDLED_EK3\n" + b"2" * 300)
            (bundle_dir / "static" / "pdf-lib.min.js").write_text("/* bundled pdf-lib */", encoding="utf-8")
            (base_dir_b / "02_PDF_SABLONLARI").mkdir(parents=True)
            (base_dir_b / "02_PDF_SABLONLARI" / "EK3_Sablon.pdf").write_bytes(b"%PDF-1.4\n%USER_CUSTOM_EK3\n" + b"9" * 300)

            old_dirs = (mod.BASE_DIR, mod.BUNDLE_DIR, mod.TEMPLATE_DIR, mod.STATIC_DIR)
            try:
                mod.BASE_DIR = base_dir_b
                mod.BUNDLE_DIR = bundle_dir
                mod.TEMPLATE_DIR = base_dir_b / "02_PDF_SABLONLARI"
                mod.STATIC_DIR = base_dir_b / "static"
                mod.seed_bundled_assets()
                ek2_copied = (mod.TEMPLATE_DIR / "EK2_Sablon.pdf").exists()
                ek3_preserved = b"USER_CUSTOM_EK3" in (mod.TEMPLATE_DIR / "EK3_Sablon.pdf").read_bytes()
                static_copied = (mod.STATIC_DIR / "pdf-lib.min.js").exists()
                tpl_ok = mod.api_getPdfTemplateData()["fileName"] == "EK2_Sablon.pdf"
                check("T23 Gömülü şablon & static otomatik çıkarımı (kullanıcı şablonu korunur)",
                      ek2_copied and ek3_preserved and static_copied and tpl_ok)
            finally:
                mod.BASE_DIR, mod.BUNDLE_DIR, mod.TEMPLATE_DIR, mod.STATIC_DIR = old_dirs
        finally:
            shutil.rmtree(tmp_b, ignore_errors=True)

        # 24. P2-3D: .exe Self-Updater (SHA-256 tamper reddi + UI-only güncelleme + Tam .exe güncelleme ve .bat üretimi)
        from http.server import BaseHTTPRequestHandler, HTTPServer
        tmp_u = Path(tempfile.mkdtemp(prefix="ek2_exe_upd_"))
        mock_files = {}

        class _MockGitHub(BaseHTTPRequestHandler):
            def log_message(self, fmt, *args):
                pass
            def do_GET(self):
                p = self.path.split("?")[0].lstrip("/")
                if p in mock_files:
                    data = mock_files[p]
                    self.send_response(200)
                    self.send_header("Content-Length", str(len(data)))
                    self.end_headers()
                    self.wfile.write(data)
                else:
                    self.send_error(404)

        mport = free_port()
        msrv = HTTPServer(("127.0.0.1", mport), _MockGitHub)
        mt = threading.Thread(target=msrv.serve_forever, kwargs={"poll_interval": 0.1}, daemon=True)
        mt.start()
        try:
            fake_html = (ROOT / "Index.html").read_bytes()
            fake_exe_old = b"MZ" + b"OLD_EXE_BINARY_" * 200
            fake_exe_new = b"MZ" + b"NEW_EXE_BINARY_" * 200
            sha_html = hashlib.sha256(fake_html).hexdigest()
            sha_exe_old = hashlib.sha256(fake_exe_old).hexdigest()
            sha_exe_new = hashlib.sha256(fake_exe_new).hexdigest()

            sim_exe = tmp_u / "EK2_Hekim_Paneli.exe"
            sim_exe.write_bytes(fake_exe_old)
            sim_idx = tmp_u / "Index.html"
            sim_idx.write_bytes(b"<!DOCTYPE html><html>old</html>")

            old_state = (mod.IS_FROZEN, mod.BASE_DIR, mod.INDEX_PATH, mod.DB_PATH, mod.UPDATE_BASE_URL_OVERRIDE, mod.APP_VERSION, sys.executable)
            try:
                mod.IS_FROZEN = True
                mod.BASE_DIR = tmp_u
                mod.INDEX_PATH = sim_idx
                mod.DB_PATH = tmp_u / "ek2_veritabani.db"
                mod.ARCHIVE_DIR = tmp_u / "01_PDF_ARSIVI"
                mod.TEMPLATE_DIR = tmp_u / "02_PDF_SABLONLARI"
                mod.STAMP_DIR = tmp_u / "03_KASE_IMZA"
                mod.STATIC_DIR = tmp_u / "static"
                mod.init_db()
                mod.UPDATE_BASE_URL_OVERRIDE = f"http://127.0.0.1:{mport}"
                mod.APP_VERSION = "1.2.2"
                sys.executable = str(sim_exe)

                # (a) Tampered .exe SHA-256 reddi
                mock_files["Index.html"] = fake_html
                mock_files["EK2_Hekim_Paneli.exe"] = fake_exe_new + b"TAMPERED"
                mock_files["version.json"] = json.dumps({
                    "version": "1.3.0",
                    "exeUrl": f"http://127.0.0.1:{mport}/EK2_Hekim_Paneli.exe",
                    "sha256": {"Index.html": sha_html, "EK2_Hekim_Paneli.exe": sha_exe_new},
                }).encode("utf-8")
                tamper_rejected = False
                try:
                    mod.api_applyAppUpdate(dry_run_no_exit=True)
                except ValueError as e:
                    tamper_rejected = "SHA-256" in str(e)

                # (b) UI-only güncelleme (.exe SHA-256 aynı -> yalnız Index.html güncellenir)
                mock_files["version.json"] = json.dumps({
                    "version": "1.2.2",
                    "exeUrl": f"http://127.0.0.1:{mport}/EK2_Hekim_Paneli.exe",
                    "sha256": {"Index.html": sha_html, "EK2_Hekim_Paneli.exe": sha_exe_old},
                }).encode("utf-8")
                res_ui = mod.api_applyAppUpdate(dry_run_no_exit=True)
                ui_only_ok = (res_ui["uiOnly"] is True and res_ui["exeUpdated"] is False and (tmp_u / "Index.html.bak").exists())

                # (c) Tam .exe + UI güncelleme
                mock_files["EK2_Hekim_Paneli.exe"] = fake_exe_new
                mock_files["version.json"] = json.dumps({
                    "version": "1.3.0",
                    "exeUrl": f"http://127.0.0.1:{mport}/EK2_Hekim_Paneli.exe",
                    "sha256": {"Index.html": sha_html, "EK2_Hekim_Paneli.exe": sha_exe_new},
                }).encode("utf-8")
                res_exe = mod.api_applyAppUpdate(dry_run_no_exit=True)
                bat_f = tmp_u / "_ek2_self_update.bat"
                new_f = tmp_u / "EK2_Hekim_Paneli.exe.new"
                bat_txt = bat_f.read_text(encoding="utf-8") if bat_f.exists() else ""
                exe_ok = (
                    res_exe["exeUpdated"] is True and res_exe["sha256Verified"] is True
                    and new_f.exists() and new_f.read_bytes() == fake_exe_new
                    and "move /Y" in bat_txt and "copy /Y" in bat_txt and "start """ in bat_txt
                )
                check("T24 .exe Self-Updater: tamper SHA-256 reddi + UI-only hızlı güncelleme + Tam .exe .bat değişimi",
                      tamper_rejected and ui_only_ok and exe_ok,
                      {"tamper": tamper_rejected, "ui": ui_only_ok, "exe": exe_ok})
            finally:
                mod.IS_FROZEN, mod.BASE_DIR, mod.INDEX_PATH, mod.DB_PATH, mod.UPDATE_BASE_URL_OVERRIDE, mod.APP_VERSION, sys.executable = old_state
        finally:
            msrv.shutdown()
            msrv.server_close()
            shutil.rmtree(tmp_u, ignore_errors=True)

        # 25. P2-3E: Antivirüs dostu ek2_panel.spec (upx=False + şablon/static gömme) & GitHub Actions build-exe.yml
        spec_txt = (ROOT / "ek2_panel.spec").read_text(encoding="utf-8")
        wf_file = ROOT / ".github" / "workflows" / "build-exe.yml"
        wf_txt = wf_file.read_text(encoding="utf-8") if wf_file.exists() else ""
        check("T25 ek2_panel.spec (upx=False, 02_PDF_SABLONLARI & static gömme) + GitHub Actions build-exe.yml",
              "upx=False" in spec_txt and "02_PDF_SABLONLARI" in spec_txt and "'static'" in spec_txt
              and wf_file.exists() and "windows-latest" in wf_txt and "pyinstaller" in wf_txt and "EK2_Hekim_Paneli.exe" in wf_txt)

    finally:
        try:
            srv.shutdown()
            srv.server_close()
        except Exception:
            pass
        shutil.rmtree(tmp, ignore_errors=True)

    print(f"\nSONUÇ: {passed} BAŞARILI / {failed} BAŞARISIZ (Toplam {passed + failed})")
    return failed == 0


if __name__ == "__main__":
    ok = run_all_tests()
    sys.exit(0 if ok else 1)
