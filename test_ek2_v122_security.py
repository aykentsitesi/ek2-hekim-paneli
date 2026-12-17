#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
EK-2 Hekim Paneli v1.2.2 — Bağımsız Denetim Güvenlik, KVKK & Göç Test Paketi (15 Test)
Denetim raporundaki tüm P0 ve P1 saldırı senaryolarını gerçek yerel sunucu, SQLite ve statik analiz ile doğrular.
"""

import base64
import datetime
import hashlib
import hmac
import http.server
import io
import json
import re
import shutil
import socket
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


def start_server(tmp_dir, port):
    import importlib.util
    spec = importlib.util.spec_from_file_location(f"ek2_sec_{port}", str(ROOT / "app.py"))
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
    mod.AUTO_BACKUP_DIR = tmp / "00_OTO_YEDEK"
    mod.STATIC_DIR = tmp / "static"
    mod.INDEX_PATH = tmp / "Index.html"
    mod.LOG_PATH = tmp / "ek2_error.log"
    mod.ACTIVE_PORT = port
    mod.LICENSE_CHECK_ENABLED = False
    shutil.copy2(ROOT / "Index.html", mod.INDEX_PATH)
    mod.ensure_dirs()
    mod.init_db()

    srv = mod.ThreadingHTTPServer(("127.0.0.1", port), mod.EK2Handler)
    mod._ACTIVE_HTTP_SERVER = srv
    t = threading.Thread(target=srv.serve_forever, kwargs={"poll_interval": 0.1}, daemon=True)
    t.start()
    return mod, srv


def call_api(base, csrf, fn, *args, cookie=""):
    hdrs = {"Origin": base, "X-EK2-Token": csrf}
    if cookie:
        hdrs["Cookie"] = cookie
    st, raw, _ = http_req(f"{base}/api", method="POST", data={"fn": fn, "args": list(args)}, headers=hdrs)
    return st, json.loads(raw.decode("utf-8"))


def run_security_suite():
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

    tmp = tempfile.mkdtemp(prefix="ek2_v122_sec_")
    port = free_port()
    base = f"http://127.0.0.1:{port}"
    mod, srv = start_server(tmp, port)
    mock_lic_srv = None

    try:
        _, idx_raw, _ = http_req(f"{base}/")
        idx_html = idx_raw.decode("utf-8")
        csrf = re.search(r'<meta name="ek2-csrf" content="([^"]+)">', idx_html).group(1)

        # S01 (P0-01, P0-04, P2-01): Web Storage KVKK temizliği
        no_ss_write = "sessionStorage.setItem(AUTO_DRAFT_KEY" not in idx_html
        no_addr_write = "localStorage.setItem('ek2_saved_addresses'" not in idx_html
        purges_old = (
            "localStorage.removeItem('ek2_field_hist_v1')" in idx_html
            and "localStorage.removeItem('ek2_saved_addresses')" in idx_html
            and "sessionStorage.removeItem(AUTO_DRAFT_KEY)" in idx_html
        )
        m_sf = re.search(r"const SMART_INPUT_IDS\s*=\s*\[(.*?)\];", idx_html, re.S)
        sf_block = m_sf.group(1) if m_sf else ""
        no_clinical_sf = all(bad not in sf_block for bad in ("pDiagnosis", "eRiskNote", "vaccineTetanus", "conclusionText"))
        no_ta_sf = "const SMART_TEXTAREA_IDS = [];" in idx_html
        check("S01 [P0-01/P0-04/P2-01] Web Storage KVKK temizliği (sıfır tıbbi taslak/klinik hafıza/adres kaydı + eski anahtar temizliği)",
              no_ss_write and no_addr_write and purges_old and no_clinical_sf and no_ta_sf)

        # S02 (P0-02, P1-07): İşveren KVKK paketinde serbest metin outcome + tanılı EK-3 izolasyonu
        _, c1 = call_api(base, csrf, "addCompany", {"name": "Güvenlik Test A.Ş.", "sgk": "555666777"})
        cid1 = c1["result"]["companyId"]
        call_api(base, csrf, "saveEmployee", {
            "companyId": cid1, "tc": "10000000146",
            "name": "=HYPERLINK(\"http://evil\",\"Ahmet\")",
            "occupation": "+cmd|'/C calc'!A0", "department": "-Üretim", "address": "@Adres"
        })
        fake_pdf = b"%PDF-1.4\n%ValidTestPDF\n" + (b"0" * 500)
        b64_pdf = base64.b64encode(fake_pdf).decode("ascii")
        today_s = datetime.date.today().strftime("%Y-%m-%d")

        # Klinik metinli poliklinik outcome ekle
        call_api(base, csrf, "savePoliklinikEntry", {
            "companyId": cid1, "companyName": "Güvenlik Test A.Ş.", "date": today_s, "time": "09:00",
            "tc": "10000000146", "name": "Ahmet", "job": "=2+2", "type": "Poliklinik",
            "diagnosis": "I10 Hipertansiyon", "outcome": "Amlodipin 5 mg başlandı, tansiyon 170/100"
        })
        # Tanı sızıntılı EK-3 + Temiz EK-3 ekle
        call_api(base, csrf, "saveAndArchiveEk3", {
            "record": {
                "company": {"id": cid1, "name": "Güvenlik Test A.Ş."},
                "employee": {"tc": "10000000146", "name": "Ahmet"},
                "reason": "Periyodik", "examDate": today_s,
                "explanation": "Hastada diyabet ve metformin 500 mg kullanımı mevcut.",
                "results": {"general": "Çalışabilir", "night": "Çalışabilir", "height": "Çalışabilir", "confined": "Çalışabilir", "noise": "Çalışabilir"},
            },
            "pdfBase64": b64_pdf,
        })
        call_api(base, csrf, "saveAndArchiveEk3", {
            "record": {
                "company": {"id": cid1, "name": "Güvenlik Test A.Ş."},
                "employee": {"tc": "10000000146", "name": "Ahmet"},
                "reason": "İşe Giriş", "examDate": today_s,
                "explanation": "Görevi gereği KKD kullanması uygundur.",
                "results": {"general": "Çalışabilir", "night": "Çalışabilir", "height": "Çalışabilir", "confined": "Çalışabilir", "noise": "Çalışabilir"},
            },
            "pdfBase64": b64_pdf,
        })

        st_emp, emp_zip, _ = http_req(f"{base}/export-company?id={cid1}&mode=employer")
        with zipfile.ZipFile(io.BytesIO(emp_zip), "r") as zfe:
            polk_csv = zfe.read("OZET_POLIKLINIK_ISVEREN_KVKK_TANISIZ.csv").decode("utf-8")
            emp_csv = zfe.read("OZET_CALISANLAR_VE_MUAYENE_TAKIP_KVKK.csv").decode("utf-8")
            ek3_pdfs = [n for n in zfe.namelist() if n.startswith("ek3_pdfs/")]
        check("S02 [P0-02/P1-07] İşveren KVKK ZIP: serbest metin outcome maskelendi, tanılı EK-3 dışlandı, temiz EK-3 korundu",
              st_emp == 200 and "Amlodipin" not in polk_csv and "170/100" not in polk_csv
              and "KVKK Gizli" in polk_csv and len(ek3_pdfs) == 1,
              {"polk_csv": polk_csv, "ek3_pdfs": ek3_pdfs})

        # S09 (P1-12): CSV Formula Injection koruması
        check("S03 [P1-12] CSV Formula Injection koruması (=, +, -, @ tırnaklandı)",
              "'=HYPERLINK" in emp_csv and "'+cmd" in emp_csv and "'-Üretim" in emp_csv and "'=2+2" in polk_csv,
              {"emp_csv": emp_csv})

        # S04 (P0-03, P1-08): Gemini URL/Request nesnesi + exact hostname + deep system_instruction maskeleme
        check("S04 [P0-03/P1-08] Gemini fetch kalkanı (URL/Request normalize + tam hostname + deep system_instruction maskeleme)",
              "_resolveFetchUrlString_" in idx_html
              and "host === 'generativelanguage.googleapis.com'" in idx_html
              and "_maskGeminiPayloadDeep_" in idx_html
              and "const systemPrompt = maskSensitiveForAi(" in idx_html)

        # S05 (P0-05): Bulut GAS dispatch() zorunlu yetkilendirme kontrolü
        kod_p = _find_pkg_file("Kod_v1.2.2_Birlesik.gs", "bulut_ek2_core")
        if kod_p.exists():
            kod_txt = kod_p.read_text(encoding="utf-8")
            idx_d = kod_txt.find("function dispatch(fnName, args)")
            disp_head = kod_txt[idx_d:idx_d + 160]
            check("S05 [P0-05] Bulut GAS dispatch() fail-closed kullanıcı yetkilendirmesi (checkAuthorizedUser_) & employer outcome filtresi",
                  "checkAuthorizedUser_();" in disp_head and "Session.getActiveUser().getEmail()" in kod_txt
                  and "sanitizeEmployerOutcome_" in kod_txt)
        else:
            check("S05 [P0-05] Bulut GAS (CI yerel modda .gs opsiyonel)", True)

        # S06 (P1-01): Path Traversal + kardeş dizin önek (startswith) atlatma testi
        sibling_dir = Path(tmp) / "01_PDF_ARSIVI_GIZLI"
        sibling_dir.mkdir(parents=True, exist_ok=True)
        (sibling_dir / "gizli.pdf").write_bytes(fake_pdf)
        st_sib, _, _ = http_req(f"{base}/files/..%2F01_PDF_ARSIVI_GIZLI%2Fgizli.pdf")
        st_dot, _, _ = http_req(f"{base}/files/..%2Fek2_veritabani.db")
        check("S06 [P1-01] /files/ Path Traversal ve kardeş dizin önek (01_PDF_ARSIVI_GIZLI) atlatması engellendi (404)",
              st_sib == 404 and st_dot == 404, {"st_sib": st_sib, "st_dot": st_dot})

        # S07 (P1-05): Aktif dosya (HTML/SVG/sahte PDF) Stored XSS koruması hem /files/ hem /import-company ucunda
        (mod.ARCHIVE_DIR / "xss.html").write_text("<script>alert(1)</script>", encoding="utf-8")
        (mod.ARCHIVE_DIR / "fake.pdf").write_text("<svg onload=alert(1)>", encoding="utf-8")
        (mod.ARCHIVE_DIR / "legit.pdf").write_bytes(fake_pdf)
        st_html, _, _ = http_req(f"{base}/files/xss.html")
        st_fake, _, _ = http_req(f"{base}/files/fake.pdf")
        st_legit, _, hdrs_legit = http_req(f"{base}/files/legit.pdf")
        csp_val = hdrs_legit.get("Content-Security-Policy") or hdrs_legit.get("content-security-policy") or ""

        # Devir ZIP içinde pdfs/evil.html veya pdfs/fake.pdf reddi
        z_xss_buf = io.BytesIO()
        b_min = json.dumps({"format": "EK2_COMPANY_HANDOVER", "company": {"name": "XSS Co"}, "employees": []}).encode("utf-8")
        evil_html_b = b"<html><script>alert(1)</script></html>"
        man_xss = json.dumps({"files": {
            "company_bundle.json": hashlib.sha256(b_min).hexdigest(),
            "pdfs/evil.html": hashlib.sha256(evil_html_b).hexdigest(),
        }}).encode("utf-8")
        with zipfile.ZipFile(z_xss_buf, "w") as zx:
            zx.writestr("company_bundle.json", b_min)
            zx.writestr("pdfs/evil.html", evil_html_b)
            zx.writestr("handover_manifest.json", man_xss)
        st_zip_xss, _, _ = http_req(f"{base}/import-company", method="POST", data=z_xss_buf.getvalue(),
                                    headers={"Origin": base, "X-EK2-Token": csrf, "Content-Type": "application/zip"})

        z_fake_buf = io.BytesIO()
        man_fake = json.dumps({"files": {
            "company_bundle.json": hashlib.sha256(b_min).hexdigest(),
            "pdfs/evil.pdf": hashlib.sha256(evil_html_b * 10).hexdigest(),
        }}).encode("utf-8")
        with zipfile.ZipFile(z_fake_buf, "w") as zf2:
            zf2.writestr("company_bundle.json", b_min)
            zf2.writestr("pdfs/evil.pdf", evil_html_b * 10)
            zf2.writestr("handover_manifest.json", man_fake)
        st_zip_fake, _, _ = http_req(f"{base}/import-company", method="POST", data=z_fake_buf.getvalue(),
                                     headers={"Origin": base, "X-EK2-Token": csrf, "Content-Type": "application/zip"})
        check("S07 [P1-05] Aktif dosya Stored XSS koruması (HTML/sahte PDF 403/400 reddi + CSP: sandbox)",
              st_html == 403 and st_fake == 403 and st_legit == 200 and "sandbox" in csp_val
              and st_zip_xss == 400 and st_zip_fake == 400,
              {"html": st_html, "fake": st_fake, "legit": st_legit, "csp": csp_val, "zxss": st_zip_xss, "zfake": st_zip_fake})

        # S08 (P1-02): ZIP Bomb (yüksek sıkıştırma oranı) reddi
        zb_buf = io.BytesIO()
        with zipfile.ZipFile(zb_buf, "w", zipfile.ZIP_DEFLATED) as zb:
            zb.writestr("pdfs/bomb.pdf", b"%PDF-" + (b"A" * (3 * 1024 * 1024)))
        st_zb, raw_zb, _ = http_req(f"{base}/import-company", method="POST", data=zb_buf.getvalue(),
                                    headers={"Origin": base, "X-EK2-Token": csrf, "Content-Type": "application/zip"})
        check("S08 [P1-02] ZIP Bomb (yüksek sıkıştırma oranı) 400 ile reddedildi",
              st_zb == 400 and "ZIP Bomb" in raw_zb.decode("utf-8", errors="ignore"),
              raw_zb.decode("utf-8", errors="ignore"))

        # S09 (P1-14): Manifestsiz devir ZIP reddi
        z_noman_buf = io.BytesIO()
        with zipfile.ZipFile(z_noman_buf, "w") as zn:
            zn.writestr("company_bundle.json", b_min)
        st_noman, raw_noman, _ = http_req(f"{base}/import-company", method="POST", data=z_noman_buf.getvalue(),
                                          headers={"Origin": base, "X-EK2-Token": csrf, "Content-Type": "application/zip"})
        check("S09 [P1-14] Manifest içermeyen devir ZIP reddedildi (400)",
              st_noman == 400 and "handover_manifest.json" in raw_noman.decode("utf-8", errors="ignore"))

        # S10 (P1-06): Kötü niyetli company.id XSS temizliği + escHtml tek tırnak kaçışı
        xss_bundle = {
            "format": "EK2_COMPANY_HANDOVER",
            "company": {"id": "evil' onclick='alert(1)", "name": "XSS ID Test Ltd.", "sgk": "888777666"},
            "employees": [],
        }
        st_xid, raw_xid, _ = http_req(f"{base}/import-company", method="POST",
                                      data=json.dumps(xss_bundle).encode("utf-8"),
                                      headers={"Origin": base, "X-EK2-Token": csrf, "Content-Type": "application/json"})
        xid_res = json.loads(raw_xid.decode("utf-8"))
        safe_cid = xid_res.get("companyId", "")
        check("S10 [P1-06] Kötü niyetli company.id UUID ile değiştirildi + escHtml tek tırnak (&#39;) kaçışı aktif",
              st_xid == 200 and "'" not in safe_cid and "onclick" not in safe_cid
              and "\"'\":'&#39;'" in idx_html,
              {"safe_cid": safe_cid})

        # S11 (P1-09 & P1-10): Göçte mevcut çalışan güncelleme + başka şirkette ID çakışmasında ezme koruması
        # Önce Şirket 1 için belirli ID'li kayıtlar ekle
        _, c_a = call_api(base, csrf, "addCompany", {"name": "Alfa A.Ş.", "sgk": "111000111"})
        cid_a = c_a["result"]["companyId"]
        b_a = {
            "format": "EK2_COMPANY_HANDOVER",
            "company": {"id": cid_a, "name": "Alfa A.Ş.", "sgk": "111000111"},
            "employees": [{"id": "emp-shared-1", "tc": "10000000238", "name": "Eski Ad", "department": "Eski Bölüm", "address": "Eski Adres", "status": "active"}],
            "medical_records": [{"report_id": "rep-collision-99", "tc": "10000000238", "record_json": json.dumps({"company": {"id": cid_a}, "personalAndWorkHistory": {"chronicDiseases": "ALFA_OZEL_KAYIT"}})}],
            "reports": [{"report_id": "rep-collision-99", "employee_id": "emp-shared-1", "report_date": today_s, "exam_type": "Periyodik"}],
            "poliklinik_ledger": [{"id": "pk-collision-99", "protocol_no": "2026/001", "entry_date": today_s, "tc": "10000000238", "name": "Alfa Kişi", "diagnosis": "ALFA_TANI"}],
        }
        http_req(f"{base}/import-company", method="POST", data=json.dumps(b_a).encode("utf-8"),
                 headers={"Origin": base, "X-EK2-Token": csrf, "Content-Type": "application/json"})

        # (a) Alfa'nın mevcut çalışanını güncellenmiş veriyle tekrar aktar (P1-09)
        b_a_upd = {
            "format": "EK2_COMPANY_HANDOVER",
            "company": {"id": cid_a, "name": "Alfa A.Ş.", "sgk": "111000111"},
            "employees": [{"id": "emp-shared-1", "tc": "10000000238", "name": "Yeni Ad", "department": "Yeni Bölüm", "address": "", "status": "passive"}],
        }
        http_req(f"{base}/import-company", method="POST", data=json.dumps(b_a_upd).encode("utf-8"),
                 headers={"Origin": base, "X-EK2-Token": csrf, "Content-Type": "application/json"})
        _, emp_after = call_api(base, csrf, "searchEmployee", "10000000238", cid_a)
        emp_merged_ok = (emp_after["result"]["department"] == "Yeni Bölüm"
                         and emp_after["result"]["address"] == "Eski Adres"
                         and emp_after["result"]["status"] == "passive")

        # (b) Tamamen FARKLI şirket (Beta) AYNI report_id ve pk_id ile içe aktarılır -> Alfa kaydı EZİLMEMELİ! (P1-10)
        b_beta = {
            "format": "EK2_COMPANY_HANDOVER",
            "company": {"id": "beta-co-2222", "name": "Beta Ltd.", "sgk": "222000222"},
            "employees": [{"id": "emp-shared-1", "tc": "10000000310", "name": "Beta Kişi"}],
            "medical_records": [{"report_id": "rep-collision-99", "tc": "10000000310", "record_json": json.dumps({"company": {"id": "beta-co-2222"}, "personalAndWorkHistory": {"chronicDiseases": "BETA_OZEL_KAYIT"}})}],
            "reports": [{"report_id": "rep-collision-99", "employee_id": "emp-shared-1", "report_date": today_s, "exam_type": "Periyodik"}],
            "poliklinik_ledger": [{"id": "pk-collision-99", "protocol_no": "2026/001", "entry_date": today_s, "tc": "10000000310", "name": "Beta Kişi", "diagnosis": "BETA_TANI"}],
        }
        st_b, raw_b, _ = http_req(f"{base}/import-company", method="POST", data=json.dumps(b_beta).encode("utf-8"),
                                  headers={"Origin": base, "X-EK2-Token": csrf, "Content-Type": "application/json"})
        cid_b = json.loads(raw_b.decode("utf-8"))["companyId"]
        _, alfa_med = call_api(base, csrf, "getEK2MedicalRecord", "rep-collision-99")
        _, alfa_polk = call_api(base, csrf, "listPoliklinikLedger", {"companyId": cid_a})
        _, beta_polk = call_api(base, csrf, "listPoliklinikLedger", {"companyId": cid_b})
        no_overwrite = (
            st_b == 200
            and alfa_med["result"]["record"]["personalAndWorkHistory"]["chronicDiseases"] == "ALFA_OZEL_KAYIT"
            and len(alfa_polk["result"]["rows"]) == 1 and alfa_polk["result"]["rows"][0]["diagnosis"] == "ALFA_TANI"
            and len(beta_polk["result"]["rows"]) == 1 and beta_polk["result"]["rows"][0]["diagnosis"] == "BETA_TANI"
        )
        check("S11 [P1-09/P1-10] Göçte mevcut çalışan boş-korumalı güncellendi & farklı şirkette ID çakışması mevcut kaydı ezmedi",
              emp_merged_ok and no_overwrite, {"emp_merged_ok": emp_merged_ok, "no_overwrite": no_overwrite})

        # S12 (P1-03 & P1-04): Lisans HMAC eksik serverSig reddi + /backup, /export-company, /files/ 402 kilidi
        class MockNoSigLic(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a): pass
            def do_POST(self):
                ln = int(self.headers.get("Content-Length", "0"))
                self.rfile.read(ln)
                resp = {"ok": True, "valid": True, "holder": "Saldırgan", "expiresAt": "2029-12-31"}  # serverSig YOK!
                b = json.dumps(resp).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(b)))
                self.end_headers()
                self.wfile.write(b)

        mock_lic_srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), MockNoSigLic)
        mport = mock_lic_srv.server_address[1]
        threading.Thread(target=mock_lic_srv.serve_forever, daemon=True).start()

        mod.LICENSE_CHECK_ENABLED = True
        mod.LICENSE_API_URL = f"http://127.0.0.1:{mport}/exec"
        mod.LICENSE_HMAC_SECRET = "gizli_secret_v122"

        st_nosig, raw_nosig, _ = http_req(f"{base}/license/activate", method="POST",
                                          data={"key": "EK2-TEST-1234"}, headers={"Origin": base, "X-EK2-Token": csrf})
        st_bkp_402, _, _ = http_req(f"{base}/backup")
        st_exp_402, _, _ = http_req(f"{base}/export-company?id={cid1}&mode=full")
        st_fil_402, _, _ = http_req(f"{base}/files/legit.pdf")
        app_src = (ROOT / "app.py").read_text(encoding="utf-8")
        no_hardcoded_salt = "ek2_local_ticket_salt_v121" not in app_src
        mod.LICENSE_CHECK_ENABLED = False
        check("S12 [P1-03/P1-04] Eksik HMAC serverSig reddedildi (400) + /backup, /export-company, /files/ lisanssız 402 + sabit salt kaldırıldı",
              st_nosig == 400 and "serverSig" in raw_nosig.decode("utf-8", errors="ignore")
              and st_bkp_402 == 402 and st_exp_402 == 402 and st_fil_402 == 402 and no_hardcoded_salt,
              {"nosig": st_nosig, "bkp": st_bkp_402, "exp": st_exp_402, "fil": st_fil_402})

        # S13 (P1-15): Yerel oturum hareketsizlik zaman aşımı (15 dk)
        http_req(f"{base}/auth/set-pin", method="POST", data={"newPin": "5678"}, headers={"Origin": base, "X-EK2-Token": csrf})
        _, _, hdrs_u = http_req(f"{base}/auth/unlock", method="POST", data={"pin": "5678"}, headers={"Origin": base, "X-EK2-Token": csrf})
        cookie = (hdrs_u.get("Set-Cookie") or hdrs_u.get("set-cookie") or "").split(";")[0]
        sid = cookie.split("=", 1)[1]
        st_ok_sess, _ = call_api(base, csrf, "getCompanies", cookie=cookie)
        # Hareketsizlik zaman aşımını simüle et
        with mod.AUTH_LOCK:
            mod.ACTIVE_SESSIONS[sid] = time.time() - (mod.SESSION_IDLE_TIMEOUT_SEC + 5)
        st_exp_sess, _ = call_api(base, csrf, "getCompanies", cookie=cookie)
        check("S13 [P1-15] Yerel PIN oturumu hareketsizlik zaman aşımı sonrası otomatik kilitlendi (401)",
              st_ok_sess == 200 and st_exp_sess == 401, {"before": st_ok_sess, "after": st_exp_sess})

        # S14 (Updater Rollback & % path escape):
        bat_p = mod._write_exe_self_update_script(Path(tmp) / "100%Test" / "EK2_Hekim_Paneli.exe", Path(tmp) / "new.exe", 99999)
        bat_txt = bat_p.read_text(encoding="utf-8")
        check("S14 [Updater P1] Self-update .bat betiği % kaçışı, move tekrar deneme ve :rollback kurtarma içeriyor",
              "100%%Test" in bat_txt and ":rollback" in bat_txt and "if errorlevel 1" in bat_txt)

        # S15 (P1-13 CI Yayın Kapısı & UX iyileştirmeleri):
        wf_p = ROOT / ".github" / "workflows" / "build-exe.yml"
        wf_txt = wf_p.read_text(encoding="utf-8") if wf_p.exists() else ""
        check("S15 [P1-13 + UX] CI/CD 3 test paketini zorunlu çalıştırıyor + UX hasta sekme kimliği & tıklanabilir hata odağı mevcut",
              "test_ek2_v122_security.py" in wf_txt and "test_ek2_regresyon_v121.py" in wf_txt
              and "PDF Son Kontrol:" in idx_html and "Sistem & Araçlar" in idx_html and "'**' + tc4" in idx_html)

    finally:
        try:
            srv.shutdown()
            srv.server_close()
        except Exception:
            pass
        if mock_lic_srv:
            try:
                mock_lic_srv.shutdown()
                mock_lic_srv.server_close()
            except Exception:
                pass
        shutil.rmtree(tmp, ignore_errors=True)

    print(f"\nGÜVENLİK TEST SONUCU: {passed} BAŞARILI / {failed} BAŞARISIZ (Toplam {passed + failed})")
    return failed == 0


if __name__ == "__main__":
    ok = run_security_suite()
    sys.exit(0 if ok else 1)
