/* ===== YEREL SÜRÜM TEK TIKLA GÜNCELLEME (GitHub) & PWA SERVICE WORKER ===== */
async function checkLocalUpdate(manual) {
  if (window.google && google.script && google.script.run) return;
  const btn = $('btnCheckUpd');
  if (manual && btn) { btn.disabled = true; btn.textContent = 'Kontrol ediliyor...'; }
  try {
    const r = await callGas('checkAppUpdate');
    if (r && r.updateAvailable) {
      $('updateBannerText').innerHTML = '✨ <b>Yeni sürüm (v' + escHtml(r.latestVersion) + ')</b> hazır! ' +
        (r.notes ? '<span style="opacity:.9">— ' + escHtml(r.notes) + '</span>' : '');
      $('updateBanner').classList.add('show');
      if (manual) showToast('Yeni sürüm (v' + r.latestVersion + ') bulundu!', 'info');
    } else if (manual) {
      if (r && !r.configured) showToast('Güncelleme deposu (UPDATE_REPO) henüz ayarlanmamış.', 'warn');
      else if (r && r.offline) showToast('İnternet bağlantısı yok — çevrimdışı modda çalışılıyor.', 'info');
      else showToast('✓ Paneliniz güncel (v' + ((r && r.currentVersion) || '1.1.0') + ').', 'success');
    }
  } catch (err) {
    if (manual) showToast('Güncelleme kontrol edilemedi: ' + err.message, 'error');
  } finally {
    if (manual && btn) { btn.disabled = false; btn.textContent = '🔄 Güncelleme Kontrol'; }
  }
}

async function waitForPanelHealthAndReload(initialDelayMs) {
  const start = Date.now();
  const maxWaitMs = 25000;
  setTimeout(async function poll() {
    try {
      const resp = await fetch('/health', { cache: 'no-store' });
      if (resp.ok) {
        window.location.reload();
        return;
      }
    } catch (e) {}
    if (Date.now() - start < maxWaitMs) {
      setTimeout(poll, 1200);
    } else {
      window.location.reload();
    }
  }, initialDelayMs || 1800);
}

async function runAppUpdate() {
  const btn = $('btnApplyUpdate');
  if (btn) { btn.disabled = true; btn.textContent = 'İndiriliyor ve doğrulanıyor...'; }
  try {
    const r = await callGas('applyAppUpdate');
    $('updateBannerText').innerHTML = '✅ <b>' + escHtml(r.message) + '</b>';
    if (btn) btn.style.display = 'none';
    showToast(r.message, 'success');
    if (r && r.autoRestarting) {
      if (r.uiOnly) {
        setTimeout(() => { window.location.reload(); }, 900);
      } else {
        waitForPanelHealthAndReload(r.exeUpdated ? 3000 : 2000);
      }
    }
  } catch (err) {
    showToast('Güncelleme hatası: ' + err.message, 'error');
    if (btn) { btn.disabled = false; btn.textContent = '⬇ Şimdi Güncelle'; }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => checkLocalUpdate(false), 1500);
  if ('serviceWorker' in navigator && !(window.google && google.script)) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
});


/* ===== v1.1.0: YEREL CSRF, PIN KİLİDİ, YEDEKTEN GERİ YÜKLEME & HATA GÜNLÜĞÜ ===== */
function getLocalCsrfToken() {
  const m = document.querySelector('meta[name="ek2-csrf"]');
  return m ? (m.getAttribute('content') || '') : '';
}

function showPinLockScreen(msg) {
  const ov = $('pinLockOverlay');
  if (!ov) return;
  ov.classList.add('open');
  if (msg) message('pinUnlockMsg', msg, 'error');
  else message('pinUnlockMsg', '', '');
  setTimeout(() => { if ($('pinUnlockInput')) { $('pinUnlockInput').value = ''; $('pinUnlockInput').focus(); } }, 50);
}

async function checkLocalAuthStatus() {
  if (!isLocalRuntime()) return;
  try {
    const r = await fetch('/auth/status', { cache: 'no-store' });
    const d = await r.json();
    const enabled = !!(d && d.pinEnabled);
    if ($('btnSidebarLock')) $('btnSidebarLock').style.display = enabled ? 'block' : 'none';
    if ($('pinCurWrap')) $('pinCurWrap').style.display = enabled ? 'block' : 'none';
    if ($('btnRemovePin')) $('btnRemovePin').style.display = enabled ? 'inline-block' : 'none';
    if ($('btnLockNowSec')) $('btnLockNowSec').style.display = enabled ? 'inline-block' : 'none';
    if ($('pinStatusText')) {
      $('pinStatusText').innerHTML = enabled
        ? '<b style="color:#15803d">✓ Aktif</b> — Her açılışta PIN doğrulaması istenir.'
        : 'Şu an <b>kapalı</b>. Ortak bilgisayar kullanıyorsanız 4+ haneli bir PIN belirleyebilirsiniz.';
    }
    if (enabled && !d.unlocked) {
      showPinLockScreen(d.lockoutSeconds > 0 ? ('Çok fazla hatalı deneme. ' + d.lockoutSeconds + ' sn bekleyin.') : '');
    } else if ($('pinLockOverlay')) {
      $('pinLockOverlay').classList.remove('open');
    }
  } catch (e) {}
}

