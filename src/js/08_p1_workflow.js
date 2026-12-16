/* ===== v1.1.0 P1: ŞİRKET/ÇALIŞAN YÖNETİMİ, 18 YAŞ ALTI & ÖZEL KONTROL, POLİKLİNİK KLİNİK ŞERİT, ÖZET PANO & F5 OTOMATİK TASLAK ===== */
let loadedEmployeeStatus = 'active';
let loadedEmployeeLeftDate = '';
let loadedEmployeeLeftNote = '';
let queueIncludePassive = false;
let queuePassiveCount = 0;
let dashDataCache = null;
let dashFilterMode = 'all';
const AUTO_DRAFT_KEY = 'ek2_autodraft_v110';
let autoDraftTimer = 0;
let isRestoringAutoDraft = false;

function invalidateDashboardCache() { dashDataCache = null; }

/* 1. ŞİRKET EKLE / DÜZENLE / GÜVENLİ SİL */
function openNewCompanyModal() {
  if ($('cEditId')) $('cEditId').value = '';
  if ($('companyModalTitle')) $('companyModalTitle').textContent = 'Yeni İşyeri / Şirket Ekle';
  ['cName','cSgk','cPhone','cEmail','cAddress'].forEach(id => { if ($(id)) $(id).value = ''; });
  if ($('cHazard')) $('cHazard').value = 'tehlikeli';
  if ($('btnSaveCompany')) $('btnSaveCompany').textContent = 'Şirketi Kaydet';
  if ($('btnDeleteCompany')) $('btnDeleteCompany').style.display = 'none';
  message('companyMessage', '', '');
  openModal('companyModal');
}

async function openEditCompanyModal(explicitId) {
  const cid = explicitId || val('company');
  if (!cid) {
    showToast('Düzenlemek için önce bir işyeri seçiniz.', 'warn');
    return;
  }
  if ($('cEditId')) $('cEditId').value = cid;
  if ($('companyModalTitle')) $('companyModalTitle').textContent = '✏️ İşyeri Bilgilerini Düzenle';
  if ($('btnSaveCompany')) $('btnSaveCompany').textContent = 'Değişiklikleri Kaydet';
  if ($('btnDeleteCompany')) $('btnDeleteCompany').style.display = 'inline-block';
  message('companyMessage', 'İşyeri bilgileri yükleniyor...', 'info');
  openModal('companyModal');
  try {
    const d = await callGas('getCompanyDetails', cid);
    $('cName').value = d.name || '';
    $('cSgk').value = d.sgk || '';
    $('cPhone').value = d.phone || '';
    $('cEmail').value = d.email || '';
    $('cAddress').value = d.address || '';
    $('cHazard').value = companyHazards[cid] || 'tehlikeli';
    message('companyMessage', '', '');
  } catch (err) {
    message('companyMessage', 'Bilgiler alınamadı: ' + err.message, 'error');
  }
}

async function deleteSelectedCompany() {
  const cid = val('cEditId');
  if (!cid) return;
  message('companyMessage', 'Siliniyor...', 'info');
  try {
    const r = await callGas('deleteCompany', cid);
    delete companyDetailsCache[cid];
    delete companyHazards[cid];
    invalidateDashboardCache();
    companies = await callGas('getCompanies');
    if (val('company') === cid) $('company').value = '';
    fillCompanySelects();
    syncCompanySearchUi();
    saveBootCache({ companies, doctor: getDoctorInfo(), hazards: companyHazards });
    message('companyMessage', r.message || 'Şirket silindi.', 'success');
    showToast(r.message || 'Şirket silindi.', 'success');
    setTimeout(() => {
      closeAllOverlays();
      if ($('viewDash') && $('viewDash').classList.contains('active')) loadDashboardSummary(true);
    }, 650);
    updateStatus();
  } catch (err) {
    message('companyMessage', err.message, 'error');
  }
}

