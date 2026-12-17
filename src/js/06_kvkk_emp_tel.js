/* ===== v29 FINAL: MERKEZİ KVKK GÜVENLİK KALKANI & OTOMATİK MASKELEME ===== */
const AI_ENABLED_KEY = 'ek2_ai_enabled_v1';

function isAiEnabled() {
  try { return localStorage.getItem(AI_ENABLED_KEY) === '1'; } catch (e) { return false; }
}

function applyAiEnabledUi() {
  const on = isAiEnabled();
  document.body.classList.toggle('ai-enabled', on);
  if ($('aiEnabledToggle')) $('aiEnabledToggle').checked = on;
  if ($('aiKeyWrap')) $('aiKeyWrap').style.display = on ? 'block' : 'none';
}

function toggleAiFeature(checked) {
  try { localStorage.setItem(AI_ENABLED_KEY, checked ? '1' : '0'); } catch (e) {}
  applyAiEnabledUi();
  showToast(
    checked
      ? '✨ Yapay Zekâ metin asistanı etkinleştirildi (otomatik KVKK maskeleme aktif).'
      : '🔒 Yapay Zekâ asistanı kapatıldı. Tüm veriler yalnızca bu bilgisayarda yerel olarak kalır.',
    'info'
  );
}

function trFoldForMask_(s) {
  return String(s || '')
    .replace(/İ/g, 'i').replace(/I/g, 'ı')
    .toLowerCase();
}

function escapeRegExp_(s) {
  return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function maskSensitiveForAi(rawText) {
  let out = String(rawText || '');
  if (!out) return out;

  // 1. 11 haneli T.C. kimlik numaraları
  out = out.replace(/(?<!\d)[1-9]\d{10}(?!\d)/g, '[TC]');

  // 2. Mobil ve sabit Türkiye telefon numaraları (+90 / 05xx / 02xx-04xx)
  out = out.replace(/(?:\+?90|0)?\s*[2345]\d{2}[\s.\-)]?\s*\d{3}[\s.\-]?\d{2}[\s.\-]?\d{2}(?!\d)/g, '[TEL]');

  // 3. E-posta adresleri
  out = out.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EPOSTA]');

  // 4. Türkiye IBAN numaraları
  out = out.replace(/\bTR\s*\d{2}(?:[\s-]?\d{4}){5}[\s-]?\d{2}\b/gi, '[IBAN]');

  // 5. Açık formlardaki hasta, tanık, baba adı ve ev adresi (Türkçe kelime sınırı korumalı)
  const nameIds = ['eName', 'e3Name', 'rName', 'flName', 'flFather', 'kName', 'sName', 'pName', 'kWit1', 'kWit2'];
  const tokens = new Set();
  nameIds.forEach(id => {
    const v = val(id);
    if (!v) return;
    if (v.length >= 3) tokens.add(v);
    v.split(/\s+/).forEach(part => {
      const clean = part.replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ]/g, '');
      if (clean.length >= 3) tokens.add(clean);
    });
  });

  const addrVal = val('eAddress');
  if (addrVal && addrVal.length >= 8) tokens.add(addrVal);

  const sortedTokens = Array.from(tokens).sort((a, b) => b.length - a.length);
  const trBoundL = '(?<![a-zA-ZçğıöşüÇĞİÖŞÜ])';
  const trBoundR = '(?![a-zA-ZçğıöşüÇĞİÖŞÜ])';

  sortedTokens.forEach(tok => {
    const pattern = Array.from(tok).map(ch => {
      const lo = trFoldForMask_(ch);
      if (lo === 'i') return '[iİIı]';
      if (lo === 'ı') return '[ıIiİ]';
      if (lo === 'ğ') return '[ğĞ]';
      if (lo === 'ü') return '[üÜ]';
      if (lo === 'ş') return '[şŞ]';
      if (lo === 'ö') return '[öÖ]';
      if (lo === 'ç') return '[çÇ]';
      return escapeRegExp_(ch);
    }).join('');
    try {
      out = out.replace(new RegExp(trBoundL + pattern + trBoundR, 'gi'), '[HASTA]');
    } catch (e) {
      try {
        out = out.replace(new RegExp('(^|[^a-zA-ZçğıöşüÇĞİÖŞÜ])(' + pattern + ')(?=$|[^a-zA-ZçğıöşüÇĞİÖŞÜ])', 'gi'), '$1[HASTA]');
      } catch (e2) {}
    }
  });

  return out;
}

