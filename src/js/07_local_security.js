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