/* 2. ÇALIŞAN PASİFE ALMA & GÜVENLİ SİLME */
function renderEmployeeStatusUi() {
  const banner = $('empPassiveBanner');
  const toggleBtn = $('btnToggleEmpStatus');
  const delBtn = $('btnDeleteEmp');
  const hasLoaded = !!loadedEmployeeTc;
  if (toggleBtn) {
    toggleBtn.style.display = hasLoaded ? 'inline-flex' : 'none';
    toggleBtn.textContent = loadedEmployeeStatus === 'passive' ? '▶️ Yeniden Aktifleştir' : '⏸️ Pasife Al (Ayrıldı)';
  }
  if (delBtn) delBtn.style.display = hasLoaded ? 'inline-flex' : 'none';
  if (banner) {
    if (hasLoaded && loadedEmployeeStatus === 'passive') {
      const info = [loadedEmployeeLeftDate ? ('Ayrılış: ' + formatDateTr(loadedEmployeeLeftDate)) : '', loadedEmployeeLeftNote].filter(Boolean).join(' · ');
      $('empPassiveText').innerHTML = '⛔ <b>Pasif / İşten Ayrılmış Çalışan</b>' + (info ? ' (' + escHtml(info) + ')' : '') + ' — Periyodik alarmlardan hariç tutulur; 15 yıllık arşivi korunur.';
      banner.classList.add('show');
    } else {
      banner.classList.remove('show');
    }
  }
}

async function toggleEmployeePassiveStatus() {
  const cid = val('company'), tc = loadedEmployeeTc || val('tc');
  if (!cid || !/^\d{11}$/.test(tc)) return message('employeeMessage', 'Önce kayıtlı bir çalışanı sorgulayınız.', 'error');
  const nextStatus = loadedEmployeeStatus === 'passive' ? 'active' : 'passive';
  let leftDate = '', leftNote = '';
  if (nextStatus === 'passive') {
    const dt = prompt('İşten ayrılış tarihi (YYYY-AA-GG, boş bırakılırsa bugün):', todayIsoLocal());
    if (dt === null) return;
    leftDate = dt.trim() || todayIsoLocal();
    const nt = prompt('Ayrılış notu (isteğe bağlı, ör. İstifa / Emeklilik):', '');
    if (nt === null) return;
    leftNote = nt.trim();
  }
  try {
    const r = await callGas('setEmployeeStatus', cid, tc, nextStatus, leftDate, leftNote);
    loadedEmployeeStatus = r.status || nextStatus;
    loadedEmployeeLeftDate = r.leftDate || '';
    loadedEmployeeLeftNote = r.leftNote || '';
    if (Array.isArray(r.directory)) employeeDirectory = r.directory;
    invalidateDashboardCache();
    renderEmployeeStatusUi();
    message('employeeMessage', r.message, 'success');
    showToast(r.message, 'success');
  } catch (err) {
    message('employeeMessage', err.message, 'error');
  }
}

async function deleteLoadedEmployee() {
  const cid = val('company'), tc = loadedEmployeeTc || val('tc');
  if (!cid || !/^\d{11}$/.test(tc)) return message('employeeMessage', 'Önce kayıtlı bir çalışanı sorgulayınız.', 'error');
  try {
    const r = await callGas('deleteEmployee', cid, tc);
    if (Array.isArray(r.directory)) employeeDirectory = r.directory;
    invalidateDashboardCache();
    clearAllForNewPerson();
    message('searchMessage', r.message, 'success');
    showToast(r.message, 'success');
  } catch (err) {
    message('employeeMessage', err.message, 'error');
  }
}

/* 3. 18 YAŞ ALTI (6 AY) & ÖZEL KONTROL TARİHİ HESAPLAMA */
function calcAgeYearsClient(birthIso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(birthIso || ''));
  if (!m) return null;
  const now = new Date();
  let age = now.getFullYear() - parseInt(m[1], 10);
  const mo = now.getMonth() + 1, da = now.getDate();
  if (mo < parseInt(m[2], 10) || (mo === parseInt(m[2], 10) && da < parseInt(m[3], 10))) age--;
  return (age >= 0 && age <= 120) ? age : null;
}

function addMonthsSafeClient(dateObj, months) {
  const y = dateObj.getFullYear(), m = dateObj.getMonth() + months, d = dateObj.getDate();
  const target = new Date(y, m, 1);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d, maxDay));
  return target;
}