// Merkezi fetch KVKK güvenlik duvarı (v1.2.2 fail-closed): String, URL ve Request nesnelerinde tam hostname kontrolü + tüm metin alanlarını (system_instruction dahil) maskeler
function _resolveFetchUrlString_(resource) {
  if (typeof resource === 'string') return resource;
  if (resource && typeof resource === 'object') {
    if (typeof resource.href === 'string') return resource.href;
    if (typeof resource.url === 'string') return resource.url;
  }
  return String(resource || '');
}

function _maskGeminiPayloadDeep_(node) {
  if (node == null) return node;
  if (typeof node === 'string') return maskSensitiveForAi(node);
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) node[i] = _maskGeminiPayloadDeep_(node[i]);
    return node;
  }
  if (typeof node === 'object') {
    if ('inline_data' in node || 'inlineData' in node || 'file_data' in node || 'fileData' in node) {
      throw new Error('KVKK Güvenlik Politikası: Kimlik bilgisi içerebilecek PDF veya görsel dosyaları harici AI sunucularına gönderilemez.');
    }
    Object.keys(node).forEach(k => {
      if (k === 'responseMimeType') return;
      node[k] = _maskGeminiPayloadDeep_(node[k]);
    });
  }
  return node;
}

(function installKvkkFetchGuard() {
  if (window._kvkkFetchGuardInstalled || typeof window.fetch !== 'function') return;
  window._kvkkFetchGuardInstalled = true;
  const origFetch = window.fetch.bind(window);

  window.fetch = function(resource, init) {
    const rawUrl = _resolveFetchUrlString_(resource);
    let parsedUrl = null;
    try { parsedUrl = new URL(rawUrl, window.location.href); } catch (e) {}
    const host = parsedUrl ? String(parsedUrl.hostname || '').toLowerCase() : '';
    const isGeminiHost = (host === 'generativelanguage.googleapis.com' || host.endsWith('.generativelanguage.googleapis.com'));

    if (isGeminiHost) {
      if (!isAiEnabled()) {
        return Promise.reject(new Error('Yapay Zekâ Asistanı kapalı. Ayarlar > Hekim Bilgileri bölümünden etkinleştirebilirsiniz.'));
      }
      const method = String((init && init.method) || (resource && resource.method) || 'GET').toUpperCase();
      // Model keşfi GET /v1beta/models isteğine izin ver; içerik gönderen tüm istekleri sıkı doğrula
      if (method !== 'GET') {
        if (!init || typeof init.body !== 'string') {
          return Promise.reject(new Error('KVKK Güvenlik Politikası: Doğrulanamayan yapay zekâ isteği (Request/non-string body) engellendi.'));
        }
        try {
          const payload = JSON.parse(init.body);
          _maskGeminiPayloadDeep_(payload);
          init = Object.assign({}, init, { body: JSON.stringify(payload) });
          resource = parsedUrl.href;
        } catch (e) {
          return Promise.reject(new Error(e && e.message && e.message.indexOf('KVKK') === 0
            ? e.message
            : 'KVKK Güvenlik Politikası: Yapay zekâ veri paketi doğrulanamadığı için gönderim engellendi.'));
        }
      }
    }
    return origFetch(resource, init);
  };
})();

window.addEventListener('DOMContentLoaded', applyAiEnabledUi);


/* ===== v1.0.1: PERSONEL & TOPLU EXCEL AKTARIM MERKEZİ ===== */
let empImportRows = [];

function empFillCompanies() {
  if (!$('empCompany').value && $('company').value) $('empCompany').value = $('company').value;
  syncCompanySearchUi();
}