async function submitPinUnlock() {
  const inp = $('pinUnlockInput');
  const pin = inp ? inp.value : '';
  if (!pin) return message('pinUnlockMsg', 'Lütfen PIN giriniz.', 'error');
  const btn = $('btnPinUnlock');
  if (btn) btn.disabled = true;
  try {
    const r = await fetch('/auth/unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-EK2-Token': getLocalCsrfToken() },
      body: JSON.stringify({ pin })
    });
    const d = await r.json();
    if (!r.ok || !d.ok) {
      message('pinUnlockMsg', (d && d.error) || 'Hatalı PIN.', 'error');
      return;
    }
    if ($('pinLockOverlay')) $('pinLockOverlay').classList.remove('open');
    window.location.reload();
  } catch (err) {
    message('pinUnlockMsg', 'Bağlantı hatası: ' + err.message, 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function lockLocalSession() {
  if (!isLocalRuntime()) return;
  try {
    await fetch('/auth/lock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-EK2-Token': getLocalCsrfToken() },
      body: '{}'
    });
    try {
      if (typeof PAT_TABS !== 'undefined') {
        PAT_TABS.list = [{ id: 'p1', label: 'Hasta 1', snapshot: null }];
        PAT_TABS.activeId = 'p1';
        PAT_TABS.seq = 1;
      }
      if (typeof clearAllForNewPerson === 'function') clearAllForNewPerson();
    } catch (e) {}
    clearEk2AutoDraft();
    closeAllOverlays();
    showPinLockScreen('Oturum kilitlendi.');
  } catch (e) {}
}

async function saveLocalPinSetting(removeMode) {
  const currentPin = val('secCurPin');
  const newPin = removeMode ? '' : val('secNewPin');
  if (!removeMode && newPin.length < 4) {
    return message('secPinMsg', 'Yeni PIN en az 4 karakter olmalıdır.', 'error');
  }
  try {
    const r = await fetch('/auth/set-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-EK2-Token': getLocalCsrfToken() },
      body: JSON.stringify({ currentPin, newPin })
    });
    const d = await r.json();
    if (!r.ok || !d.ok) throw new Error((d && d.error) || 'PIN güncellenemedi.');
    if ($('secCurPin')) $('secCurPin').value = '';
    if ($('secNewPin')) $('secNewPin').value = '';
    message('secPinMsg', d.message, 'success');
    showToast(d.message, 'success');
    checkLocalAuthStatus();
  } catch (err) {
    message('secPinMsg', err.message, 'error');
  }
}

async function onRestoreBackupZip(input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  if (!confirm('Seçilen yedek dosyası (' + file.name + ') geri yüklenecek. Mevcut verileriniz işlem öncesi otomatik emniyet klasörüne yedeklenecektir. Devam edilsin mi?')) {
    return;
  }
  message('secRestoreMsg', 'Yedek dosyası doğrulanıyor ve geri yükleniyor...', 'info');
  try {
    const buf = await file.arrayBuffer();
    const r = await fetch('/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/zip', 'X-EK2-Token': getLocalCsrfToken() },
      body: buf
    });
    const d = await r.json();
    if (!r.ok || !d.ok) throw new Error((d && d.error) || 'Geri yükleme başarısız.');
    message('secRestoreMsg', '✓ ' + d.message, 'success');
    showToast('Yedek geri yüklendi! Sayfa yenileniyor...', 'success');
    setTimeout(() => window.location.reload(), 1600);
  } catch (err) {
    message('secRestoreMsg', 'Hata: ' + err.message, 'error');
  }
}

async function loadLocalErrorLog() {
  const box = $('secErrorLogBox');
  if (!box) return;
  box.style.display = 'block';
  box.textContent = 'Yükleniyor...';
  try {
    const r = await callGas('getErrorLog');
    const lines = (r && r.lines) || [];
    box.textContent = lines.length ? lines.join('\n') : '✓ Kaydedilmiş sistem hatası bulunmuyor.';
  } catch (err) {
    box.textContent = 'Günlük okunamadı: ' + err.message;
  }
}

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && $('pinLockOverlay') && $('pinLockOverlay').classList.contains('open')) {
    e.preventDefault();
    submitPinUnlock();
  }
});