/* 4. POLİKLİNİK KLİNİK ÖZET ŞERİDİ (ALERJİ / KRONİK / KAN GRUBU / RİSK) */
let _polkClinReqSeq = 0;
async function loadPolkClinicalSummary(tc, companyId) {
  const host = $('polkClinicalStrip');
  if (!host) return;
  if (!/^\d{11}$/.test(String(tc || ''))) {
    host.className = 'polk-clin-strip';
    host.innerHTML = '';
    return;
  }
  const mySeq = ++_polkClinReqSeq;
  try {
    let s = null;
    try {
      s = await callGas('getEmployeeClinicalSummary', tc, companyId || '');
    } catch (eFallback) {
      // Bulut sürümünde Code.gs henüz v1.1.0 değilse mevcut findLatestRecordByTc ile klinik özeti doldur
      const lr = await callGas('findLatestRecordByTc', tc).catch(() => null);
      if (lr && lr.found && lr.record) {
        const h = lr.record.personalAndWorkHistory || {}, emp = lr.record.employee || {};
        s = {
          found: true, tc, name: emp.name || '', status: 'active',
          birthDate: emp.birthDate || '', age: calcAgeYearsClient(emp.birthDate || ''),
          lastExamDate: lr.examDate || '', bloodGroup: h.bloodGroup || '',
          chronicDiseases: h.chronicDiseases || '', personalHistory: h.personalHistory || '',
          vaccineTetanus: h.vaccineTetanus || '', positiveAnamnesis: []
        };
      }
    }
    if (mySeq !== _polkClinReqSeq) return;
    if (!s || !s.found) {
      host.className = 'polk-clin-strip';
      host.innerHTML = '';
      return;
    }
    const normClean = txt => !txt || /^(özellik yok|yok|kronik hastalık yok[\s\.\-]*bilinen allerji yok.*|normal|-)$/i.test(String(txt).trim());
    const hasChron = !normClean(s.chronicDiseases);
    const hasAllergy = /alerji|allerji/i.test(String(s.chronicDiseases || '') + ' ' + String(s.personalHistory || '')) && !/bilinen allerji yok|alerji yok|allerji yok/i.test(String(s.chronicDiseases || '') + ' ' + String(s.personalHistory || ''));
    const hasHist = !normClean(s.personalHistory);
    const hasRisk = !!String(s.riskNote || '').trim();
    const isPassive = s.status === 'passive';
    const isU18 = s.age !== null && s.age !== undefined && s.age < 18;

    const pills = [];
    if (isPassive) pills.push('<span class="clin-pill red">⛔ PASİF / AYRILMIŞ' + (s.leftDate ? ' (' + formatDateTr(s.leftDate) + ')' : '') + '</span>');
    if (s.bloodGroup) pills.push('<span class="clin-pill">🩸 Kan: ' + escHtml(s.bloodGroup) + '</span>');
    if (isU18) pills.push('<span class="clin-pill amber">👶 ' + s.age + ' Yaş (18 Yaş Altı — 6 Ay Periyot)</span>');
    if (s.lastExamDate) pills.push('<span class="clin-pill green">🩺 Son EK-2: ' + formatDateTr(s.lastExamDate) + '</span>');
    if (s.vaccineTetanus) pills.push('<span class="clin-pill">💉 Tetanoz: ' + escHtml(s.vaccineTetanus) + '</span>');
    if (s.customNextDate) pills.push('<span class="clin-pill amber">📅 Özel Kontrol: ' + formatDateTr(s.customNextDate) + '</span>');
    if (hasRisk) pills.push('<span class="clin-pill red">⚠️ Risk: ' + escHtml(s.riskNote) + '</span>');

    const lines = [];
    if (hasChron) lines.push('<div><b>Kronik / Alerji / İlaç:</b> ' + escHtml(s.chronicDiseases) + '</div>');
    else if (s.lastExamDate) lines.push('<div class="note"><b>Kronik / Alerji:</b> Son EK-2 kaydında özellik/alerji belirtilmemiş.</div>');
    if (hasHist) lines.push('<div><b>Özgeçmiş:</b> ' + escHtml(s.personalHistory) + '</div>');
    if (Array.isArray(s.positiveAnamnesis) && s.positiveAnamnesis.length) {
      lines.push('<div><b>Aktif Anamnez Notları:</b> ' + escHtml(s.positiveAnamnesis.join(' · ')) + '</div>');
    }

    const sev = (isPassive || hasAllergy || hasRisk) ? ' crit' : (hasChron ? ' alert' : '');
    host.className = 'polk-clin-strip show' + sev;
    host.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
      '<b>🩺 Klinik Özet (Son EK-2 & Takip Kaydı)</b>' +
      (s.age !== null && s.age !== undefined ? '<span class="note">' + s.age + ' yaş</span>' : '') +
      '</div>' +
      (pills.length ? '<div class="polk-clin-pills">' + pills.join('') + '</div>' : '') +
      (lines.length ? '<div style="margin-top:6px;line-height:1.45">' + lines.join('') + '</div>' : '');
  } catch (e) {
    // Bulut sürümünde eklenti henüz yüklenmemişse sessizce gizle
    host.className = 'polk-clin-strip';
    host.innerHTML = '';
  }
}