async function onEmpExcelFile(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const cid = val('empCompany');
  if (!cid) {
    message('empImportMsg', 'Önce üst şeritten Hedef İşyeri seçiniz (yoksa + butonuyla ekleyebilirsiniz).', 'error');
    input.value = '';
    return;
  }
  try {
    await openExcelMapper(file, 'emp');
  } catch (err) {
    message('empImportMsg', 'Excel hatası: ' + err.message, 'error');
  } finally {
    input.value = '';
  }
}

function renderEmpImportPreview() {
  const act = $('empImportActions');
  const stats = $('empImportStats');
  const tbl = $('empImportTable');
  if (!empImportRows.length) {
    if (act) act.style.display = 'none';
    if (stats) stats.textContent = 'Henüz dosya seçilmedi';
    if (tbl) tbl.innerHTML = '<div style="padding:24px;text-align:center" class="note">Yukarıdaki <b>2. Adım</b>\'dan bir Excel dosyası seçtiğinizde personel listesi burada önizlenecektir.</div>';
    return;
  }
  const newC = empImportRows.filter(x => !x.isExisting).length;
  const oldC = empImportRows.length - newC;
  if (stats) {
    stats.textContent = empImportRows.length + ' kişi (' + newC + ' yeni, ' + oldC + ' kayıtlı)';
    stats.className = 'sec-sum ok';
  }
  if (act) act.style.display = 'flex';

  let h = '<table class="e3-table"><thead><tr><th>#</th><th>Durum</th><th>T.C. Kimlik No</th><th>Adı Soyadı</th><th>Meslek / Görev</th><th>Bölüm</th><th>Doğum Tarihi</th><th>Cinsiyet</th><th>Telefon</th></tr></thead><tbody>';
  empImportRows.slice(0, 100).forEach((r, idx) => {
    const badge = r.isExisting ? '<span class="badge-old">Kayıtlı (Güncellenir)</span>' : '<span class="badge-new">Yeni Kayıt</span>';
    h += '<tr><td>' + (idx + 1) + '</td><td>' + badge + '</td><td>' + escHtml(r.tc) + '</td><td><b>' + escHtml(r.name) + '</b></td>' +
      '<td>' + escHtml(r.occupation || '—') + '</td><td>' + escHtml(r.department || '—') + '</td>' +
      '<td>' + escHtml(formatDateTr(r.birthDate) || '—') + '</td><td>' + escHtml(r.gender || '—') + '</td><td>' + escHtml(r.phone || '—') + '</td></tr>';
  });
  if (empImportRows.length > 100) {
    h += '<tr><td colspan="9" class="note" style="text-align:center">... ve ' + (empImportRows.length - 100) + ' kişi daha (tümü kaydedilecektir)</td></tr>';
  }
  tbl.innerHTML = h + '</tbody></table>';
}

function clearEmpImportPreview() {
  empImportRows = [];
  renderEmpImportPreview();
  message('empImportMsg', '', '');
}

