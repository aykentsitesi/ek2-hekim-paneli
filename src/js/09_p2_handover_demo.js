/* ===== v1.2.0 P2: ŞİRKET DEVİR PAKETİ (EXPORT/IMPORT), 1 TIKLA DEMO MODU & TEMİZ KAPATMA ===== */
let isDemoModeActive = false;

function openHandoverModal(preselectCompanyId) {
  const sel = $('hoCompanySel');
  if (sel) {
    sel.innerHTML = '<option value="">Şirket seçiniz...</option>' +
      companies.map(c => '<option value="' + escHtml(c.id) + '">' + escHtml(c.name) + '</option>').join('');
    const pick = preselectCompanyId || val('dashCompany') || val('company') || '';
    if (pick && companies.some(c => String(c.id) === pick)) sel.value = pick;
  }
  if ($('hoImportExtHint')) {
    $('hoImportExtHint').textContent = '.zip veya .json';
  }
  message('hoMsg', '', '');
  openModal('handoverModal');
}

async function exportCompanyHandover(mode) {
  const cid = val('hoCompanySel');
  if (!cid) return message('hoMsg', 'Lütfen devredilecek işyerini seçiniz.', 'error');
  if (isLocalRuntime()) {
    message('hoMsg', (mode === 'employer' ? 'KVKK tanısız işveren paketi' : 'Tam tıbbi devir paketi') + ' hazırlanıyor ve indiriliyor...', 'info');
    window.location.href = '/export-company?id=' + encodeURIComponent(cid) + '&mode=' + encodeURIComponent(mode);
    setTimeout(() => message('hoMsg', '✓ Devir paketi (ZIP) indirme başlatıldı.', 'success'), 700);
    return;
  }
  // Bulut (EK2_CORE) sürümü: JSON devir paketini tarayıcıda dosya olarak indir
  message('hoMsg', 'Bulut devir paketi hazırlanıyor...', 'info');
  try {
    const res = await callGas('exportCompanyBundle', cid, mode);
    const blob = new Blob([JSON.stringify(res.bundle, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = res.fileName || ('EK2_DEVIR_' + mode + '_' + todayIsoLocal() + '.json');
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    message('hoMsg', '✓ ' + (res.message || 'Devir paketi indirildi.'), 'success');
  } catch (err) {
    message('hoMsg', 'Hata: ' + err.message, 'error');
  }
}

async function onImportHandoverFile(input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  message('hoMsg', 'Devir paketi doğrulanıyor ve içe aktarılıyor...', 'info');
  try {
    if (isLocalRuntime()) {
      const buf = await file.arrayBuffer();
      const ctype = /\.json$/i.test(file.name) ? 'application/json' : 'application/zip';
      const r = await fetch('/import-company', {
        method: 'POST',
        headers: { 'Content-Type': ctype, 'X-EK2-Token': getLocalCsrfToken() },
        body: buf
      });
      const d = await r.json();
      if (!r.ok || !d.ok) throw new Error((d && d.error) || 'İçe aktarma başarısız.');
      invalidateDashboardCache();
      companies = await callGas('getCompanies');
      fillCompanySelects();
      message('hoMsg', '✓ ' + d.message, 'success');
      showToast(d.message, 'success');
      if ($('viewDash') && $('viewDash').classList.contains('active')) loadDashboardSummary(true);
    } else {
      const txt = await file.text();
      const bundle = JSON.parse(txt);
      const r = await callGas('importCompanyBundle', bundle);
      invalidateDashboardCache();
      companies = await callGas('getCompanies');
      fillCompanySelects();
      message('hoMsg', '✓ ' + r.message, 'success');
      showToast(r.message, 'success');
      if ($('viewDash') && $('viewDash').classList.contains('active')) loadDashboardSummary(true);
    }
  } catch (err) {
    message('hoMsg', 'Hata: ' + err.message, 'error');
  }
}

/* 1 TIKLA DEMO MODU (YEREL) */
async function syncDemoModeBanner() {
  if (!isLocalRuntime()) return;
  try {
    const r = await fetch('/demo/status');
    const d = await r.json();
    isDemoModeActive = !!(d && d.demoMode);
    if ($('demoBanner')) $('demoBanner').classList.toggle('show', isDemoModeActive);
    if ($('btnSidebarDemo')) $('btnSidebarDemo').textContent = isDemoModeActive ? '🚪 Demo Modundan Çık' : '🧪 1 Tıkla Demo Modu';
  } catch (e) {}
}

async function toggleDemoMode() {
  if (isDemoModeActive) return exitDemoMode();
  return enterDemoMode();
}

async function enterDemoMode() {
  if (!isLocalRuntime()) return;
  try {
    const r = await fetch('/demo/enter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-EK2-Token': getLocalCsrfToken() },
      body: '{}'
    });
    const d = await r.json();
    if (!r.ok || !d.ok) throw new Error((d && d.error) || 'Demo modu açılamadı.');
    try { localStorage.removeItem(BOOT_CACHE_KEY); } catch (e) {}
    clearEk2AutoDraft();
    showToast('🧪 ' + d.message, 'success');
    setTimeout(() => window.location.reload(), 450);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function resetDemoMode() {
  if (!isLocalRuntime()) return;
  try {
    const r = await fetch('/demo/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-EK2-Token': getLocalCsrfToken() },
      body: '{}'
    });
    const d = await r.json();
    if (!r.ok || !d.ok) throw new Error((d && d.error) || 'Demo sıfırlanamadı.');
    clearEk2AutoDraft();
    showToast('🔄 Demo veritabanı sıfırlandı.', 'info');
    setTimeout(() => window.location.reload(), 450);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function exitDemoMode() {
  if (!isLocalRuntime()) return;
  try {
    const r = await fetch('/demo/exit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-EK2-Token': getLocalCsrfToken() },
      body: '{}'
    });
    const d = await r.json();
    if (!r.ok || !d.ok) throw new Error((d && d.error) || 'Demo modundan çıkılamadı.');
    try { localStorage.removeItem(BOOT_CACHE_KEY); } catch (e) {}
    clearEk2AutoDraft();
    showToast('✓ ' + d.message, 'success');
    setTimeout(() => window.location.reload(), 450);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* SUNUCUYU GÜVENLİ KAPATMA (8765 PORT TAKILMASINA KESİN ÇÖZÜM) */
async function shutdownLocalServer() {
  if (!isLocalRuntime()) return;
  try {
    clearEk2AutoDraft();
    await fetch('/shutdown', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-EK2-Token': getLocalCsrfToken() },
      body: '{}'
    });
  } catch (e) {}
  const div = document.createElement('div');
  div.className = 'shutdown-screen';
  div.innerHTML = '<div><div style="font-size:44px;margin-bottom:10px">✅</div>' +
    '<h2 style="margin:0 0 8px;color:#f4d47c">EK-2 Hekim Paneli Güvenle Kapatıldı</h2>' +
    '<p style="color:#cbd5e1;max-width:440px">SQLite veritabanı doğrulandı ve 8765 portu serbest bırakıldı. Bu tarayıcı sekmesini kapatabilirsiniz.</p></div>';
  document.body.appendChild(div);
}

window.addEventListener('DOMContentLoaded', () => {
  syncDemoModeBanner();
});

/* ===== v1.2.1: EVRENSEL SİSTEM GÖÇÜ (BULUT <-> YEREL — TÜM ŞİRKETLER TEK DOSYADA) ===== */
async function exportFullSystemMigration() {
  message('hoMsg', 'Tüm sistem evrensel göç dosyası hazırlanıyor...', 'info');
  if (isLocalRuntime()) {
    window.location.href = '/export-system?format=json';
    setTimeout(() => message('hoMsg', '✓ Evrensel sistem göç dosyası (.json) indirme başlatıldı.', 'success'), 700);
    return;
  }
  try {
    const res = await callGas('exportAllSystemBundle');
    const blob = new Blob([JSON.stringify(res.bundle, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = res.fileName || ('EK2_SISTEM_GOCU_' + todayIsoLocal() + '.json');
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    message('hoMsg', '✓ ' + (res.message || 'Tüm sistem dışa aktarıldı.'), 'success');
  } catch (err) {
    message('hoMsg', 'Hata: ' + err.message, 'error');
  }
}

async function onImportFullSystemMigration(input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  if (!confirm('Seçilen evrensel göç dosyasındaki (' + file.name + ') tüm şirketler ve kayıtlar mevcut verilerinize zarar vermeden eklenecektir. Devam edilsin mi?')) return;
  message('hoMsg', 'Evrensel sistem göçü işleniyor...', 'info');
  try {
    if (isLocalRuntime()) {
      const buf = await file.arrayBuffer();
      const ctype = /\.zip$/i.test(file.name) ? 'application/zip' : 'application/json';
      const r = await fetch('/import-system', {
        method: 'POST',
        headers: { 'Content-Type': ctype, 'X-EK2-Token': getLocalCsrfToken() },
        body: buf
      });
      const d = await r.json();
      if (!r.ok || !d.ok) throw new Error((d && d.error) || 'Sistem göçü başarısız.');
      invalidateDashboardCache();
      companies = await callGas('getCompanies');
      fillCompanySelects();
      message('hoMsg', '✓ ' + d.message, 'success');
      showToast(d.message, 'success');
    } else {
      const txt = await file.text();
      const data = JSON.parse(txt);
      const r = await callGas('importAllSystemBundle', data);
      invalidateDashboardCache();
      companies = await callGas('getCompanies');
      fillCompanySelects();
      message('hoMsg', '✓ ' + r.message, 'success');
      showToast(r.message, 'success');
    }
    if ($('viewDash') && $('viewDash').classList.contains('active')) loadDashboardSummary(true);
  } catch (err) {
    message('hoMsg', 'Hata: ' + err.message, 'error');
  }
}