/* 5. SABAH ÖZET PANOSU (DASHBOARD — LAZY-LOAD) */
function syncDashCompanySelect() {
  const sel = $('dashCompany');
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML = '<option value="">Tüm İşyerleri (' + companies.length + ')</option>' +
    companies.map(c => '<option value="' + escHtml(c.id) + '">' + escHtml(c.name) + '</option>').join('');
  if (prev && companies.some(c => String(c.id) === prev)) sel.value = prev;
}

async function loadDashboardSummary(force) {
  syncDashCompanySelect();
  const cid = val('dashCompany');
  if (!force && dashDataCache && dashDataCache._cid === cid) {
    renderDashboard(dashDataCache);
    return;
  }
  message('dashMsg', 'Özet pano hesaplanıyor...', 'info');
  try {
    const res = await callGas('getDashboardSummary', cid);
    res._cid = cid;
    dashDataCache = res;
    message('dashMsg', '', '');
    renderDashboard(res);
  } catch (err) {
    message('dashMsg', 'Özet pano yüklenemedi: ' + err.message + ' (Bulut sürümündeyseniz EK2_P1_Eklenti.gs dosyasını EK2_CORE projesine ekleyiniz.)', 'error');
  }
}

function setDashFilter(f) {
  dashFilterMode = f;
  document.querySelectorAll('#dashFilterChips .chip').forEach(b => b.classList.toggle('on', b.dataset.f === f));
  if (dashDataCache) renderDashboardTables(dashDataCache);
}

function renderDashboard(data) {
  const k = data.kpi || {};
  if ($('dashUpdatedAt')) $('dashUpdatedAt').textContent = 'Son güncelleme: ' + (data.generatedAt ? data.generatedAt.replace('T', ' ').slice(0, 16) : '');
  const kpiHtml = [
    { cls: '', f: 'all', lbl: 'Aktif Çalışan', val: k.activeEmployees || 0, sub: (k.passiveEmployees || 0) + ' pasif · ' + (k.totalCompanies || 0) + ' işyeri' },
    { cls: (k.overdueCount > 0 ? 'danger' : 'ok'), f: 'over', lbl: 'Süresi Geçmiş Muayene', val: k.overdueCount || 0, sub: 'Acil planlama gerektirir' },
    { cls: (k.soonCount > 0 ? 'warn' : 'ok'), f: 'soon', lbl: '60 Gün İçinde Yaklaşan', val: k.soonCount || 0, sub: 'Periyodik / özel kontrol' },
    { cls: (k.noExamCount > 0 ? 'gold' : 'ok'), f: 'none', lbl: 'Muayene Kaydı Yok', val: k.noExamCount || 0, sub: 'Henüz EK-2 girilmemiş' },
    { cls: ((k.tetanusWarnCount + k.firstAidWarnCount) > 0 ? 'warn' : 'ok'), f: 'certs', lbl: 'Aşı & İlkyardım Uyarısı', val: (k.tetanusWarnCount || 0) + (k.firstAidWarnCount || 0), sub: (k.tetanusWarnCount || 0) + ' tetanoz · ' + (k.firstAidWarnCount || 0) + ' ilkyardım' },
    { cls: 'ok', f: 'all', lbl: 'Bu Ayki İşlem', val: (k.thisMonthEk2 || 0) + (k.thisMonthPolk || 0), sub: (k.thisMonthEk2 || 0) + ' EK-2 · ' + (k.thisMonthPolk || 0) + ' poliklinik' }
  ].map(c =>
    '<div class="dash-kpi ' + c.cls + '" onclick="setDashFilter(\'' + c.f + '\')">' +
    '<div class="k-lbl">' + c.lbl + '</div>' +
    '<div class="k-val">' + c.val + '</div>' +
    '<div class="k-sub">' + c.sub + '</div></div>'
  ).join('');
  if ($('dashKpiGrid')) $('dashKpiGrid').innerHTML = kpiHtml;
  renderDashboardTables(data);
}