window.addEventListener('DOMContentLoaded', () => {
  checkLocalAuthStatus();
});




/* ===== v1.2.1: YEREL LİSANS & CİHAZ KİLİDİ + OTOMATİK GÜNLÜK YEDEK DURUMU ===== */
function showLicenseLockScreen(msg, machineId) {
  const ov = $('licenseLockOverlay');
  if (!ov) return;
  ov.classList.add('open');
  if (machineId && $('licMachineIdHint')) $('licMachineIdHint').textContent = 'Cihaz Kimliği: ' + machineId;
  if (msg) message('licActivateMsg', msg, 'error');
  else message('licActivateMsg', '', '');
  setTimeout(() => { if ($('licKeyInput')) $('licKeyInput').focus(); }, 60);
}

function openLicenseModalManually() {
  showLicenseLockScreen('', window._localMachineId || '');
}

async function checkLocalLicenseStatus() {
  if (!isLocalRuntime()) return;
  try {
    const r = await fetch('/license/status', { cache: 'no-store' });
    const d = await r.json();
    window._localMachineId = d.machineId || '';
    if ($('secLicenseStatus')) {
      if (!d.enabled) {
        $('secLicenseStatus').innerHTML = 'Lisans kilidi şu an <b>kapalı (serbest mod)</b> · Cihaz Kimliği: <code>' + escHtml(d.machineId || '—') + '</code>';
      } else if (d.licensed) {
        $('secLicenseStatus').innerHTML = '<b style="color:#15803d">✓ Aktif</b> · ' + escHtml(d.holder || d.keyMasked || '') +
          (d.expiresAt ? (' · Bitiş: ' + escHtml(d.expiresAt)) : '') +
          ' · Çevrimdışı hak: <b>' + (d.offlineDaysRemaining || 0) + ' gün</b> · Cihaz: <code>' + escHtml(d.machineId || '') + '</code>';
      } else {
        $('secLicenseStatus').innerHTML = '<b style="color:#b91c1c">✗ Etkinleştirilmedi</b> · Cihaz: <code>' + escHtml(d.machineId || '') + '</code>';
      }
    }
    if (d.enabled && !d.licensed) {
      showLicenseLockScreen(d.message || 'Lisans doğrulaması gerekli.', d.machineId);
    } else {
      if ($('licenseLockOverlay')) $('licenseLockOverlay').classList.remove('open');
      if (d.enabled && d.warnExpiring && $('licenseWarnBanner')) {
        $('licenseWarnText').textContent = '⚠️ Çevrimdışı lisans sürenizin dolmasına ' + d.offlineDaysRemaining + ' gün kaldı. İnternete bağlıyken doğrulama yapmanız önerilir.';
        $('licenseWarnBanner').classList.add('show');
      }
    }
  } catch (e) {}
}

async function submitLicenseActivate() {
  const key = val('licKeyInput').toUpperCase();
  if (!key) return message('licActivateMsg', 'Lütfen lisans anahtarınızı giriniz.', 'error');
  const btn = $('btnLicActivate');
  if (btn) { btn.disabled = true; btn.textContent = 'Doğrulanıyor...'; }
  try {
    const r = await fetch('/license/activate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-EK2-Token': getLocalCsrfToken() },
      body: JSON.stringify({ key })
    });
    const d = await r.json();
    if (!r.ok || !d.ok) throw new Error((d && d.error) || 'Lisans doğrulanamadı.');
    message('licActivateMsg', '✓ Lisans etkinleştirildi! Panel açılıyor...', 'success');
    setTimeout(() => window.location.reload(), 700);
  } catch (err) {
    message('licActivateMsg', err.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '✓ Lisansı Doğrula ve Etkinleştir'; }
  }
}

async function loadLocalAutoBackupStatus() {
  if (!isLocalRuntime() || !$('secAutoBackupStatus')) return;
  try {
    const r = await callGas('getAutoBackupStatus');
    if (r && r.count > 0) {
      $('secAutoBackupStatus').innerHTML = '<b style="color:#15803d">✓ Aktif</b> — Son otomatik yedek: <b>' + escHtml(r.latest) + '</b> (toplam ' + r.count + '/7 günlük yedek saklanıyor).';
    } else {
      $('secAutoBackupStatus').textContent = 'Günlük otomatik yedekleme etkin; ilk kayıttan sonra 00_OTO_YEDEK/ klasöründe saklanır.';
    }
  } catch (e) {}
}

window.addEventListener('DOMContentLoaded', () => {
  checkLocalLicenseStatus();
  setTimeout(loadLocalAutoBackupStatus, 1800);
});