async function confirmEmpBulkImport() {
  const cid = val('empCompany');
  if (!cid) return message('empImportMsg', 'Önce hedef işyerini seçiniz.', 'error');
  if (!empImportRows.length) return message('empImportMsg', 'Aktarılacak personel listesi boş.', 'error');

  const btn = $('btnConfirmEmpImport');
  if (btn) btn.disabled = true;
  message('empImportMsg', empImportRows.length + ' personel veritabanına kaydediliyor...', 'info');

  try {
    const r = await saveEmployeeListToDb(cid, empImportRows);
    empImportRows.forEach(x => x.isExisting = true);
    renderEmpImportPreview();

    // Anlık arama rehberini (employeeDirectory) tazele
    try {
      const init = await callGas('getInitialData');
      if (init && Array.isArray(init.directory)) {
        employeeDirectory = init.directory;
        saveBootCache({ companies, doctor: getDoctorInfo(), hazards: companyHazards, directory: employeeDirectory });
      }
    } catch (e) {}

    const msg = '✓ Aktarım tamamlandı: ' + (r.added || 0) + ' yeni çalışan eklendi, ' + (r.updated || 0) + ' kayıtlı çalışan güncellendi.';
    message('empImportMsg', msg, 'success');
    showToast(msg, 'success');
  } catch (err) {
    message('empImportMsg', 'Kayıt hatası: ' + err.message, 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

function transferEmpImportToEk3() {
  const cid = val('empCompany');
  const rows = empImportRows.slice();
  if (!rows.length) return;
  setMode('ek3'); e3Tab('bulk');
  if (cid) { $('e3Company').value = cid; syncCompanySearchUi(); }
  loadRowsIntoE3Table(rows, new Set(rows.filter(r => r.isExisting).map(r => r.tc)));
}

function transferEmpImportToFl() {
  const cid = val('empCompany');
  const rows = empImportRows.slice();
  if (!rows.length) return;
  setMode('fl'); flTab('bulk');
  if (cid) { $('flCompany').value = cid; syncCompanySearchUi(); }
  loadRowsIntoFlTable(rows);
}

/* ===== PWA / MOBİL ANA EKRANA EKLE YÖNLENDİRMESİ ===== */
let deferredPwaPrompt = null;

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPwaPrompt = e;
  if ($('btnPwaDirectInstall')) $('btnPwaDirectInstall').style.display = 'inline-flex';
  if ($('pwaModalDirectWrap')) $('pwaModalDirectWrap').style.display = 'block';
  if ($('mobInstallBar')) $('mobInstallBar').classList.add('show');
});

async function triggerPwaInstall() {
  if (!deferredPwaPrompt) {
    openModal('pwaGuideModal');
    return;
  }
  deferredPwaPrompt.prompt();
  try { await deferredPwaPrompt.userChoice; } catch (e) {}
  deferredPwaPrompt = null;
  if ($('btnPwaDirectInstall')) $('btnPwaDirectInstall').style.display = 'none';
  if ($('pwaModalDirectWrap')) $('pwaModalDirectWrap').style.display = 'none';
}

function dismissMobInstallBar() {
  if ($('mobInstallBar')) $('mobInstallBar').classList.remove('show');
  try { localStorage.setItem('ek2_mob_bar_dismissed_v1', '1'); } catch (e) {}
}

function initMobileInstallBanner() {
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isStandalone) return;
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || window.innerWidth <= 900;
  let dismissed = false;
  try { dismissed = localStorage.getItem('ek2_mob_bar_dismissed_v1') === '1'; } catch (e) {}
  if (isMobile && !dismissed && $('mobInstallBar')) {
    $('mobInstallBar').classList.add('show');
  }
}

window.addEventListener('DOMContentLoaded', initMobileInstallBanner);


/* ===== v1.0.3: MERKEZİ KURULUM / GÜNCELLEME SAYACI & GERİ BİLDİRİM MODÜLÜ ===== */
const PANEL_APP_VERSION = '1.1.0';
const TELEMETRY_CLIENT_KEY = 'ek2_pub_v104_8f3a9c2d1e';
// Merkezi Takip & Geri Bildirim Web Uygulaması URL'si (Telemetry_Merkezi_Code.gs dağıtım linki):
const TELEMETRY_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbyjZUGNrKSaXo_yQ-Rea15XoPNB93Vj0lqtZ14FhD3hqHhjE_hqsmzmeT1AGPFbMUtQAw/exec';

function isLocalRuntime() {
  return !(window.google && google.script && google.script.run);
}

function getAnonInstanceId() {
  try {
    let id = localStorage.getItem('ek2_anon_instance_id');
    if (!id) {
      id = 'inst_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      localStorage.setItem('ek2_anon_instance_id', id);
    }
    return id;
  } catch (e) {
    return 'inst_session';
  }
}

function isTelemetryConfigured() {
  return TELEMETRY_WEBHOOK_URL && TELEMETRY_WEBHOOK_URL.indexOf('BURAYA_') === -1 && /^https?:\/\//i.test(TELEMETRY_WEBHOOK_URL);
}