function renderDashboardTables(data) {
  const host = $('dashActionTable');
  if (!host) return;
  if (dashFilterMode === 'certs') {
    const certs = data.certAlerts || [];
    if (!certs.length) {
      host.innerHTML = '<div style="padding:18px;text-align:center" class="note">✓ Süresi dolmuş veya 90 gün içinde dolacak tetanoz/ilkyardımcı uyarısı yok.</div>';
    } else {
      host.innerHTML = '<table class="e3-table"><thead><tr><th>İşyeri</th><th>Ad Soyad</th><th>T.C.</th><th>Uyarı Detayı</th></tr></thead><tbody>' +
        certs.map(c =>
          '<tr style="cursor:pointer" onclick="dashJumpToEmployee(\'' + escHtml(c.companyId) + '\',\'' + escHtml(c.tc) + '\')">' +
          '<td>' + escHtml(c.companyName) + '</td><td><b>' + escHtml(c.name) + '</b></td><td>' + escHtml(c.tc) + '</td>' +
          '<td><span class="q-badge ' + (c.urgent ? 'over' : 'soon') + '">' + escHtml(c.detail) + '</span></td></tr>'
        ).join('') + '</tbody></table>';
    }
  } else {
    const list = (data.dueList || []).filter(r => {
      if (dashFilterMode === 'over') return r.cls === 'over';
      if (dashFilterMode === 'soon') return r.cls === 'soon';
      if (dashFilterMode === 'none') return r.cls === 'none';
      if (dashFilterMode === 'special') return r.isUnder18 || !!r.customNextDate || !!r.riskNote;
      return true;
    });
    if (!list.length) {
      host.innerHTML = '<div style="padding:18px;text-align:center" class="note">✓ Bu filtrede bekleyen muayene uyarısı bulunmuyor.</div>';
    } else {
      host.innerHTML = '<table class="e3-table"><thead><tr><th>İşyeri</th><th>Ad Soyad</th><th>Görevi</th><th>Son Muayene</th><th>Hedef Tarih</th><th>Durum / Kural</th><th>Risk Notu</th><th>Hızlı İşlem</th></tr></thead><tbody>' +
        list.map(r => {
          const stTxt = r.cls === 'over' ? ('Süresi Geçti (' + Math.abs(r.diffDays) + ' gün)')
            : (r.cls === 'soon' ? (r.diffDays + ' gün kaldı')
            : (r.cls === 'none' ? 'Muayene Yok' : 'Güncel'));
          const cidEsc = escHtml(r.companyId), tcEsc = escHtml(r.tc);
          return '<tr style="cursor:pointer" onclick="dashJumpToEmployee(\'' + cidEsc + '\',\'' + tcEsc + '\')">' +
            '<td>' + escHtml(r.companyName) + '</td>' +
            '<td><b>' + escHtml(r.name) + '</b></td>' +
            '<td>' + escHtml(r.occupation || '—') + '</td>' +
            '<td>' + (r.lastDate ? formatDateTr(r.lastDate) : '—') + '</td>' +
            '<td>' + (r.nextDate ? formatDateTr(r.nextDate) : '—') + '</td>' +
            '<td><span class="q-badge ' + escHtml(r.cls) + '">' + escHtml(stTxt) + '</span> ' +
            (r.isUnder18 ? '<span class="q-badge u18">18 Yaş Altı</span> ' : '') +
            (r.customNextDate ? '<span class="q-badge cust">Özel Kontrol</span>' : '') + '</td>' +
            '<td>' + escHtml(r.riskNote || '—') + '</td>' +
            '<td onclick="event.stopPropagation()" style="white-space:nowrap">' +
            '<button type="button" class="ctx-btn" style="padding:3px 7px;font-size:11px;margin-right:3px" title="EK-2 Muayene aç" onclick="dashJumpToEmployeeMode(\'' + cidEsc + '\',\'' + tcEsc + '\',\'ek2\')">🩺 EK-2</button>' +
            '<button type="button" class="secondary" style="padding:3px 7px;font-size:11px;margin-right:3px" title="EK-3 Sonuç aç" onclick="dashJumpToEmployeeMode(\'' + cidEsc + '\',\'' + tcEsc + '\',\'ek3\')">📋 EK-3</button>' +
            '<button type="button" class="secondary" style="padding:3px 7px;font-size:11px" title="Poliklinik kaydı aç" onclick="dashJumpToEmployeeMode(\'' + cidEsc + '\',\'' + tcEsc + '\',\'polk\')">📖 Pol.</button>' +
            '</td></tr>';
        }).join('') + '</tbody></table>';
    }
  }

  const coHost = $('dashCompTable');
  if (coHost) {
    const ov = data.companiesOverview || [];
    const hzLabel = { az: 'Az Tehlikeli (5 Yıl)', tehlikeli: 'Tehlikeli (3 Yıl)', cok: 'Çok Tehlikeli (1 Yıl)' };
    coHost.innerHTML = ov.length ? ('<table class="e3-table"><thead><tr><th>İşyeri Ünvanı</th><th>SGK</th><th>Tehlike Sınıfı</th><th>Aktif</th><th>Pasif</th><th>Geciken</th><th>Yaklaşan</th><th>Muayenesiz</th><th>İşlem</th></tr></thead><tbody>' +
      ov.map(c =>
        '<tr><td><b>' + escHtml(c.name) + '</b></td><td>' + escHtml(c.sgk || '—') + '</td><td>' + escHtml(hzLabel[c.hazard] || 'Tehlikeli (3 Yıl)') + '</td>' +
        '<td>' + c.active + '</td><td>' + c.passive + '</td>' +
        '<td>' + (c.overdue ? '<span class="q-badge over">' + c.overdue + '</span>' : '0') + '</td>' +
        '<td>' + (c.soon ? '<span class="q-badge soon">' + c.soon + '</span>' : '0') + '</td>' +
        '<td>' + c.noExam + '</td>' +
        '<td><button type="button" class="secondary" style="padding:3px 9px;font-size:11.5px;margin-right:4px" onclick="openEditCompanyModal(\'' + escHtml(c.id) + '\')">✏️ Düzenle</button><button type="button" class="both-btn" style="padding:3px 9px;font-size:11.5px" onclick="openHandoverModal(\'' + escHtml(c.id) + '\')">📦 Devir</button></td></tr>'
      ).join('') + '</tbody></table>') : '<div style="padding:14px" class="note">Henüz kayıtlı işyeri yok.</div>';
  }
}

