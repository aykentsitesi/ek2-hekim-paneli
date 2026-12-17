#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
EK-2 Hekim Paneli v1.2.1 — Kapsamlı Uçtan Uca Otomatik Test Paketi
Tüm 9 v1.2.1 geliştirmesini (API oto-keşif, lisans/cihaz kilidi, Inno Setup,
Akıllı Alan Hafızası, SQLite şema v6 özet/indeks hızlandırması, 22 sütun Excel,
bilgi balonları/kısayollar, 7 günlük otomatik yedekleme + mükerrer kontrol +
vital kıyas, Evrensel Bulut<->Yerel göç köprüsü) gerçek geçici SQLite ve HTTP
sunucusu üzerinde doğrular.
"""

import datetime
import hashlib
import hmac
import http.server
import io
import json
import os
import shutil
import sqlite3
import tempfile
import threading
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

import sys
sys.path.insert(0, str(ROOT))
import app


def assert_eq(got, exp, msg=""):
    if got != exp:
        raise AssertionError(f"{msg} | beklenen={exp!r}, gelen={got!r}")


def http_json(base, method, path, body=None, headers=None):
    hdrs = {"Host": base.replace("http://", "")}
    if headers:
        hdrs.update(headers)
    data = None
    if body is not None:
        if isinstance(body, (bytes, bytearray)):
            data = bytes(body)
        else:
            data = json.dumps(body, ensure_ascii=False).encode("utf-8")
            hdrs.setdefault("Content-Type", "application/json")
    req = urllib.request.Request(base + path, data=data, headers=hdrs, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="ignore")
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {"raw": raw}


def run_all_tests():
    tmp_dir = Path(tempfile.mkdtemp(prefix="ek2_v121_test_"))
    orig_vals = {
        "BASE_DIR": app.BASE_DIR,
        "DB_PATH": app.DB_PATH,
        "DEMO_DB_PATH": app.DEMO_DB_PATH,
        "ARCHIVE_DIR": app.ARCHIVE_DIR,
        "DEMO_ARCHIVE_DIR": app.DEMO_ARCHIVE_DIR,
        "TEMPLATE_DIR": app.TEMPLATE_DIR,
        "STAMP_DIR": app.STAMP_DIR,
        "AUTO_BACKUP_DIR": app.AUTO_BACKUP_DIR,
        "STATIC_DIR": app.STATIC_DIR,
        "INDEX_PATH": app.INDEX_PATH,
        "LOG_PATH": app.LOG_PATH,
        "LICENSE_CHECK_ENABLED": app.LICENSE_CHECK_ENABLED,
        "LICENSE_API_URL": app.LICENSE_API_URL,
        "LICENSE_HMAC_SECRET": app.LICENSE_HMAC_SECRET,
        "LICENSE_OFFLINE_GRACE_DAYS": app.LICENSE_OFFLINE_GRACE_DAYS,
    }
    srv = None
    mock_lic_srv = None
    try:
        # İzole geçici çalışma ortamı kur
        app.BASE_DIR = tmp_dir
        app.DB_PATH = tmp_dir / "ek2_veritabani.db"
        app.DEMO_DB_PATH = tmp_dir / "ek2_demo.db"
        app.ARCHIVE_DIR = tmp_dir / "01_PDF_ARSIVI"
        app.DEMO_ARCHIVE_DIR = tmp_dir / "01_PDF_ARSIVI_DEMO"
        app.TEMPLATE_DIR = tmp_dir / "02_PDF_SABLONLARI"
        app.STAMP_DIR = tmp_dir / "03_KASE_IMZA"
        app.AUTO_BACKUP_DIR = tmp_dir / "00_OTO_YEDEK"
        app.STATIC_DIR = tmp_dir / "static"
        app.INDEX_PATH = ROOT / "Index.html"
        app.LOG_PATH = tmp_dir / "ek2_error.log"
        app.LICENSE_CHECK_ENABLED = False
        app.DEMO_MODE = False

        # [T1] Şema v6 göçü, özet sütunlar ve indeksler
        app.init_db()
        conn = app.get_conn()
        try:
            u_ver = conn.execute("PRAGMA user_version").fetchone()[0]
            assert_eq(u_ver, 6, "DB_SCHEMA_VERSION 6 olmalı")
            mcols = {r[1] for r in conn.execute("PRAGMA table_info(medical_records)").fetchall()}
            for c in ("blood_group", "vaccine_tetanus", "bp_sys", "bp_dia", "weight", "bmi"):
                assert c in mcols, f"Eksik medical_records özet sütunu: {c}"
            idxs = {r[1] for r in conn.execute("PRAGMA index_list(medical_records)").fetchall()}
            assert "idx_med_tc_saved" in idxs, "idx_med_tc_saved indeksi eksik"
        finally:
            conn.close()
        print("[PASS] T1: SQLite Şema v6 özet sütunları ve performans indeksleri")

        # [T2] 22 sütun bulkUpsertEmployees + toplu IN getEmployeesByTcsForBulk + özet sütun hızı
        c_res = app.api_addCompany({"name": "Test Metal A.Ş.", "sgk": "111222333"})
        cid = c_res["companyId"]
        up = app.api_bulkUpsertEmployees(cid, [
            {"tc": "10000000146", "name": "Ahmet Yılmaz", "occupation": "Kaynakçı", "department": "Üretim",
             "status": "active", "customNextDate": "2027-02-01", "riskNote": "HT takip"},
            {"tc": "10000000238", "name": "Ayşe Pasif", "occupation": "Depo", "status": "passive",
             "leftDate": "2026-05-01", "leftNote": "Ayrıldı"},
        ])
        assert_eq(up["added"], 2, "2 çalışan eklenmeli")
        # Güncelleme testi (pasif + risk notu korunmalı)
        up2 = app.api_bulkUpsertEmployees(cid, [
            {"tc": "10000000146", "name": "Ahmet Yılmaz", "riskNote": "HT + Gözlük", "customNextDate": "2027-01-15"},
        ])
        assert_eq(up2["updated"], 1, "1 çalışan güncellenmeli")

        med_r = app.api_saveEK2MedicalRecord({
            "company": {"id": cid, "name": "Test Metal A.Ş."},
            "employee": {"tc": "10000000146", "name": "Ahmet Yılmaz"},
            "personalAndWorkHistory": {"bloodGroup": "A Rh+", "vaccineTetanus": "2014"},
            "examination": {"examDate": "2026-12-16", "examType": "Periyodik", "bpSys": "135", "bpDia": "85", "weight": "82", "bmi": "26.1"},
            "reportMetadata": {"examDate": "2026-12-16", "examType": "Periyodik"},
        })
        assert med_r["success"] is True

        bmap = app.api_getEmployeesByTcsForBulk(cid, ["10000000146", "10000000238"])["map"]
        assert_eq(bmap["10000000146"]["bloodGroup"], "A Rh+", "Özet sütundan kan grubu gelmeli")
        assert_eq(bmap["10000000146"]["tetanusText"], "2014", "Özet sütundan tetanoz gelmeli")
        assert_eq(bmap["10000000146"]["riskNote"], "HT + Gözlük", "22 sütun riskNote korunmalı")
        dash = app.api_getDashboardSummary(cid)
        assert dash["kpi"]["tetanusWarnCount"] >= 1, "Özet sütundan 10+ yıl tetanoz uyarısı çıkmalı"
        print("[PASS] T2: 22 sütun Excel upsert, toplu IN sorgusu ve indeksli Özet Pano")

        # [T3] Aynı gün mükerrer kayıt kontrolü (EK-2 ve Poliklinik)
        today_s = app.today_iso()
        assert_eq(app.api_checkSameDayDuplicate(cid, "10000000146", today_s, "polk")["duplicate"], False)
        app.api_savePoliklinikEntry({
            "companyId": cid, "companyName": "Test Metal A.Ş.", "date": today_s, "time": "10:15",
            "tc": "10000000146", "name": "Ahmet Yılmaz", "type": "Poliklinik", "diagnosis": "J06.9 ÜSYE"
        })
        dup_p = app.api_checkSameDayDuplicate(cid, "10000000146", today_s, "polk")
        assert_eq(dup_p["duplicate"], True, "Aynı gün poliklinik mükerreri yakalanmalı")
        print("[PASS] T3: Aynı gün mükerrer poliklinik/muayene koruması")

        # [T4] Otomatik günlük yedekleme + 7 günlük rotasyon
        app.AUTO_BACKUP_DIR.mkdir(parents=True, exist_ok=True)
        for day_i in range(1, 10):
            old_d = (datetime.date.today() - datetime.timedelta(days=day_i)).strftime("%Y-%m-%d")
            (app.AUTO_BACKUP_DIR / f"ek2_oto_{old_d}.db").write_bytes(b"SQLite dummy" * 500)
        bkp_res = app.run_daily_auto_backup(force=True)
        assert bkp_res["created"] is True
        kept = list(app.AUTO_BACKUP_DIR.glob("ek2_oto_*.db"))
        assert_eq(len(kept), 7, "Yalnızca son 7 günlük otomatik yedek tutulmalı")
        bkp_st = app.api_getAutoBackupStatus()
        assert_eq(bkp_st["count"], 7)
        print("[PASS] T4: Otomatik günlük SQLite yedekleme ve 7 günlük rotasyon")

        # [T5] HTTP Sunucu: Şablon durumu + Lisans kapalı (serbest) + Lisans açık + Online Aktivasyon + Cihaz Uyuşmazlığı
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), app.EK2Handler)
        port = srv.server_address[1]
        app.ACTIVE_PORT = port
        t_srv = threading.Thread(target=srv.serve_forever, daemon=True)
        t_srv.start()
        base = f"http://127.0.0.1:{port}"
        csrf = {"X-EK2-Token": app.SESSION_CSRF_TOKEN}

        st_code, lic_free = http_json(base, "GET", "/license/status")
        assert_eq(st_code, 200)
        assert_eq(lic_free["enabled"], False, "Varsayılan olarak lisans kilidi kapalı olmalı")
        assert_eq(lic_free["licensed"], True)

        # Mock Lisans Sunucusu başlat (HMAC doğrulamalı)
        secret = "test_hmac_secret_v121"
        class MockLicHandler(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a): pass
            def do_POST(self):
                ln = int(self.headers.get("Content-Length", "0"))
                req_d = json.loads(self.rfile.read(ln).decode("utf-8"))
                k = req_d.get("key", "")
                mid = req_d.get("machineId", "")
                if k == "EK2-TEST-9999":
                    exp = "2028-12-31"
                    sig = hmac.new(secret.encode("utf-8"), f"{k}|{mid}|{exp}|VALID".encode("utf-8"), hashlib.sha256).hexdigest()
                    resp = {"ok": True, "valid": True, "holder": "Dr. Test", "expiresAt": exp, "serverSig": sig}
                else:
                    resp = {"ok": True, "valid": False, "error": "Geçersiz lisans anahtarı."}
                b = json.dumps(resp).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(b)))
                self.end_headers()
                self.wfile.write(b)

        mock_lic_srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), MockLicHandler)
        mport = mock_lic_srv.server_address[1]
        threading.Thread(target=mock_lic_srv.serve_forever, daemon=True).start()

        app.LICENSE_CHECK_ENABLED = True
        app.LICENSE_API_URL = f"http://127.0.0.1:{mport}/exec"
        app.LICENSE_HMAC_SECRET = secret

        # Lisans yokken /api 402 dönmeli
        c402, d402 = http_json(base, "POST", "/api", {"fn": "getCompanies", "args": []}, headers=csrf)
        assert_eq(c402, 402, "Aktif lisans yokken /api 402 dönmeli")
        assert_eq(d402.get("licenseRequired"), True)

        # Yanlış anahtar reddedilmeli
        c_bad, _ = http_json(base, "POST", "/license/activate", {"key": "EK2-BAD-0000"}, headers=csrf)
        assert_eq(c_bad, 400, "Geçersiz anahtar reddedilmeli")

        # Doğru anahtar ile aktivasyon
        c_ok, d_ok = http_json(base, "POST", "/license/activate", {"key": "EK2-TEST-9999"}, headers=csrf)
        assert_eq(c_ok, 200, f"Aktivasyon başarısız: {d_ok}")
        assert_eq(d_ok["licensed"], True)
        assert_eq(d_ok["holder"], "Dr. Test")

        # Aktivasyon sonrası /api çalışmalı
        c_api, d_api = http_json(base, "POST", "/api", {"fn": "getInitialData", "args": []}, headers=csrf)
        assert_eq(c_api, 200)
        assert_eq(d_api["result"]["aiModel"], "gemini-3.5-flash-lite")

        # Cihaz uyuşmazlığı (başka PC'ye kopyalanmış DB simülasyonu) engellenmeli
        conn = app._get_real_conn()
        try:
            tk = json.loads(app.kv_get(conn, "license_ticket_json"))
            tk["machineId"] = "m_baska_bilgisayar_12345"
            app.kv_set(conn, "license_ticket_json", json.dumps(tk))
            conn.commit()
        finally:
            conn.close()
        c_copy, _ = http_json(base, "POST", "/api", {"fn": "getCompanies", "args": []}, headers=csrf)
        assert_eq(c_copy, 402, "Başka cihaza kopyalanan bilet reddedilmeli")

        app.LICENSE_CHECK_ENABLED = False
        print("[PASS] T5: Merkezi lisans kilidi (serbest mod, 402 kilit, HMAC aktivasyon, cihaz kopya engeli)")

        # [T6] Evrensel Bulut <-> Yerel Göç Köprüsü (Tekli .json + Tüm Sistem Export/Import)
        sys_bytes, sys_fname, sys_ctype = app.build_full_system_export(fmt="json")
        sys_obj = json.loads(sys_bytes.decode("utf-8"))
        assert_eq(sys_obj["format"], "EK2_FULL_SYSTEM_MIGRATION")
        assert_eq(sys_obj["companiesCount"], 1)
        assert_eq(len(sys_obj["companyBundles"][0]["poliklinik_ledger"]), 1)

        # Bulut'tan gelen tekli JSON devir paketini Yerel /import-company ucuna aktar (çift biçim testi)
        cloud_bundle = {
            "format": "EK2_COMPANY_HANDOVER",
            "company": {"id": "cloud-co-9", "name": "Bulut Lojistik Ltd.", "sgk": "999888777"},
            "hazardClass": "cok",
            "employees": [{"id": "ce-1", "tc": "10000000310", "name": "Bulut Çalışanı", "occupation": "Şoför", "status": "active"}],
            "medical_records": [],
            "reports": [],
            "poliklinik_ledger": [{"id": "cpk-1", "protocol_no": "2026/001", "entry_date": today_s, "tc": "10000000310", "name": "Bulut Çalışanı", "entry_type": "Poliklinik", "diagnosis": "I10 HT"}]
        }
        c_imp, d_imp = http_json(
            base, "POST", "/import-company",
            json.dumps(cloud_bundle, ensure_ascii=False).encode("utf-8"),
            headers={**csrf, "Content-Type": "application/json"},
        )
        assert_eq(c_imp, 200, f"Bulut JSON import başarısız: {d_imp}")
        assert_eq(d_imp["sourceFormat"], "json")
        assert_eq(d_imp["employeesAdded"], 1)
        assert_eq(d_imp["poliklinikRows"], 1)

        # Temiz bir ikinci DB'ye Tüm Sistem Göçünü (2 şirket birden) aktar
        sys_bytes2, _, _ = app.build_full_system_export(fmt="json")
        app.DB_PATH = tmp_dir / "ek2_target_clean.db"
        app.init_db()
        c_mig, d_mig = http_json(
            base, "POST", "/import-system", sys_bytes2,
            headers={**csrf, "Content-Type": "application/json"},
        )
        assert_eq(c_mig, 200, f"Sistem göçü başarısız: {d_mig}")
        assert_eq(d_mig["companiesImported"], 2)
        assert_eq(d_mig["employeesAdded"], 3)
        assert_eq(d_mig["poliklinikRows"], 2)
        print("[PASS] T6: Evrensel Bulut <-> Yerel Göç Köprüsü (.json çift biçim + tam sistem göçü)")

        # [T7] Arayüz, Bulut .gs, Lisans .gs ve Inno Setup çıktı bütünlüğü
        idx_local = (ROOT / "Index.html").read_text(encoding="utf-8")
        idx_cloud = _find_pkg_file("Index_Bulut_v1.2.2.html", "bulut_ek2_core").read_text(encoding="utf-8")
        for tag_name, html_s in (("Index.html", idx_local), ("Index_Bulut_v1.2.2.html", idx_cloud)):
            assert "gemini-3.5-flash-lite" in html_s, f"{tag_name}: yeni Gemini modeli eksik"
            assert "gemini-2.5-flash-lite" not in html_s, f"{tag_name}: eski Gemini 2.5 modeli kalmış"
            assert "discoverLatestGeminiModel_" in html_s, f"{tag_name}: otomatik model keşfi eksik"
            assert "initSmartFieldMemory" in html_s, f"{tag_name}: Akıllı Alan Hafızası eksik"
            assert "renderPrevVitalStrip" in html_s, f"{tag_name}: Canlı vital kıyas şeridi eksik"
            assert "isValidTurkishTc" in html_s, f"{tag_name}: Gerçek T.C. doğrulaması eksik"
            assert "downloadSkippedExcelRows" in html_s, f"{tag_name}: Atlanan satır Excel indirme eksik"
            assert "exportFullSystemMigration" in html_s, f"{tag_name}: Evrensel sistem göçü UI eksik"
            assert "dashJumpToEmployeeMode" in html_s, f"{tag_name}: Özet Pano 1-tık butonları eksik"
            assert "info-tip" in html_s, f"{tag_name}: Saf CSS bilgi balonları eksik"

        iss_p = ROOT / "EK2_Kurulum.iss"
        if iss_p.exists():
            assert "EK2_Hekim_Paneli" in iss_p.read_text(encoding="utf-8")
        lic_p = _find_pkg_file("Lisans_Sunucusu.gs", "lisans_sunucusu")
        kod_p = _find_pkg_file("Kod_v1.2.2_Birlesik.gs", "bulut_ek2_core")
        if lic_p.exists():
            assert "setupLicenseSheet" in lic_p.read_text(encoding="utf-8")
        if kod_p.exists():
            kod_gs = kod_p.read_text(encoding="utf-8")
            for fn in ("DEFAULT_AI_MODEL", "checkSameDayDuplicate", "exportAllSystemBundle", "importAllSystemBundle"):
                assert fn in kod_gs, f"Kod_v1.2.2_Birlesik.gs içinde {fn} eksik"
        print("[PASS] T7: Yerel, Bulut, Lisans Sunucusu, Inno Setup ve v1.2.1 dosya bütünlüğü")

        print("\n=== TÜM v1.2.1 TESTLERİ BAŞARIYLA GEÇTİ (7/7) ===")
    finally:
        if srv:
            try: srv.shutdown(); srv.server_close()
            except Exception: pass
        if mock_lic_srv:
            try: mock_lic_srv.shutdown(); mock_lic_srv.server_close()
            except Exception: pass
        for k, v in orig_vals.items():
            setattr(app, k, v)
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    run_all_tests()