async function sendTelemetryPayload(payload) {
  const fullPayload = Object.assign({
    platform: isLocalRuntime() ? 'Yerel' : 'Bulut',
    version: PANEL_APP_VERSION,
    instanceId: getAnonInstanceId(),
    clientKey: TELEMETRY_CLIENT_KEY
  }, payload || {});

  // Yerel sürümde Python arka ucu üzerinden gönder (CORS engeli olmadan yanıt alınır)
  if (isLocalRuntime()) {
    try {
      const res = await callGas('sendFeedback', fullPayload);
      return res;
    } catch (e) {
      if (!isTelemetryConfigured()) throw e;
    }
  }

  if (!isTelemetryConfigured()) {
    throw new Error('Merkezi geri bildirim bağlantısı (TELEMETRY_WEBHOOK_URL) henüz tanımlanmamış.');
  }

  await fetch(TELEMETRY_WEBHOOK_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(fullPayload)
  });
  return { ok: true };
}

function pingLifecycleTelemetry() {
  // Yerel sürümde yaşam döngüsü sayacını Python app.py doğrudan yönetir; Bulut sürümünde tarayıcı gönderir
  if (isLocalRuntime() || !isTelemetryConfigured()) return;
  try {
    const instKey = 'ek2_tel_installed_v1';
    const verKey = 'ek2_tel_last_ver';
    const hasInstalled = localStorage.getItem(instKey) === '1';
    const lastVer = localStorage.getItem(verKey) || '';

    if (!hasInstalled) {
      sendTelemetryPayload({ event: 'Ilk_Kurulum' }).then(() => {
        try {
          localStorage.setItem(instKey, '1');
          localStorage.setItem(verKey, PANEL_APP_VERSION);
        } catch (e) {}
      }).catch(() => {});
    } else if (lastVer && lastVer !== PANEL_APP_VERSION) {
      sendTelemetryPayload({ event: 'Guncelleme', version: lastVer + ' -> ' + PANEL_APP_VERSION }).then(() => {
        try { localStorage.setItem(verKey, PANEL_APP_VERSION); } catch (e) {}
      }).catch(() => {});
    } else if (!lastVer) {
      localStorage.setItem(verKey, PANEL_APP_VERSION);
    }
  } catch (e) {}
}

function openFeedbackModal() {
  if ($('fbEnvBadge')) {
    $('fbEnvBadge').textContent = (isLocalRuntime() ? 'Yerel (PC)' : 'Bulut & Mobil') + ' · v' + PANEL_APP_VERSION;
  }
  message('fbStatusMsg', '', '');
  openModal('feedbackModal');
}

async function submitPanelFeedback() {
  const category = val('fbCategory') || 'Genel Görüş';
  const subject = val('fbSubject');
  const msg = val('fbMessage');
  const contact = val('fbContact');

  if (!subject && !msg) {
    return message('fbStatusMsg', 'Lütfen en azından konu veya açıklama alanını doldurunuz.', 'error');
  }

  const btn = $('btnSendFeedback');
  if (btn) { btn.disabled = true; btn.textContent = 'Gönderiliyor...'; }
  message('fbStatusMsg', 'Geri bildiriminiz iletiliyor...', 'info');

  try {
    await sendTelemetryPayload({
      event: 'Geri_Bildirim',
      category: category,
      subject: subject,
      message: msg,
      contact: contact
    });
    $('fbSubject').value = '';
    $('fbMessage').value = '';
    message('fbStatusMsg', '✓ Geri bildiriminiz başarıyla iletildi. Teşekkür ederiz!', 'success');
    showToast('Geri bildiriminiz iletildi, teşekkürler!', 'success');
    setTimeout(closeAllOverlays, 1300);
  } catch (err) {
    message('fbStatusMsg', 'Gönderilemedi: ' + err.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '📨 Gönder'; }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  setTimeout(pingLifecycleTelemetry, 2000);
});