function dashJumpToEmployee(companyId, tc) {
  dashJumpToEmployeeMode(companyId, tc, 'ek2');
}

function dashJumpToEmployeeMode(companyId, tc, mode) {
  const m = mode || 'ek2';
  setMode(m);
  if (m === 'ek3') {
    if (typeof e3Tab === 'function') e3Tab('single');
    if (companyId && $('e3Company')) { $('e3Company').value = companyId; syncCompanySearchUi(); }
    if ($('e3Tc')) { $('e3Tc').value = tc; if (typeof e3Search === 'function') e3Search(); }
    return;
  }
  if (m === 'polk') {
    if (typeof polkTab === 'function') polkTab('entry');
    if (companyId && $('pCompany')) { $('pCompany').value = companyId; syncCompanySearchUi(); }
    if ($('pTc')) { $('pTc').value = tc; if (typeof polkSearch === 'function') polkSearch(); }
    return;
  }
  if (companyId) { $('company').value = companyId; syncCompanySearchUi(); }
  $('tc').value = tc;
  quickFillLastTc = '';
  searchEmployee();
  $('tc').dispatchEvent(new Event('input'));
}

function downloadDashboardDueExcel() {
  if (!window.XLSX) return showToast('Excel kütüphanesi henüz yüklenmedi.', 'warn');
  if (!dashDataCache || !dashDataCache.dueList || !dashDataCache.dueList.length) {
    return showToast('İndirilecek bekleyen muayene kaydı bulunmamaktadır.', 'info');
  }
  const rows = [['İşyeri', 'T.C. Kimlik No', 'Adı Soyadı', 'Görevi', 'Doğum Tarihi', 'Son Muayene', 'Hedef Tarih', 'Kural / Durum', 'Risk Notu']]
    .concat(dashDataCache.dueList.map(r => [
      r.companyName, r.tc, r.name, r.occupation || '',
      r.birthDate ? formatDateTr(r.birthDate) : '',
      r.lastDate ? formatDateTr(r.lastDate) : 'Kayıt Yok',
      r.nextDate ? formatDateTr(r.nextDate) : '',
      r.reasonTag + (r.cls === 'over' ? ' (Süresi Geçti)' : (r.cls === 'soon' ? ' (' + r.diffDays + ' gün kaldı)' : '')),
      r.riskNote || ''
    ]));
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'MUAYENE_TAKIP');
  XLSX.writeFile(wb, 'TOPLU_MUAYENE_TAKIP_' + todayIsoLocal() + '.xlsx');
}

/* 6. F5 / YENİLEME KORUMASI (OTOMATİK TASLAK KAYDI — sessionStorage, DEBOUNCE 400ms) */
function captureFullEk2State() {
  const fields = {};
  const ids = [
    'company','tc','examDate','examType','eName','eBirth','eGender','ePhone','birthPlace','eEducation',
    'maritalStatus','childrenCount','bloodGroup','eOccupation','department','eStart','eFirstAid','eFirstAidDate',
    'eAddress','eCustomNextDate','eRiskNote','jobDescription','personalHistory','chronicDiseases',
    'vaccineTetanus','vaccineHepatitis','vaccineOther','familyMother','familyFather','familySibling','familyChildren',
    'previous1Sector','previous1Job','previous1Dates','previous2Sector','previous2Job','previous2Dates',
    'previous3Sector','previous3Job','previous3Dates','examBpSys','examBpDia','examPulse','examHeight','examWeight',
    'conclusionText','conclusionOther','conclusionNote'
  ];
  EXAM_SYSTEM_FIELDS.concat(EXAM_LAB_FIELDS).forEach(([id]) => ids.push(id));
  ids.forEach(id => { if ($(id)) fields[id] = $(id).value; });
  return {
    fields,
    name: fields.eName || '',
    anamDeclOk: !!($('anamDeclOk') && $('anamDeclOk').checked),
    anamnesis: JSON.parse(JSON.stringify(anamnezAnswers || {})),
    conclTypes: getCheckedChips('conclusionTypeChips'),
    conclConds: getCheckedChips('conclusionConditionsChips'),
    conclExtras: getCheckedChips('conclusionExtrasChips'),
    loadedEmployeeTc: loadedEmployeeTc || ''
  };
}

function applyFullEk2State(snap) {
  if (!snap) return;
  if (!snap.fields) {
    // Geriye dönük uyumluluk
    if (snap.company) { $('company').value = snap.company; syncCompanySearchUi(); }
    if (snap.tc !== undefined) $('tc').value = snap.tc;
    if (snap.name !== undefined) $('eName').value = snap.name;
    return;
  }
  const f = snap.fields;
  Object.keys(f).forEach(id => { if ($(id) && f[id] !== undefined) $(id).value = f[id]; });
  syncCompanySearchUi();
  [2, 3].forEach(n => {
    const has = ['Sector','Job','Dates'].some(p => f['previous'+n+p]);
    if ($('prevRow'+n)) $('prevRow'+n).style.display = has ? 'block' : 'none';
  });
  updatePrevBtn();
  if (snap.anamnesis && Object.keys(snap.anamnesis).length) {
    Object.keys(anamnezAnswers).forEach(k => delete anamnezAnswers[k]);
    Object.assign(anamnezAnswers, JSON.parse(JSON.stringify(snap.anamnesis)));
    initAnamnezState();
    renderAnamnez();
  }
  if ($('anamDeclOk')) $('anamDeclOk').checked = !!snap.anamDeclOk;
  setCheckedChips('conclusionTypeChips', snap.conclTypes || []);
  setCheckedChips('conclusionConditionsChips', snap.conclConds || []);
  setCheckedChips('conclusionExtrasChips', snap.conclExtras || []);
  loadedEmployeeTc = snap.loadedEmployeeTc || '';
  updateEmployeeButton();
  updateBmi();
  updateConclusionUI();
  updateStatus();
}

function isEk2StateMeaningful(snap) {
  if (!snap || !snap.fields) return false;
  const f = snap.fields;
  return !!(f.tc || f.eName || f.examBpSys || f.personalHistory || f.chronicDiseases || f.labBlood || f.conclusionNote);
}

function saveEk2AutoDraftNow() {
  if (isRestoringAutoDraft) return;
  try {
    const curSnap = captureFullEk2State();
    const curTab = PAT_TABS.list.find(x => x.id === PAT_TABS.activeId);
    if (curTab) curTab.snapshot = curSnap;
    const anyMeaningful = PAT_TABS.list.some(t => isEk2StateMeaningful(t.snapshot));
    if (!anyMeaningful) {
      sessionStorage.removeItem(AUTO_DRAFT_KEY);
      if ($('ek2DraftPill')) $('ek2DraftPill').classList.remove('show');
      return;
    }
    sessionStorage.setItem(AUTO_DRAFT_KEY, JSON.stringify({
      savedAt: Date.now(),
      activeId: PAT_TABS.activeId,
      seq: PAT_TABS.seq,
      list: PAT_TABS.list
    }));
    if ($('ek2DraftPill')) $('ek2DraftPill').classList.add('show');
  } catch (e) {}
}

function scheduleEk2AutoDraft() {
  if (isRestoringAutoDraft) return;
  clearTimeout(autoDraftTimer);
  autoDraftTimer = setTimeout(saveEk2AutoDraftNow, 400);
}

function clearEk2AutoDraft() {
  clearTimeout(autoDraftTimer);
  try { sessionStorage.removeItem(AUTO_DRAFT_KEY); } catch (e) {}
  if ($('ek2DraftPill')) $('ek2DraftPill').classList.remove('show');
}

function restoreEk2AutoDraftIfPresent() {
  try {
    const raw = sessionStorage.getItem(AUTO_DRAFT_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (!d || !Array.isArray(d.list) || !d.list.length) return;
    if (!d.list.some(t => isEk2StateMeaningful(t.snapshot))) return;
    isRestoringAutoDraft = true;
    PAT_TABS.list = d.list;
    PAT_TABS.activeId = d.activeId || d.list[0].id;
    PAT_TABS.seq = d.seq || d.list.length;
    const cur = PAT_TABS.list.find(x => x.id === PAT_TABS.activeId) || PAT_TABS.list[0];
    if (cur && cur.snapshot) applyFullEk2State(cur.snapshot);
    renderPatientTabs();
    if ($('ek2DraftPill')) $('ek2DraftPill').classList.add('show');
    showToast('💾 Yarım kalan EK-2 taslağı (F5 koruması) geri yüklendi.', 'info');
  } catch (e) {
  } finally {
    isRestoringAutoDraft = false;
  }
}

document.addEventListener('input', e => {
  if (e.target && e.target.closest && e.target.closest('#viewEk2')) scheduleEk2AutoDraft();
});
document.addEventListener('change', e => {
  if (e.target && e.target.closest && e.target.closest('#viewEk2')) scheduleEk2AutoDraft();
});

window.addEventListener('DOMContentLoaded', () => {
  setTimeout(restoreEk2AutoDraftIfPresent, 280);
});
