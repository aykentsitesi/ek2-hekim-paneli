/* ===== v18: BİRLEŞİK POLİKLİNİK & PROTOKOL DEFTERİ MOTORU ===== */
let polkLedgerRows = [];
let polkLedgerStats = {};

function polkNowTime() {
  const d = new Date();
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

function polkFillCompanies() {
  if (!$('pCompany').value && $('company').value) $('pCompany').value = $('company').value;
  syncCompanySearchUi();
  if (!$('pDate').value) $('pDate').value = todayIsoLocal();
  if (!$('pTime').value) $('pTime').value = polkNowTime();
  if (!$('pFrom').value && !$('pTo').value) polkSetRange('month', true);
}

function polkTab(t) {
  $('pEntryPane').style.display = t === 'entry' ? 'block' : 'none';
  $('pLedgerPane').style.display = t === 'ledger' ? 'block' : 'none';
  $('pTabEntry').classList.toggle('on', t === 'entry');
  $('pTabLedger').classList.toggle('on', t === 'ledger');
  if (t === 'ledger') polkLoadLedger();
}

function polkClearAll() {
  ['pPasteRaw','pTc','pName','pJob','pEreceteNo','pBpSys','pBpDia','pPulse','pTemp','pSpo2Ks','pComplaint','pIcd','pDiagnosis','pMeds'].forEach(id => { if ($(id)) $(id).value = ''; });
  $('pDate').value = todayIsoLocal();
  $('pTime').value = polkNowTime();
  $('pType').value = 'Poliklinik';
  $('pOutcome').value = 'İlaç / Öneri ile Gönderildi';
  loadPolkClinicalSummary('', '');
  message('pMsg', '', '');
  message('pSearchMsg', '', '');
}

function polkQuickTpl(kind) {
  if (!$('pDate').value) $('pDate').value = todayIsoLocal();
  if (!$('pTime').value) $('pTime').value = polkNowTime();
  const map = {
    ta: {
      type: 'Tansiyon / Vital Takip',
      comp: 'Tansiyon ölçümü / kontrol amacıyla başvurdu. Genel durum iyi.',
      icd: 'Z00.0', diag: 'Genel tıbbi kontrol / Tansiyon takibi',
      meds: 'İstirahat sonrası tansiyon ölçümü yapıldı, tuz kısıtlaması ve düzenli takip önerildi.',
      out: 'Revirde İzlem / Müdahale Yapıldı'
    },
    pansuman: {
      type: 'Revir / Pansuman',
      comp: 'Yüzeyel sıyrık / küçük kesi nedeniyle pansuman talebi.',
      icd: 'T14.1', diag: 'Yüzeyel yaralanma / pansuman',
      meds: 'Antiseptik solüsyon ile yara temizliği ve steril pansuman yapıldı. Enfeksiyon belirtileri anlatıldı.',
      out: 'Revirde İzlem / Müdahale Yapıldı'
    },
    usye: {
      type: 'Poliklinik',
      comp: 'Boğaz ağrısı, burun akıntısı, hafif halsizlik. Akciğer sesleri doğal, orofarenks hafif hiperemik.',
      icd: 'J06.9', diag: 'Akut üst solunum yolu enfeksiyonu',
      meds: 'Semptomatik analjezik/antipiretik ve bol sıvı alımı önerildi.',
      out: 'İlaç / Öneri ile Gönderildi'
    },
    kas: {
      type: 'Poliklinik',
      comp: 'Bel / boyun / sırt ağrısı. Nörolojik defisit yok, Lasegue (-).',
      icd: 'M54.5', diag: 'Miyalji / Bel ağrısı',
      meds: 'Topikal/oral analjezik-miyorelaksan ve ergonomik duruş önerildi.',
      out: 'İlaç / Öneri ile Gönderildi'
    },
    istirahat: {
      type: 'Revir / Pansuman',
      comp: 'Halsizlik / baş ağrısı nedeniyle revirde kısa süreli dinlenme.',
      icd: 'R51', diag: 'Baş ağrısı / Halsizlik',
      meds: 'Revirde 30 dk izlem ve hidrasyon sağlandı; kontrol vitalleri stabil, görevine döndü.',
      out: 'Revirde İzlem / Müdahale Yapıldı'
    }
  };
  const t = map[kind]; if (!t) return;
  $('pType').value = t.type;
  $('pComplaint').value = t.comp;
  $('pIcd').value = t.icd;
  $('pDiagnosis').value = t.diag;
  $('pMeds').value = t.meds;
  $('pOutcome').value = t.out;
  message('pMsg', 'Hızlı klinik şablon uygulandı; düzenleyip kaydedebilirsiniz.', 'info');
}

async function polkSearch() {
  const raw = val('pTc'), cid = val('pCompany');
  const tc = raw.replace(/\D/g, '');
  if (!/^\d{11}$/.test(tc)) return message('pSearchMsg', '11 haneli T.C. giriniz veya açılır listeden seçiniz.', 'error');
  $('pTc').value = tc;
  message('pSearchMsg', 'Sorgulanıyor...', 'info');
  try {
    if (cid) {
      const e = await callGas('searchEmployee', tc, cid);
      if (e.found) {
        $('pName').value = e.name || '';
        $('pJob').value = [e.occupation, e.department].filter(Boolean).join(' / ');
        loadPolkClinicalSummary(tc, cid);
        return message('pSearchMsg', 'Çalışan bilgileri getirildi.', 'success');
      }
    }
    const g = await callGas('searchEmployeeByTcGlobal', tc).catch(() => null);
    if (g && g.found && g.matches && g.matches.length) {
      const m = g.matches[0];
      $('pCompany').value = m.companyId; syncCompanySearchUi();
      $('pName').value = m.name || '';
      $('pJob').value = [m.occupation, m.department].filter(Boolean).join(' / ');
      loadPolkClinicalSummary(tc, m.companyId);
      return message('pSearchMsg', 'Çalışan "' + m.companyName + '" işyerinden getirildi.', 'success');
    }
    message('pSearchMsg', 'Kayıtlı değil; bilgileri elle doldurabilirsiniz.', 'info');
  } catch (err) { message('pSearchMsg', err.message, 'error'); }
}

/* YEREL (0 ms) E-REÇETE / METİN TARAYICI */
function pLocalParsePaste(showFeedback) {
  const raw = val('pPasteRaw');
  if (!raw) return;
  const found = [];

  // 1. 11 haneli T.C. yakala ve rehberden anında eşleştir
  const tcM = raw.match(/\b[1-9]\d{10}\b/);
  if (tcM && val('pTc') !== tcM[0]) {
    $('pTc').value = tcM[0];
    found.push('T.C.');
    const hit = employeeDirectory.find(p => String(p.tc) === tcM[0]);
    if (hit) {
      $('pCompany').value = hit.cid; syncCompanySearchUi();
      $('pName').value = hit.name || '';
      if (hit.occ) $('pJob').value = hit.occ;
      found.push('Personel Eşleşti');
      loadPolkClinicalSummary(tcM[0], hit.cid);
    }
  }

  // 2. Tarih (GG.AA.YYYY veya YYYY-AA-GG)
  const dtM = raw.match(/\b(\d{1,2})[.\/-](\d{1,2})[.\/-](20\d{2})\b/);
  if (dtM) {
    $('pDate').value = dtM[3] + '-' + pad2(dtM[2]) + '-' + pad2(dtM[1]);
    found.push('Tarih');
  }

  // 3. ICD-10 kodları (örn. J06.9, I10, M54.5)
  const icdMatches = [...new Set((raw.match(/\b[A-TV-Z]\d{2}(?:\.\d{1,2})?\b/g) || []))];
  if (icdMatches.length) {
    $('pIcd').value = icdMatches.join(', ');
    found.push('ICD-10');
  }

  // 4. E-Reçete No yakala
  const erM = raw.match(/(?:e[\-\s]?re[cç]ete(?:\s*no)?|re[cç]ete\s*no)\s*[:#\-]?\s*([A-Z0-9]{5,12})/i);
  if (erM) {
    $('pEreceteNo').value = erM[1].toUpperCase();
    found.push('E-Reçete No');
  }

  if (showFeedback) {
    message('pMsg', found.length ? ('Yerel tarama tamamlandı: ' + found.join(', ') + ' yakalandı.') : 'Metinde standart T.C./Tarih/ICD bulunamadı; AI ile Ayrıştır deneyebilirsiniz.', found.length ? 'success' : 'info');
  }
}

async function polkSave() {
  const cid = val('pCompany');
  const co = companies.find(c => String(c.id) === cid) || { id: '', name: '' };
  const name = val('pName');
  const date = val('pDate');
  if (!cid || !name || !date) return message('pMsg', 'İşyeri, Adı Soyadı ve Tarih zorunludur.', 'error');

  const vitParts = [];
  if (val('pBpSys') || val('pBpDia')) vitParts.push('TA:' + (val('pBpSys')||'-') + '/' + (val('pBpDia')||'-'));
  if (val('pPulse')) vitParts.push('Nb:' + val('pPulse'));
  if (val('pTemp')) vitParts.push('At:' + val('pTemp'));
  if (val('pSpo2Ks')) vitParts.push('SpO2/KŞ:' + val('pSpo2Ks'));

  const diagFull = [val('pIcd'), val('pDiagnosis')].filter(Boolean).join(' — ');
  const entry = {
    sourceRef: '',
    companyId: co.id, companyName: co.name,
    date: date, time: val('pTime') || polkNowTime(),
    tc: val('pTc').replace(/\D/g, ''), name: name, job: val('pJob'),
    type: val('pType') || 'Poliklinik',
    vitals: vitParts.join(' | '),
    complaint: val('pComplaint'),
    diagnosis: diagFull,
    meds: val('pMeds'),
    ereceteNo: val('pEreceteNo'),
    outcome: val('pOutcome'),
    doctorName: getDoctorInfo().doctorName
  };

  const btn = $('btnPolkSave');
  btn.disabled = true;
  message('pMsg', 'Protokol defterine kaydediliyor...', 'info');
  try {
    const r = await callGas('savePoliklinikEntry', entry);
    polkClearAll();
    message('pMsg', '✓ Protokol No: ' + r.protocolNo + ' — ' + r.message, 'success');
  } catch (err) {
    message('pMsg', 'Hata: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

function polkToSevk() {
  const cid = val('pCompany'), tc = val('pTc'), name = val('pName');
  setMode('sevk');
  if (cid) { $('sCompany').value = cid; syncCompanySearchUi(); }
  $('sTc').value = tc; $('sName').value = name; $('sJob').value = val('pJob');
  $('sBpSys').value = val('pBpSys'); $('sBpDia').value = val('pBpDia');
  $('sPulse').value = val('pPulse'); $('sTemp').value = val('pTemp');
  $('sReason').value = 'Poliklinik / Yakınma';
  $('sClinical').value = [val('pComplaint'), val('pMeds') ? ('Yapılan: ' + val('pMeds')) : ''].filter(Boolean).join(' ');
  $('sQuestion').value = [val('pIcd'), val('pDiagnosis')].filter(Boolean).join(' - ') + ' ön tanısı ile ileri değerlendirme ve tedavi düzenlenmesi rica olunur.';
  message('sMsg', 'Poliklinik kaydı sevk formuna aktarıldı.', 'info');
}

/* OTOMATİK BİRLEŞİK PROTOKOL KAYIT KÖPRÜLERİ (SESSİZ ARKA PLAN) */
function autoLogPoliklinikFromEk2(rec, reportId) {
  try {
    const ex = rec.examination || {}, h = rec.personalAndWorkHistory || {};
    const vit = [ex.bpSys ? ('TA:' + ex.bpSys + '/' + (ex.bpDia||'')) : '', ex.pulse ? ('Nb:' + ex.pulse) : '', ex.bmi ? ('BKİ:' + ex.bmi) : ''].filter(Boolean).join(' | ');
    const types = String(ex.conclusionType || '').split('+').filter(Boolean);
    const outTxt = types.includes('2') ? 'Şartlı Elverişli' : (types.includes('1') ? 'Çalışmaya Elverişli' : 'Değerlendirildi');
    callGas('savePoliklinikEntry', {
      sourceRef: 'EK2_' + reportId,
      companyId: rec.company.id, companyName: rec.company.name,
      date: ex.examDate || todayIsoLocal(), time: polkNowTime(),
      tc: rec.employee.tc, name: rec.employee.name,
      job: [rec.employee.occupation, h.department].filter(Boolean).join(' / '),
      type: ex.examType || 'Periyodik',
      vitals: vit,
      complaint: 'EK-2 Sağlık Gözetimi Muayenesi',
      diagnosis: h.chronicDiseases && h.chronicDiseases !== CHRONIC_TEMPLATE ? h.chronicDiseases.slice(0, 120) : 'Özellik yok',
      meds: ex.conclusionNote || (ex.conclusionConditions || []).join(', '),
      ereceteNo: '', outcome: outTxt,
      doctorName: (rec.reportMetadata && rec.reportMetadata.doctor && rec.reportMetadata.doctor.doctorName) || getDoctorInfo().doctorName
    }).catch(() => {});
  } catch (e) {}
}

function autoLogPoliklinikFromRet(rec, id) {
  try {
    const decMap = { no_objection: 'Sakınca Yok', restricted: 'Kısıtlama ile Uygun', further: 'İleri Değerlendirme' };
    const vit = [rec.bpSys ? ('TA:' + rec.bpSys + '/' + (rec.bpDia||'')) : '', rec.pulse ? ('Nb:' + rec.pulse) : ''].filter(Boolean).join(' | ');
    callGas('savePoliklinikEntry', {
      sourceRef: 'RET_' + id,
      companyId: rec.company.id, companyName: rec.company.name,
      date: rec.examDate || todayIsoLocal(), time: polkNowTime(),
      tc: rec.employee.tc, name: rec.employee.name, job: rec.job || '',
      type: 'İşe Dönüş', vitals: vit,
      complaint: rec.history || 'İşe dönüş değerlendirmesi',
      diagnosis: rec.diagnosis || '',
      meds: [rec.treatment, rec.restrictions].filter(Boolean).join(' | '),
      ereceteNo: '', outcome: decMap[rec.decision] || 'İşe Dönüş',
      doctorName: (rec.doctor && rec.doctor.name) || getDoctorInfo().doctorName
    }).catch(() => {});
  } catch (e) {}
}

function autoLogPoliklinikFromFl(rec, id) {
  try {
    callGas('savePoliklinikEntry', {
      sourceRef: 'FL_' + id,
      companyId: rec.company.id, companyName: rec.company.name,
      date: rec.examDate || todayIsoLocal(), time: polkNowTime(),
      tc: rec.employee.tc, name: rec.employee.name, job: 'Forklift / Sürücü',
      type: 'Forklift / Sürücü', vitals: '',
      complaint: 'EK-1 Sürücü / Operatör Muayenesi',
      diagnosis: rec.diagnosis || '',
      meds: rec.restrictionCodes ? ('Kısıtlama: ' + rec.restrictionCodes) : '',
      ereceteNo: '', outcome: rec.decision === 'refer' ? 'Uzman Sevk' : 'Sürücü Olabilir',
      doctorName: rec.doctorName || getDoctorInfo().doctorName
    }).catch(() => {});
  } catch (e) {}
}

function autoLogPoliklinikFromKaza(rec, id) {
  try {
    callGas('savePoliklinikEntry', {
      sourceRef: 'KZ_' + id,
      companyId: rec.company.id, companyName: rec.company.name,
      date: rec.examDate || todayIsoLocal(), time: rec.eventTime || polkNowTime(),
      tc: rec.employee.tc, name: rec.employee.name, job: rec.employee.job || '',
      type: 'İş Kazası', vitals: '',
      complaint: [rec.place, rec.bodyPart].filter(Boolean).join(' — '),
      diagnosis: 'İş Kazası (' + (rec.bodyPart || '') + ')',
      meds: [rec.firstAid, rec.medical].filter(Boolean).join(' | ').slice(0, 180),
      ereceteNo: '', outcome: rec.hospital ? ('Sevk: ' + rec.hospital) : 'İlk Müdahale Yapıldı',
      doctorName: (rec.doctor && rec.doctor.doctorName) || getDoctorInfo().doctorName
    }).catch(() => {});
  } catch (e) {}
}

function autoLogPoliklinikFromSevk(rec, id) {
  try {
    const vit = [rec.bpSys ? ('TA:' + rec.bpSys + '/' + (rec.bpDia||'')) : '', rec.pulse ? ('Nb:' + rec.pulse) : ''].filter(Boolean).join(' | ');
    callGas('savePoliklinikEntry', {
      sourceRef: 'SV_' + id,
      companyId: rec.company.id, companyName: rec.company.name,
      date: rec.examDate || todayIsoLocal(), time: polkNowTime(),
      tc: rec.employee.tc, name: rec.employee.name, job: rec.employee.job || '',
      type: 'Sevk / Konsültasyon', vitals: vit,
      complaint: rec.clinical || '',
      diagnosis: rec.branch + ' Sevk',
      meds: rec.question || '',
      ereceteNo: '', outcome: 'Sevk (' + rec.branch + ')',
      doctorName: (rec.doctor && rec.doctor.doctorName) || getDoctorInfo().doctorName
    }).catch(() => {});
  } catch (e) {}
}

/* PROTOKOL DEFTERİ LİSTELEME, SİLME, PDF & EXCEL İNDİRME */
function polkSetRange(kind, silent) {
  const now = new Date();
  const toIso = d => d.getFullYear() + '-' + pad2(d.getMonth()+1) + '-' + pad2(d.getDate());
  $('pTo').value = toIso(now);
  if (kind === 'month') $('pFrom').value = now.getFullYear() + '-' + pad2(now.getMonth()+1) + '-01';
  else if (kind === 'quarter') { const d = new Date(now); d.setMonth(d.getMonth() - 3); $('pFrom').value = toIso(d); }
  else if (kind === 'year') $('pFrom').value = now.getFullYear() + '-01-01';
  else { $('pFrom').value = ''; $('pTo').value = ''; }
  if (!silent) polkLoadLedger();
}

async function polkLoadLedger() {
  const cid = val('pCompany');
  message('pLedgerMsg', 'Protokol defteri yükleniyor...', 'info');
  try {
    const res = await callGas('listPoliklinikLedger', {
      companyId: cid,
      from: val('pFrom'),
      to: val('pTo'),
      typeFilter: val('pFilterType'),
      query: val('pFilterQ')
    });
    polkLedgerRows = (res && res.rows) || [];
    polkLedgerStats = (res && res.stats) || {};
    renderPolkLedger();
    message('pLedgerMsg', polkLedgerRows.length ? (polkLedgerRows.length + ' protokol kaydı listelendi.') : 'Seçili filtrede kayıt bulunamadı.', polkLedgerRows.length ? 'success' : 'info');
  } catch (err) {
    message('pLedgerMsg', 'Hata: ' + err.message, 'error');
  }
}

function renderPolkLedger() {
  const s = polkLedgerStats;
  const sb = $('pStatsBar');
  if (polkLedgerRows.length) {
    sb.style.display = 'flex';
    sb.innerHTML =
      '<b>Toplam: ' + (s.total || polkLedgerRows.length) + '</b>' +
      ' · Poliklinik/Revir: <b>' + (s.poliklinik || 0) + '</b>' +
      ' · İşe Giriş/Periyodik: <b>' + (s.ek2 || 0) + '</b>' +
      ' · İşe Dönüş: <b>' + (s.iseDonus || 0) + '</b>' +
      ' · Forklift: <b>' + (s.forklift || 0) + '</b>' +
      ' · İş Kazası: <b>' + (s.kaza || 0) + '</b>' +
      ' · Sevk: <b>' + (s.sevk || 0) + '</b>';
  } else {
    sb.style.display = 'none';
  }

  if (!polkLedgerRows.length) {
    $('pLedgerTable').innerHTML = '<div class="note" style="padding:14px">Kayıt yok.</div>';
    return;
  }

  let h = '<table class="e3-table"><thead><tr><th class="sticky-col">Protokol</th><th>Tarih / Saat</th><th>Ad Soyad</th><th>T.C.</th><th>Görev</th><th>Tür</th><th>Vital / Şikayet</th><th>Tanı (ICD)</th><th>Müdahale / İlaç</th><th>Sonuç</th><th></th></tr></thead><tbody>';
  polkLedgerRows.forEach(r => {
    const comp = [r.vitals, r.complaint].filter(Boolean).join(' · ');
    const meds = [r.meds, r.ereceteNo ? ('E-Reçete:' + r.ereceteNo) : ''].filter(Boolean).join(' · ');
    h += '<tr>' +
      '<td class="sticky-col"><b>' + escHtml(r.protocolNo) + '</b></td>' +
      '<td>' + escHtml(formatDateTr(r.date) + (r.time ? ' ' + r.time : '')) + '</td>' +
      '<td><b>' + escHtml(r.name) + '</b></td>' +
      '<td>' + escHtml(r.tc) + '</td>' +
      '<td>' + escHtml(r.job) + '</td>' +
      '<td><span class="badge-new">' + escHtml(r.type) + '</span></td>' +
      '<td style="max-width:210px;white-space:normal">' + escHtml(comp) + '</td>' +
      '<td style="max-width:170px;white-space:normal">' + escHtml(r.diagnosis) + '</td>' +
      '<td style="max-width:220px;white-space:normal">' + escHtml(meds) + '</td>' +
      '<td>' + escHtml(r.outcome) + '</td>' +
      '<td><button type="button" class="danger-btn" style="padding:3px 7px;font-size:11px" onclick="confirmAction(this, ()=>polkDeleteRow(\'' + escHtml(r.id) + '\'))">Sil</button></td></tr>';
  });
  $('pLedgerTable').innerHTML = h + '</tbody></table>';
}

async function polkDeleteRow(id) {
  try {
    await callGas('deletePoliklinikEntry', id);
    polkLoadLedger();
  } catch (err) { message('pLedgerMsg', 'Silme hatası: ' + err.message, 'error'); }
}

/* YATAY A4 RESMİ POLİKLİNİK DEFTERİ PDF ÜRETİCİ (ÇOK SAYFALI, KAŞELİ/İMZALI, KVKK SEÇENEKLİ) */
const EMPLOYER_SAFE_OUTCOMES_ = [
  'İlaç / Öneri ile Gönderildi',
  'Revirde İzlem / Müdahale Yapıldı',
  'Hastaneye Sevk Edildi',
  'İstirahat Önerildi',
  'Çalışmaya Elverişli',
  'Şartlı Elverişli',
  'Kısıtlama / Şartlı Elverişli',
  'Sakınca Yok',
  'Kısıtlama ile Uygun',
  'İleri Değerlendirme',
  'Sürücü Olabilir',
  'Uzman Sevk',
  'İlk Müdahale Yapıldı',
  'Değerlendirildi',
  'Tamamlandı'
];
function sanitizeEmployerOutcome(raw) {
  const s = String(raw || '').trim();
  if (!s) return 'Tamamlandı';
  if (EMPLOYER_SAFE_OUTCOMES_.includes(s)) return s;
  if (/^Sevk\b/i.test(s)) return 'Hastaneye Sevk Edildi';
  return 'Klinik Değerlendirme Yapıldı (KVKK Gizli)';
}

async function polkDownloadPdf(mode) {
  if (!polkLedgerRows.length) return message('pLedgerMsg', 'Önce "Defteri Getir" ile en az 1 kayıt listeleyiniz.', 'error');
  const win = openPreviewTab();
  message('pLedgerMsg', 'Yatay A4 Poliklinik Defteri PDF hazırlanıyor...', 'info');

  try {
    if (!ek3FontB64) ek3FontB64 = pdfAssets ? pdfAssets.fontB64 : await getCachedAsset('font_tr', 'getPdfFontData');
    const pdfDoc = await PDFLib.PDFDocument.create();
    pdfDoc.registerFontkit(fontkit);
    const font = await pdfDoc.embedFont(b64ToBytes(ek3FontB64), { subset: true });

    const W = 841.89, H = 595.28; // Yatay A4
    const marginX = 36, usableW = W - marginX * 2;
    const isEmployer = (mode === 'employer');
    const cid = val('pCompany');
    const co = companies.find(c => String(c.id) === cid);
    const coName = co ? (co.name + (co.sgk ? ' (SGK: ' + co.sgk + ')' : '')) : 'Tüm İşyerleri';
    const rangeTxt = (val('pFrom') || val('pTo')) ? (formatDateTr(val('pFrom')||'...') + ' – ' + formatDateTr(val('pTo')||'...')) : 'Tüm Tarihler';
    const doc = getDoctorInfo();

    const cols = isEmployer ? [
      { key:'protocolNo', title:'Protokol', w:72 },
      { key:'date', title:'Tarih', w:72 },
      { key:'name', title:'Çalışan Adı Soyadı', w:155 },
      { key:'job', title:'Görevi / Bölümü', w:135 },
      { key:'type', title:'İşlem / Muayene Türü', w:130 },
      { key:'outcome', title:'Sonuç / Durum (KVKK Gizli)', w:206 }
    ] : [
      { key:'protocolNo', title:'Protokol', w:58 },
      { key:'date', title:'Tarih/Saat', w:64 },
      { key:'person', title:'Ad Soyad / T.C.', w:112 },
      { key:'job', title:'Görev', w:72 },
      { key:'type', title:'Tür', w:68 },
      { key:'comp', title:'Vital / Şikayet / Bulgu', w:140 },
      { key:'diagnosis', title:'Tanı (ICD-10)', w:106 },
      { key:'meds', title:'Müdahale / İlaç / Sonuç', w:150 }
    ];

    const pages = [];
    let page = null, y = 0;

    function newPage(isFirst) {
      page = pdfDoc.addPage([W, H]);
      pages.push(page);
      // Başlık şeridi
      drawPdfBox(page, marginX, 24, usableW, isFirst ? 40 : 26, H, PDFLib.rgb(0.06, 0.24, 0.39), PDFLib.rgb(0.06, 0.24, 0.39));
      const title = isEmployer
        ? 'İŞYERİ SAĞLIK BİRİMİ FAALİYET VE PROTOKOL ÖZETİ (İŞVEREN / KURUL NÜSHASI)'
        : 'İŞYERİ HEKİMLİĞİ POLİKLİNİK VE PROTOKOL DEFTERİ (HEKİM / DENETİM NÜSHASI)';
      page.drawText(sanitizeForFont(font, title), { x: marginX + 10, y: H - 41, size: isFirst ? 11.5 : 9.5, font, color: PDFLib.rgb(1,1,1) });
      if (isFirst) {
        const sub = 'İşyeri: ' + coName + '   |   Dönem: ' + rangeTxt + '   |   Toplam Kayıt: ' + polkLedgerRows.length;
        page.drawText(sanitizeForFont(font, sub), { x: marginX + 10, y: H - 56, size: 8.2, font, color: PDFLib.rgb(0.84, 0.90, 0.96) });
        y = 70;
        if (isEmployer) {
          const s = polkLedgerStats;
          const stTxt = 'Dönem İstatistiği ->  Poliklinik/Revir: ' + (s.poliklinik||0) + '   |   İşe Giriş/Periyodik: ' + (s.ek2||0) + '   |   İşe Dönüş: ' + (s.iseDonus||0) + '   |   Forklift: ' + (s.forklift||0) + '   |   İş Kazası: ' + (s.kaza||0) + '   |   Sevk: ' + (s.sevk||0);
          drawPdfBox(page, marginX, y, usableW, 20, H, PDFLib.rgb(0.94, 0.98, 0.95), PDFLib.rgb(0.73, 0.89, 0.78));
          page.drawText(sanitizeForFont(font, stTxt), { x: marginX + 8, y: H - y - 13, size: 8.2, font, color: PDFLib.rgb(0.08, 0.32, 0.18) });
          y += 24;
        }
      } else {
        y = 54;
      }

      // Tablo başlık satırı
      let cx = marginX;
      cols.forEach(c => {
        drawPdfBox(page, cx, y, c.w, 18, H, PDFLib.rgb(0.91, 0.94, 0.97), PDFLib.rgb(0.74, 0.80, 0.86));
        page.drawText(sanitizeForFont(font, c.title), { x: cx + 4, y: H - y - 12, size: 7.8, font, color: PDFLib.rgb(0.06, 0.24, 0.39) });
        cx += c.w;
      });
      y += 18;
    }

    newPage(true);

    const maxBodyY = H - 72;
    polkLedgerRows.forEach((r, rowIdx) => {
      const vals = isEmployer ? {
        protocolNo: r.protocolNo,
        date: formatDateTr(r.date),
        name: r.name,
        job: r.job || '—',
        type: r.type,
        outcome: sanitizeEmployerOutcome(r.outcome)
      } : {
        protocolNo: r.protocolNo,
        date: formatDateTr(r.date) + (r.time ? ' ' + r.time : ''),
        person: [r.name, r.tc].filter(Boolean).join(' / '),
        job: r.job || '—',
        type: r.type,
        comp: [r.vitals, r.complaint].filter(Boolean).join(' · ') || '—',
        diagnosis: r.diagnosis || '—',
        meds: [r.meds, r.ereceteNo ? ('Reç:' + r.ereceteNo) : '', r.outcome].filter(Boolean).join(' | ')
      };

      const wrappedCols = cols.map(c => wrapText(font, sanitizeForFont(font, vals[c.key] || ''), c.w - 7, 7.4).slice(0, 4));
      const maxLines = Math.max(1, ...wrappedCols.map(ls => ls.length));
      const rowH = Math.max(18, maxLines * 9.5 + 7);

      if (y + rowH > maxBodyY) newPage(false);

      const bg = rowIdx % 2 === 1 ? PDFLib.rgb(0.985, 0.99, 0.996) : null;
      let cx = marginX;
      cols.forEach((c, ci) => {
        drawPdfBox(page, cx, y, c.w, rowH, H, bg, PDFLib.rgb(0.84, 0.88, 0.92));
        wrappedCols[ci].forEach((line, li) => {
          page.drawText(line, { x: cx + 3.5, y: H - (y + 10.5 + li * 9.5), size: 7.4, font, color: PDFLib.rgb(0.10, 0.14, 0.20) });
        });
        cx += c.w;
      });
      y += rowH;
    });

    // Alt bilgi + Kaşe & İmza her sayfaya
    for (let pi = 0; pi < pages.length; pi++) {
      const pg = pages[pi];
      const fy = H - 58;
      pg.drawLine({ start: { x: marginX, y: H - fy }, end: { x: W - marginX, y: H - fy }, thickness: 0.6, color: PDFLib.rgb(0.75, 0.80, 0.86) });
      pg.drawText(sanitizeForFont(font, 'İşyeri Hekimi: ' + (doc.doctorName || '—') + (doc.diplomaInfo ? ('  |  Diploma: ' + doc.diplomaInfo) : '') + (doc.workplaceCertInfo ? ('  |  İH Belge: ' + doc.workplaceCertInfo) : '')), { x: marginX, y: H - fy - 14, size: 7.8, font, color: PDFLib.rgb(0.25, 0.30, 0.38) });
      pg.drawText(sanitizeForFont(font, 'Düzenleme: ' + formatDateTr(todayIsoLocal()) + '   |   Sayfa ' + (pi + 1) + ' / ' + pages.length), { x: marginX, y: H - fy - 27, size: 7.5, font, color: PDFLib.rgb(0.42, 0.48, 0.56) });
      await drawStampAndSignature(pdfDoc, pg, H, {
        checkId: 'pStamp',
        stamp: { x: W - marginX - 115, top: fy + 4, w: 100, h: 38 },
        sign:  { x: W - marginX - 88,  top: fy + 5, w: 58,  h: 40 }
      });
    }

    const bytes = await pdfDoc.save();
    showPdfInTab(bytes, 'pLedgerPdfPreview', win);
    message('pLedgerMsg', 'Yatay A4 PDF Defter (' + pages.length + ' sayfa) yeni sekmede açıldı.', 'success');
  } catch (err) {
    if (win && !win.closed) win.close();
    message('pLedgerMsg', 'PDF hatası: ' + err.message, 'error');
  }
}

function polkDownloadExcel() {
  if (!window.XLSX) return showToast('Excel kütüphanesi henüz yüklenmedi.');
  if (!polkLedgerRows.length) return message('pLedgerMsg', 'Önce "Defteri Getir" ile kayıtları listeleyiniz.', 'error');

  const wb = XLSX.utils.book_new();
  const data = [[
    'Protokol No', 'Tarih', 'Saat', 'İşyeri', 'T.C. Kimlik No', 'Adı Soyadı', 'Görev / Bölüm',
    'Başvuru Türü', 'Vitaller', 'Şikayet / Bulgu', 'Tanı / ICD', 'Müdahale / İlaçlar', 'E-Reçete No', 'Sonuç', 'Hekim'
  ]].concat(polkLedgerRows.map(r => [
    r.protocolNo, formatDateTr(r.date), r.time, r.companyName, r.tc, r.name, r.job,
    r.type, r.vitals, r.complaint, r.diagnosis, r.meds, r.ereceteNo, r.outcome, r.doctorName
  ]));
  const ws1 = XLSX.utils.aoa_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws1, 'PROTOKOL_DEFTERI');

  const s = polkLedgerStats;
  const statsSheet = [
    ['YILLIK / DÖNEMSEL SAĞLIK GÖZETİMİ İSTATİSTİK ÖZETİ', ''],
    ['Dönem', (val('pFrom') || 'Başlangıç') + ' - ' + (val('pTo') || 'Bugün')],
    ['Toplam Kayıt', s.total || polkLedgerRows.length],
    ['Poliklinik / Revir Başvurusu', s.poliklinik || 0],
    ['İşe Giriş / Periyodik (EK-2)', s.ek2 || 0],
    ['İşe Dönüş Muayenesi', s.iseDonus || 0],
    ['Forklift / Sürücü Olur (EK-1)', s.forklift || 0],
    ['İş Kazası Tutanağı', s.kaza || 0],
    ['Hastane Sevk / Konsültasyon', s.sevk || 0]
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(statsSheet);
  XLSX.utils.book_append_sheet(wb, ws2, 'YILLIK_OZET_ISTATISTIK');

  const fname = 'POLIKLINIK_PROTOKOL_DEFTERI_' + todayIsoLocal() + '.xlsx';
  XLSX.writeFile(wb, fname);
  message('pLedgerMsg', fname + ' indirildi.', 'success');
}

window.addEventListener('DOMContentLoaded', () => {
  bindInstantPersonSearchTo('pTc', 'pTcDd', 'pCompany', polkSearch);
});



/* ===== v19: KARARLILIK, HIZ, KVKK KALKANI, ICD-10 (100+), ÇİFT REÇETE KODU & KAYITSIZ PERSONEL ===== */

function pdfWarnSuffix(warnings) {
  if (!warnings || !warnings.length) return '';
  return ' ⚠️ Dikkat: Kutu genişliğine sığmadığı için kısaltılan alan(lar): ' + warnings.join(', ') + '.';
}

async function callGasRetry(name) {
  const args = Array.prototype.slice.call(arguments, 1);
  try {
    return await callGas.apply(null, [name].concat(args));
  } catch (err) {
    await new Promise(r => setTimeout(r, 1500));
    return await callGas.apply(null, [name].concat(args));
  }
}

/* RESMİ T.C. KİMLİK ALGORİTMASI (Yabancı 99... kimlikleri engellemez) */
function isValidTrTc(tc) {
  const s = String(tc || '').replace(/\D/g, '');
  if (!/^\d{11}$/.test(s) || s[0] === '0') return false;
  if (s.startsWith('99')) return true; // Yabancı kimlik no muaf
  const d = s.split('').map(Number);
  const odd = d[0] + d[2] + d[4] + d[6] + d[8];
  const even = d[1] + d[3] + d[5] + d[7];
  const d10 = ((odd * 7) - even) % 10;
  const d10Norm = d10 < 0 ? d10 + 10 : d10;
  const d11 = (d.slice(0, 10).reduce((a, b) => a + b, 0)) % 10;
  return d[9] === d10Norm && d[10] === d11;
}

/* EK-2 KLİNİK UYARILARINA T.C. ALGORİTMA KONTROLÜ EKLE */
(function hookEk2AlertsV19() {
  const orig = window.updateClinicalAlerts;
  if (typeof orig !== 'function') return;
  window.updateClinicalAlerts = function() {
    orig.apply(this, arguments);
    const host = $('clinicalAlerts');
    if (!host) return;
    const tc = val('tc');
    if (/^\d{11}$/.test(tc) && !isValidTrTc(tc)) {
      const div = document.createElement('div');
      div.className = 'al-item warn';
      div.textContent = '⚠️ T.C. Kimlik No sağlama algoritması uyuşmuyor (yazım hatası olabilir; yabancı uyruklu kimlikse yoksayabilirsiniz).';
      host.prepend(div);
      host.classList.add('show');
    }
  };
})();

/* EK-3 KVKK KELİME KALKANI & T.C. ALGORİTMA UYARISI */
const KVKK_FORBIDDEN_WORDS = [
  'tansiyon', 'hipertansiyon', 'diyabet', 'şeker hastalığı', 'seker hastaligi', 'fıtık', 'fitik',
  'disk hernisi', 'depresyon', 'anksiyete', 'panik atak', 'astım', 'astim', 'koah', 'epilepsi',
  'kanser', 'tümör', 'hepatit', 'ameliyat', 'operasyon', 'ilaç', 'ilac', 'tablet', 'kapsül',
  'amlodipin', 'metformin', 'insülin', 'insulin', 'stent', 'anjiyo', 'tomografi', 'mr sonucu',
  '1x1', '2x1', '3x1', '500 mg', '100 mg', '50 mg', '10 mg', '5 mg'
];

function detectKvkkTerms(text) {
  const low = String(text || '').toLocaleLowerCase('tr');
  if (!low) return [];
  const hits = [];
  KVKK_FORBIDDEN_WORDS.forEach(w => {
    if (low.indexOf(w) !== -1) hits.push(w);
  });
  return [...new Set(hits)];
}

(function hookE3AlertsV19() {
  const orig = window.updateE3ClinicalAlerts;
  if (typeof orig !== 'function') return;
  window.updateE3ClinicalAlerts = function() {
    orig.apply(this, arguments);
    const host = $('e3ClinicalAlerts');
    if (!host) return;
    const kvkkHits = detectKvkkTerms(val('e3Expl'));
    if (kvkkHits.length) {
      const div = document.createElement('div');
      div.className = 'al-item crit';
      div.textContent = '🚨 KVKK UYARISI: İşverene gidecek EK-3 açıklamasında tıbbi tanı veya ilaç ifadesi tespit edildi (' + kvkkHits.slice(0, 4).join(', ') + '). Lütfen tanı/ilaç adlarını kaldırınız!';
      host.prepend(div);
      host.classList.add('show');
    }
    const tc = val('e3Tc');
    if (/^\d{11}$/.test(tc) && !isValidTrTc(tc)) {
      const div = document.createElement('div');
      div.className = 'al-item warn';
      div.textContent = '⚠️ Girilen T.C. Kimlik No sağlama algoritması ile uyuşmuyor (yazım hatası olabilir).';
      host.appendChild(div);
      host.classList.add('show');
    }
  };
})();

/* GÜNLÜK SIRA -> SÜRESİ DOLACAKLAR EXCEL ÇIKTISI */
function downloadQueueDueExcel() {
  if (!window.XLSX) return showToast('Excel kütüphanesi henüz yüklenmedi.');
  const cid = val('company');
  if (!cid || !queueCacheRows.length) return showToast('Önce işyeri seçip Günlük Sıra listesini açınız.');
  const hz = companyHazards[cid] || 'tehlikeli';
  const co = companies.find(c => String(c.id) === cid);
  const dueRows = queueCacheRows
    .filter(x => x.status !== 'passive')
    .map(x => ({ ...x, st: calcPeriodicStatus(x.lastDate, hz, x) }))
    .filter(x => x.st.due);
  if (!dueRows.length) return showToast('Bu işyerinde periyodik muayene süresi geçmiş veya yaklaşan personel bulunmamaktadır.');

  const data = [['İşyeri', 'T.C. Kimlik No', 'Adı Soyadı', 'Görevi', 'Son Muayene Tarihi', 'Durum / Sonraki Muayene', '18 Yaş Altı', 'Özel Kontrol', 'Risk Notu']]
    .concat(dueRows.map(x => [
      co ? co.name : cid, x.tc, x.name, x.occupation || '',
      x.lastDate ? formatDateTr(x.lastDate) : 'Kayıt Yok', x.st.text,
      x.st.isUnder18 ? 'Evet (6 Ay)' : '',
      x.customNextDate ? formatDateTr(x.customNextDate) : '',
      x.riskNote || ''
    ]));
  const ws = XLSX.utils.aoa_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'PERIYODIK_MUAYENE_LISTESI');
  XLSX.writeFile(wb, 'PERIYODIK_MUAYENE_TAKIP_' + todayIsoLocal() + '.xlsx');
}

/* GÖMÜLÜ 105 ICD-10 HIZLI ARAMA LİSTESİ (İŞYERİ HEKİMLİĞİ & POLİKLİNİK) */
const ICD10_COMMON = [
  ['J06.9','Akut üst solunum yolu enfeksiyonu, tanımlanmamış'],
  ['J00','Akut nazofarenjit (soğuk algınlığı)'],
  ['J01.9','Akut sinüzit, tanımlanmamış'],
  ['J02.9','Akut farenjit, tanımlanmamış'],
  ['J03.9','Akut tonsillit, tanımlanmamış'],
  ['J04.0','Akut larenjit'],
  ['J11.1','Grip (diğer solunum belirtileri ile)'],
  ['J18.9','Pnömoni, tanımlanmamış'],
  ['J20.9','Akut bronşit, tanımlanmamış'],
  ['J30.4','Alerjik rinit, tanımlanmamış'],
  ['J32.9','Kronik sinüzit, tanımlanmamış'],
  ['J40','Bronşit, akut veya kronik olarak tanımlanmamış'],
  ['J44.9','Kronik obstrüktif akciğer hastalığı (KOAH)'],
  ['J45.9','Astım, tanımlanmamış'],
  ['I10','Esansiyel (primer) hipertansiyon'],
  ['I11.9','Hipertansif kalp hastalığı'],
  ['I20.9','Angina pektoris'],
  ['I25.9','Kronik iskemik kalp hastalığı'],
  ['I48','Atriyal fibrilasyon ve flutter'],
  ['I49.9','Kardiyak aritmi, tanımlanmamış'],
  ['I83.9','Alt ekstremite varisleri'],
  ['I84.9','Hemoroid, tanımlanmamış'],
  ['E10','İnsüline bağımlı diyabet (Tip 1 DM)'],
  ['E11','İnsüline bağımlı olmayan diyabet (Tip 2 DM)'],
  ['E03.9','Hipotiroidizm, tanımlanmamış'],
  ['E05.9','Hipertiroidizm / Tirotoksikoz'],
  ['E55.9','D vitamini eksikliği'],
  ['E66.9','Obezite, tanımlanmamış'],
  ['E78.5','Hiperlipidemi, tanımlanmamış'],
  ['D50.9','Demir eksikliği anemisi'],
  ['D51.9','B12 vitamini eksikliği anemisi'],
  ['M54.2','Servikalji (Boyun ağrısı)'],
  ['M54.4','Lumbago ile siyatik'],
  ['M54.5','Bel ağrısı (Lumbago)'],
  ['M54.6','Torasik omurga (Sırt) ağrısı'],
  ['M54.9','Dorsopalji (Sırt/Bel ağrısı)'],
  ['M50.2','Servikal disk hernisi'],
  ['M51.2','Lomber disk hernisi (Bel fıtığı)'],
  ['M75.1','Rotator manşet sendromu (Omuz)'],
  ['M77.1','Lateral epikondilit (Tenisçi dirseği)'],
  ['M79.1','Miyalji (Kas ağrısı)'],
  ['M79.7','Fibromiyalji'],
  ['M25.5','Eklem ağrısı (Artralji)'],
  ['M17.9','Diz osteoartriti (Gonartroz)'],
  ['G56.0','Karpal tünel sendromu'],
  ['G43.9','Migren, tanımlanmamış'],
  ['G44.2','Gerilim tipi baş ağrısı'],
  ['G40.9','Epilepsi, tanımlanmamış'],
  ['R51','Baş ağrısı'],
  ['R42','Baş dönmesi ve sersemlik (Vertigo)'],
  ['R05','Öksürük'],
  ['R06.0','Dispne (Nefes darlığı)'],
  ['R07.4','Göğüs ağrısı, tanımlanmamış'],
  ['R00.2','Çarpıntı (Palpitasyon)'],
  ['R10.4','Karın ağrısı, diğer ve tanımlanmamış'],
  ['R11','Bulantı ve kusma'],
  ['R50.9','Ateş, tanımlanmamış'],
  ['R53','Halsizlik ve yorgunluk'],
  ['K21.9','Gastroözofageal reflü hastalığı (GÖRH)'],
  ['K29.7','Gastrit, tanımlanmamış'],
  ['K30','Fonksiyonel dispepsi (Hazımsızlık)'],
  ['K52.9','Enfeksiyöz olmayan gastroenterit ve kolit'],
  ['A09','İshal ve gastroenterit (enfeksiyöz)'],
  ['K58.9','İrritabl bağırsak sendromu (İBS)'],
  ['K59.0','Kabızlık (Konstipasyon)'],
  ['K02.9','Diş çürüğü'],
  ['K08.8','Diş ağrısı'],
  ['N30.0','Akut sistit'],
  ['N39.0','İdrar yolu enfeksiyonu (İYE)'],
  ['N20.0','Böbrek taşı (Nefrolitiazis)'],
  ['N94.6','Dismenore, tanımlanmamış'],
  ['H10.9','Konjonktivit, tanımlanmamış'],
  ['H52.1','Miyopi'],
  ['H52.2','Astigmatizma'],
  ['H52.4','Presbiyopi'],
  ['H53.5','Renk görme eksikliği'],
  ['H60.9','Otitis eksterna (Dış kulak iltihabı)'],
  ['H66.9','Otitis media (Orta kulak iltihabı)'],
  ['H61.2','Buşon (Kulak kiri)'],
  ['H81.1','Benign paroksismal vertigo'],
  ['H90.3','Sensorinöral işitme kaybı, bilateral'],
  ['H91.9','İşitme kaybı, tanımlanmamış'],
  ['H93.1','Tinnitus (Kulak çınlaması)'],
  ['L20.9','Atopik dermatit'],
  ['L23.9','Alerjik kontakt dermatit'],
  ['L24.9','İrritan kontakt dermatit'],
  ['L30.9','Dermatit / Egzama, tanımlanmamış'],
  ['L50.9','Ürtiker, tanımlanmamış'],
  ['B35.3','Tinea pedis (Ayak mantarı)'],
  ['B00.1','Herpes simpleks (Uçuk)'],
  ['F41.9','Anksiyete bozukluğu, tanımlanmamış'],
  ['F32.9','Depresif nöbet, tanımlanmamış'],
  ['F51.0','Organik olmayan uykusuzluk (İnsomnia)'],
  ['T14.0','Yüzeyel yaralanma / Sıyrık'],
  ['T14.1','Açık yara / Kesi'],
  ['S61.0','El parmağı açık yarası'],
  ['S60.0','El parmağı ezilmesi / kontüzyonu'],
  ['S93.4','Ayak bileği burkulma ve gerilmesi'],
  ['T15.0','Korneada yabancı cisim'],
  ['T30.0','Yanık (vücut bölgesi tanımlanmamış)'],
  ['T78.4','Alerji, tanımlanmamış'],
  ['W19','Düşme (tanımlanmamış)'],
  ['Z00.0','Genel tıbbi muayene / Kontrol'],
  ['Z02.1','İşe giriş sağlık muayenesi'],
  ['Z10.0','Mesleki sağlık muayenesi (Periyodik)']
];

function initIcd10Datalist() {
  let dl = $('dl_icd10');
  if (!dl) {
    dl = document.createElement('datalist');
    dl.id = 'dl_icd10';
    document.body.appendChild(dl);
  }
  dl.innerHTML = ICD10_COMMON.map(([c, t]) => '<option value="' + escHtml(c + ' - ' + t) + '"></option>').join('');

  const pIcd = $('pIcd');
  if (pIcd && !pIcd.dataset.icdReady) {
    pIcd.dataset.icdReady = '1';
    pIcd.setAttribute('list', 'dl_icd10');
    pIcd.setAttribute('autocomplete', 'off');
    pIcd.addEventListener('change', () => {
      const m = /^([A-TV-Z]\d{2}(?:\.\d{1,2})?)\s*[-–—]\s*(.+)$/.exec(pIcd.value.trim());
      if (m) {
        pIcd.value = m[1];
        if (!val('pDiagnosis')) $('pDiagnosis').value = m[2].trim();
      }
    });
  }
}

function appendIcdToSevk(inp) {
  const v = String(inp.value || '').trim();
  if (!v) return;
  const q = $('sQuestion');
  if (q) {
    const cur = q.value.trim();
    q.value = cur ? (cur + ' (' + v + ')') : (v + ' ön tanısı ile ileri değerlendirme ve çalışma koşulları yönünden görüşünüz rica olunur.');
  }
  inp.value = '';
}

/* POLİKLİNİK v19: ÇİFT REÇETE KODU (DOCMMCU2 / 2T7PLV4) + KAYITSIZ PERSONEL YEREL YAKALAMA & ÇİFT KAYIT */
let polkPersonIsNew = false;

function setPolkNewEmpBox(isNew) {
  polkPersonIsNew = !!isNew;
  const box = $('pNewEmpBox');
  if (box) box.classList.toggle('open', polkPersonIsNew);
}

// Çift reçete kodunu ayıklayan yardımcı (DOCMMCU2 / 2T7PLV4 -> 2T7PLV4)
function extractSecondEreceteCode(raw) {
  const s = String(raw || '');
  // Öncelik 1: "KOD1 / KOD2" biçiminde taksimle ayrılmış 2 kod (2. kodu al!)
  const dual = s.match(/\b[A-Z0-9]{5,12}\s*\/\s*([A-Z0-9]{5,12})\b/i);
  if (dual && /[A-Z]/i.test(dual[1]) && /\d/.test(dual[1])) {
    return dual[1].toUpperCase();
  }
  // Öncelik 2: Tekil E-Reçete etiketi
  const single = s.match(/(?:e[\-\s]?re[cç]ete(?:\s*no)?|re[cç]ete\s*no)\s*[:#\-]?\s*([A-Z0-9]{5,12})/i);
  if (single) return single[1].toUpperCase();
  return '';
}

// Metinden kayıtsız personelin kimlik ve şirket bilgilerini yerel olarak çıkar (KVKK: dışarı çıkmaz)
function extractUnregisteredPersonLocal(raw, foundTc) {
  const out = { name: '', birthDate: '', gender: '', phone: '', companyId: '' };
  const s = String(raw || '');

  // 1. Kayıtlı şirket adlarından biri metinde geçiyorsa otomatik eşleştir
  const lowRaw = s.toLocaleLowerCase('tr');
  let bestCo = null;
  companies.forEach(c => {
    const cn = String(c.name || '').trim();
    if (cn.length >= 4) {
      const cnl = cn.toLocaleLowerCase('tr');
      if (lowRaw.indexOf(cnl) !== -1) {
        if (!bestCo || cnl.length > bestCo.name.length) bestCo = c;
      } else {
        // İlk iki kelime eşleşmesi (ör. "ABC Metal Sanayi..." -> "abc metal")
        const words = cnl.split(/\s+/).filter(w => w.length >= 3);
        if (words.length >= 2 && lowRaw.indexOf(words[0] + ' ' + words[1]) !== -1) {
          if (!bestCo) bestCo = c;
        }
      }
    }
  });
  if (bestCo) out.companyId = bestCo.id;

  // 2. Telefon
  const telM = s.match(/\b(0?5\d{2}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2})\b/);
  if (telM) {
    let tel = telM[1].replace(/\D/g, '');
    if (tel.length === 10) tel = '0' + tel;
    out.phone = tel;
  }

  // 3. Cinsiyet
  if (/\b(erkek|bay)\b/i.test(s) || /cinsiyet\s*[:\-]?\s*e\b/i.test(s)) out.gender = 'Erkek';
  else if (/\b(kadın|kadin|bayan)\b/i.test(s) || /cinsiyet\s*[:\-]?\s*k\b/i.test(s)) out.gender = 'Kadın';

  // 4. Doğum Tarihi (Etiketli veya 1940-2010 arası tarih)
  const dtLbl = s.match(/(?:do[gğ]um\s*tarihi|d\.?\s*tarihi|d\.?\s*t\.?)\s*[:\-]?\s*(\d{1,2}[.\/-]\d{1,2}[.\/-](?:19|20)\d{2})/i);
  if (dtLbl) {
    out.birthDate = toIsoDate(dtLbl[1]);
  } else {
    const allDates = s.match(/\b\d{1,2}[.\/-]\d{1,2}[.\/-](19\d{2}|200\d)\b/g) || [];
    if (allDates.length) out.birthDate = toIsoDate(allDates[0]);
  }

  // 5. Ad Soyad (Etiketli veya T.C.'nin hemen yanındaki 2-3 kelimelik isim)
  const nameLbl = s.match(/(?:hasta(?:\s*ad[ıi]\s*soyad[ıi])?|ad[ıi]\s*soyad[ıi]|ad\s*soyad)\s*[:\-]\s*([A-ZÇĞİÖŞÜa-zçğıöşü]+(?:\s+[A-ZÇĞİÖŞÜa-zçğıöşü]+){1,3})/i);
  if (nameLbl) {
    out.name = nameLbl[1].trim();
  } else if (foundTc) {
    const afterTc = s.match(new RegExp(foundTc + '\\s*[-–—:,|]?\\s*([A-ZÇĞİÖŞÜa-zçğıöşü]{2,}(?:\\s+[A-ZÇĞİÖŞÜa-zçğıöşü]{2,}){1,2})'));
    if (afterTc && !/^(re[cç]ete|tarih|protokol|doktor|dr\.?|hasta)/i.test(afterTc[1])) {
      out.name = afterTc[1].trim();
    }
  }
  return out;
}

/* pLocalParsePaste v19 override */
pLocalParsePaste = function(showFeedback) {
  const raw = val('pPasteRaw');
  if (!raw) return;
  const found = [];

  // 1. Çift E-Reçete Kodu (DOCMMCU2 / 2T7PLV4 -> 2T7PLV4)
  const erCode = extractSecondEreceteCode(raw);
  if (erCode) {
    $('pEreceteNo').value = erCode;
    found.push('E-Reçete: ' + erCode);
  }

  // 2. Muayene Tarihi (güncel yıl / 202x tarihleri)
  const dtMatches = raw.match(/\b(\d{1,2})[.\/-](\d{1,2})[.\/-](20[1-9]\d)\b/g) || [];
  if (dtMatches.length) {
    const iso = toIsoDate(dtMatches[0]);
    if (iso) { $('pDate').value = iso; found.push('Tarih'); }
  }

  // 3. ICD-10 kodları
  const icdMatches = [...new Set((raw.match(/\b[A-TV-Z]\d{2}(?:\.\d{1,2})?\b/g) || []))];
  if (icdMatches.length) {
    $('pIcd').value = icdMatches.join(', ');
    found.push('ICD-10');
  }

  // 4. 11 haneli T.C. yakala & veritabanı eşleştir
  const tcM = raw.match(/\b[1-9]\d{10}\b/);
  let matchedInDb = false;
  if (tcM) {
    $('pTc').value = tcM[0];
    found.push('T.C.');
    const hit = employeeDirectory.find(p => String(p.tc) === tcM[0]);
    if (hit) {
      matchedInDb = true;
      $('pCompany').value = hit.cid; syncCompanySearchUi();
      $('pName').value = hit.name || '';
      if (hit.occ) $('pJob').value = hit.occ;
      setPolkNewEmpBox(false);
      found.push('Kayıtlı Personel');
    }
  }

  // 5. Personel kayıtlı değilse yerel kimlik/şirket çıkarıcıyı çalıştır
  if (!matchedInDb) {
    const ext = extractUnregisteredPersonLocal(raw, tcM ? tcM[0] : '');
    if (ext.companyId && !val('pCompany')) { $('pCompany').value = ext.companyId; syncCompanySearchUi(); found.push('İşyeri'); }
    if (ext.name && !val('pName')) { $('pName').value = ext.name; found.push('Ad Soyad'); }
    if (ext.birthDate && !val('pBirth')) { $('pBirth').value = ext.birthDate; found.push('Doğum Tar.'); }
    if (ext.gender && !val('pGender')) { $('pGender').value = ext.gender; }
    if (ext.phone && !val('pPhone')) { $('pPhone').value = ext.phone; }
    if (tcM || ext.name) setPolkNewEmpBox(true);
  }

  if (showFeedback) {
    message('pMsg', found.length ? ('Yerel tarama tamamlandı: ' + found.join(', ') + '.') : 'Standart desen bulunamadı; AI ile Ayrıştır deneyebilirsiniz.', found.length ? 'success' : 'info');
  }
};

/* polkSearch v19 override: kayıtlı değilse pNewEmpBox aç */
const _origPolkSearch = polkSearch;
polkSearch = async function() {
  await _origPolkSearch();
  const tc = val('pTc').replace(/\D/g, '');
  const msgEl = $('pSearchMsg');
  if (msgEl && msgEl.textContent.indexOf('Kayıtlı değil') !== -1 && /^\d{11}$/.test(tc)) {
    setPolkNewEmpBox(true);
  } else if (msgEl && msgEl.classList.contains('success')) {
    setPolkNewEmpBox(false);
  }
};

/* polkClearAll v19 override */
const _origPolkClearAll = polkClearAll;
polkClearAll = function() {
  _origPolkClearAll();
  ['pBirth','pGender','pPhone'].forEach(id => { if ($(id)) $(id).value = ''; });
  setPolkNewEmpBox(false);
};

/* polkSave v19 override: kayıtsız personeli seçili şirkete de otomatik kaydet */
const _origPolkSave = polkSave;
polkSave = async function() {
  const cid = val('pCompany');
  const tc = val('pTc').replace(/\D/g, '');
  const name = val('pName');
  const autoSaveCb = $('pAutoSaveEmp');

  if (polkPersonIsNew && autoSaveCb && autoSaveCb.checked && cid && /^\d{11}$/.test(tc) && name) {
    const already = employeeDirectory.some(p => String(p.tc) === tc && String(p.cid) === cid);
    if (!already) {
      message('pMsg', '1/2 Yeni personel seçili işyerine kaydediliyor...', 'info');
      try {
        await callGas('saveEmployee', {
          tc, companyId: cid, name,
          birthDate: val('pBirth'), gender: val('pGender'), phone: val('pPhone'),
          address: '', education: '', occupation: val('pJob'), startDate: '',
          birthPlace: '', maritalStatus: '', childrenCount: '', department: '',
          firstAid: '', firstAidValidUntil: ''
        });
        employeeDirectory.push({ tc, cid, name, occ: val('pJob') });
        saveBootCache({ companies, doctor: getDoctorInfo(), hazards: companyHazards, directory: employeeDirectory });
        setPolkNewEmpBox(false);
      } catch (err) {
        return message('pMsg', 'Personel kayıt hatası: ' + err.message, 'error');
      }
    }
  }
  await _origPolkSave();
};

window.addEventListener('DOMContentLoaded', () => {
  initIcd10Datalist();
});



/* ===== v20: REÇETEM (recetem.enabiz.gov.tr) EĞİTİMLİ AYRIŞTIRICI + 3'LÜ OTOMATİK KAYIT ===== */
let polkCompanyIsNew = false;

function setPolkNewCoBox(isNew, suggestedName, suggestedSgk) {
  polkCompanyIsNew = !!isNew;
  const box = $('pNewCoBox');
  if (box) box.classList.toggle('open', polkCompanyIsNew);
  if (suggestedName && $('pNewCoName')) $('pNewCoName').value = suggestedName;
  if (suggestedSgk && $('pNewCoSgk')) $('pNewCoSgk').value = suggestedSgk;
}

// Reçetem yapışık etiketlerini isim sonundan temizle
function cleanRecetemName(s) {
  let out = String(s || '')
    .replace(/(?:Hasta\s*Bilgileri|Re[cç]ete\s*Alt\s*T[uü]r[uü]|Ayaktan\s*Re[cç]etesi|Takip\s*No|Protokol|Hekim\s*Bilgileri|Te[sş]his|Re[cç]ete\s*No).*$/i, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return out;
}

// Reçetem + Genel 3 kalıplı E-Reçete kodu çıkarıcı
extractSecondEreceteCode = function(raw) {
  const s = String(raw || '');
  // 1. Çift kod: DOCMMCU2 / 2T7PLV4 -> 2. kodu al
  const dual = s.match(/\b[A-Z0-9]{5,12}\s*\/\s*([A-Z0-9]{5,12})\b/i);
  if (dual && /[A-Z]/i.test(dual[1]) && /\d/.test(dual[1])) return dual[1].toUpperCase();
  // 2. Reçetem E-imza bekleniyor (K9PP7SIN)
  const par = s.match(/E-?imza\s+bekleniyor\s*\(\s*([A-Z0-9]{5,12})\s*\)/i);
  if (par) return par[1].toUpperCase();
  // 3. Reçetem Takip/Protokol: RR-20261210-K9PP7SIN veya RR 20261210 K9PP7SIN
  const rr = s.match(/\bRR[\s\-]20\d{6}[\s\-]([A-Z0-9]{5,12})\b/i);
  if (rr) return rr[1].toUpperCase();
  // 4. Standart etiket
  const single = s.match(/(?:e[\-\s]?re[cç]ete(?:\s*no)?|re[cç]ete\s*no)\s*[:#\-]?\s*([A-Z0-9]{5,12})/i);
  if (single) return single[1].toUpperCase();
  return '';
};

// Metinden şirket adını yakala (kayıtlı şirketlerle eşleştir, yoksa yeni şirket adı döndür)
function detectCompanyFromText(raw) {
  const s = String(raw || '');
  const lowRaw = s.toLocaleLowerCase('tr');

  // 1. Mevcut kayıtlı şirketlerde ara
  let bestCo = null;
  companies.forEach(c => {
    const cn = String(c.name || '').trim();
    if (cn.length >= 4) {
      const cnl = cn.toLocaleLowerCase('tr');
      if (lowRaw.indexOf(cnl) !== -1) {
        if (!bestCo || cnl.length > bestCo.name.length) bestCo = c;
      } else {
        const words = cnl.split(/\s+/).filter(w => w.length >= 3);
        if (words.length >= 2 && lowRaw.indexOf(words[0] + ' ' + words[1]) !== -1) {
          if (!bestCo) bestCo = c;
        }
      }
    }
  });
  if (bestCo) return { matchedId: bestCo.id, newName: '' };

  // 2. Etiketli yeni şirket: "Şirket: ...", "Firma: ...", "İşyeri: ..."
  const lblM = s.match(/(?:[sş]irket|firma|i[sş]yeri(?:\s*ad[ıi])?)\s*[:\-]\s*([^\r\n,;|]{3,80})/i);
  if (lblM) {
    const cand = lblM[1].trim();
    if (cand && !/^(yok|belirtilmedi|kocaeli|istanbul|isyeri\s*hekimi)/i.test(cand)) {
      return { matchedId: '', newName: cand };
    }
  }

  // 3. Tüzel kişilik ekiyle (Ltd. Şti. / A.Ş. / San. Tic.) geçen satır/ibare
  const corpM = s.match(/([A-ZÇĞİÖŞÜa-zçğıöşü0-9&\.\-\s]{3,60}\b(?:LTD\.?\s*[ŞS]T[İI]\.?|A\.?\s*[ŞS]\.?|SAN\.?\s*T[İI]C\.?|FABR[İI]KASI))\b/i);
  if (corpM) {
    return { matchedId: '', newName: corpM[1].replace(/\s{2,}/g, ' ').trim() };
  }

  return { matchedId: '', newName: '' };
}

// Reçetem formatına özel yerel kimlik + teşhis çıkarıcı
function extractRecetemLocal(raw) {
  const out = { tc: '', name: '', icd: '', diag: '', birthDate: '', gender: '', phone: '', companyId: '', newCompanyName: '' };
  const s = String(raw || '');

  // 1. T.C. / AD SOYAD (Reçetem: "31006737232 / FATİH MEHMET ORUÇ" veya "61747272860 / aaa bbbbbHasta Bilgileri")
  const tcSlash = s.match(/\b([1-9]\d{10})\s*\/\s*([^\r\n\t]{3,70})/);
  if (tcSlash) {
    out.tc = tcSlash[1];
    out.name = cleanRecetemName(tcSlash[2]);
  } else {
    const tcOnly = s.match(/\b([1-9]\d{10})\b/);
    if (tcOnly) {
      out.tc = tcOnly[1];
      const ext = extractUnregisteredPersonLocal(s, tcOnly[1]);
      out.name = cleanRecetemName(ext.name);
      out.birthDate = ext.birthDate;
      out.gender = ext.gender;
      out.phone = ext.phone;
    }
  }

  // Telefon / Cinsiyet / Doğum (ekstra)
  if (!out.phone) {
    const telM = s.match(/\b(0?5\d{2}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2})\b/);
    if (telM) { let t = telM[1].replace(/\D/g, ''); if (t.length === 10) t = '0' + t; out.phone = t; }
  }
  if (!out.gender) {
    if (/\b(erkek|bay)\b/i.test(s)) out.gender = 'Erkek';
    else if (/\b(kadın|kadin|bayan)\b/i.test(s)) out.gender = 'Kadın';
  }
  if (!out.birthDate) {
    const allDates = s.match(/\b\d{1,2}[.\/-]\d{1,2}[.\/-](19\d{2}|200\d)\b/g) || [];
    if (allDates.length) out.birthDate = toIsoDate(allDates[0]);
  }

  // 2. Reçetem Teşhis satırı: "M62.6 Kas zorlanması (muscular strain)"
  const icdLine = s.match(/\b([A-TV-Z]\d{2}(?:\.\d{1,2})?)\s+([^\r\n]{3,90})/);
  if (icdLine) {
    out.icd = icdLine[1];
    out.diag = icdLine[2].replace(/\([^)]*[a-z]{3,}[^)]*\)/gi, '').replace(/(?:İlaç\s*Adı|Doz\s*1).*$/i, '').trim();
  }

  // 3. Şirket tespiti
  const coHit = detectCompanyFromText(s);
  out.companyId = coHit.matchedId;
  out.newCompanyName = coHit.newName;

  return out;
}

/* pLocalParsePaste v20 override */
pLocalParsePaste = function(showFeedback) {
  const raw = val('pPasteRaw');
  if (!raw) return;
  const found = [];

  // 1. E-Reçete Kodu
  const erCode = extractSecondEreceteCode(raw);
  if (erCode) { $('pEreceteNo').value = erCode; found.push('E-Reçete: ' + erCode); }

  // 2. Muayene Tarihi
  const dtMatches = raw.match(/\b(\d{1,2})[.\/-](\d{1,2})[.\/-](20[1-9]\d)\b/g) || [];
  if (dtMatches.length) {
    const iso = toIsoDate(dtMatches[0]);
    if (iso) { $('pDate').value = iso; found.push('Tarih'); }
  }

  // 3. Reçetem Yerel Çıkarım (T.C., Ad Soyad, ICD, Tanı, Şirket)
  const ext = extractRecetemLocal(raw);
  if (ext.icd) { $('pIcd').value = ext.icd; found.push('ICD-10'); }
  if (ext.diag && !val('pDiagnosis')) { $('pDiagnosis').value = ext.diag; found.push('Tanı'); }

  let matchedInDb = false;
  if (ext.tc) {
    $('pTc').value = ext.tc;
    found.push('T.C.');
    const hit = employeeDirectory.find(p => String(p.tc) === ext.tc);
    if (hit) {
      matchedInDb = true;
      $('pCompany').value = hit.cid; syncCompanySearchUi();
      $('pName').value = hit.name || '';
      if (hit.occ) $('pJob').value = hit.occ;
      setPolkNewEmpBox(false);
      setPolkNewCoBox(false);
      found.push('Kayıtlı Personel');
    }
  }

  if (!matchedInDb) {
    if (ext.name) { $('pName').value = ext.name; found.push('Ad Soyad'); }
    if (ext.birthDate && !val('pBirth')) $('pBirth').value = ext.birthDate;
    if (ext.gender && !val('pGender')) $('pGender').value = ext.gender;
    if (ext.phone && !val('pPhone')) $('pPhone').value = ext.phone;
    if (ext.tc || ext.name) setPolkNewEmpBox(true);

    if (ext.companyId) {
      $('pCompany').value = ext.companyId; syncCompanySearchUi();
      setPolkNewCoBox(false);
      found.push('Kayıtlı İşyeri');
    } else if (ext.newCompanyName) {
      setPolkNewCoBox(true, ext.newCompanyName);
      found.push('Yeni İşyeri');
    }
  }

  if (showFeedback) {
    message('pMsg', found.length ? ('Yerel tarama tamamlandı: ' + found.join(', ') + '.') : 'Standart desen bulunamadı; AI ile Ayrıştır butonunu kullanabilirsiniz.', found.length ? 'success' : 'info');
  }
};

/* polkClearAll v20 override */
const _origPolkClearAllV19 = polkClearAll;
polkClearAll = function() {
  _origPolkClearAllV19();
  ['pNewCoName','pNewCoSgk'].forEach(id => { if ($(id)) $(id).value = ''; });
  if ($('pNewCoHazard')) $('pNewCoHazard').value = 'tehlikeli';
  setPolkNewCoBox(false);
};

/* polkSave v20 override: 3'LÜ ZİNCİR KAYIT (Yeni Şirket -> Yeni Personel -> Poliklinik Defteri) */
const _origPolkSaveV19 = polkSave;
polkSave = async function() {
  const autoCoCb = $('pAutoSaveCo');
  const newCoName = val('pNewCoName');

  // Adım 1: İşyeri seçilmemiş ama Yeni İşyeri kutusu dolu ve işaretliyse önce şirketi kaydet
  if (!val('pCompany') && polkCompanyIsNew && autoCoCb && autoCoCb.checked && newCoName) {
    message('pMsg', '1/3 Yeni işyeri SIRKETLER listesine ekleniyor...', 'info');
    try {
      const r = await callGas('addCompany', {
        name: newCoName,
        sgk: val('pNewCoSgk'),
        phone: '', email: '', address: ''
      });
      companies = await callGas('getCompanies');
      fillCompanySelects();
      const hz = val('pNewCoHazard') || 'tehlikeli';
      saveCompanyHazard(r.companyId, hz);
      $('pCompany').value = r.companyId;
      syncCompanySearchUi();
      setPolkNewCoBox(false);
    } catch (err) {
      return message('pMsg', 'Yeni işyeri kayıt hatası: ' + err.message, 'error');
    }
  }

  // Adım 2 & 3: Yeni Personel (v19) + Poliklinik Defteri (v18)
  await _origPolkSaveV19();
};



/* ===== v21: TÜRKÇE SADE TARİH/SAAT (GMT YOK) + 4 KATMANLI GARANTİLİ ÇİFT REÇETE KODU ===== */

function formatTimeTr(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return '';
  // Zaten HH:mm veya HH:mm:ss biçimindeyse
  const simple = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(s);
  if (simple) return pad2(simple[1]) + ':' + simple[2];
  // Google Sheets Date string ("Sat Dec 30 1899 16:52:00 GMT+0200 ...") içinden saati yakala
  const inStr = /\b(\d{1,2}):(\d{2}):\d{2}\b/.exec(s);
  if (inStr) return pad2(inStr[1]) + ':' + inStr[2];
  // ISO tarih-saat ("2026-12-10T16:52:00.000Z")
  const dt = new Date(s);
  if (!isNaN(dt.getTime())) {
    try {
      return dt.toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hour12: false });
    } catch (e) {
      return pad2(dt.getHours()) + ':' + pad2(dt.getMinutes());
    }
  }
  return '';
}

function formatDateTrClean(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return '';
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) return iso[3] + '.' + iso[2] + '.' + iso[1];
  const tr = /^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})/.exec(s);
  if (tr) return pad2(tr[1]) + '.' + pad2(tr[2]) + '.' + tr[3];
  const dt = new Date(s);
  if (!isNaN(dt.getTime())) {
    try {
      return dt.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch (e) {
      return pad2(dt.getDate()) + '.' + pad2(dt.getMonth()+1) + '.' + dt.getFullYear();
    }
  }
  return s.replace(/GMT.*$/i, '').trim();
}

function formatDateTimeTr(dRaw, tRaw) {
  const d = formatDateTrClean(dRaw);
  const t = formatTimeTr(tRaw);
  return [d, t].filter(Boolean).join(' ');
}

/* 4 KATMANLI GARANTİLİ E-REÇETE KODU ÇIKARICI (İKİ KODU BİRDEN KORUR: DOCMMCU2 / 2T7PLV4) */
function isPlausibleRxCode(tok) {
  const s = String(tok || '').trim().toUpperCase();
  if (s.length < 5 || s.length > 12) return false;
  if (!/^[A-Z0-9]+$/.test(s)) return false;
  if (/^\d+$/.test(s)) return false;          // Sadece rakam (T.C., barkod, yıl) değil
  if (/^[A-Z]+$/.test(s)) return false;       // Sadece harf (kelime) değil
  if (/^[A-TV-Z]\d{2}$/.test(s)) return false;// ICD-10 kodu (J06, I10, M54) değil
  if (/^20\d{6}$/.test(s)) return false;      // Tarih değil
  return true;
}

extractSecondEreceteCode = function(raw) {
  const s = String(raw || '');

  // Katman 1: Tüm "KOD1 / KOD2" çiftlerini tara (T.C. / İsim ve 1 / 1 Gün gibi sahte taksimleri atla)
  const slashRe = /\b([A-Z0-9]{5,12})\s*\/\s*([A-Z0-9]{5,12})\b/gi;
  for (const m of s.matchAll(slashRe)) {
    const c1 = m[1].toUpperCase(), c2 = m[2].toUpperCase();
    if (isPlausibleRxCode(c1) && isPlausibleRxCode(c2)) {
      return c1 + ' / ' + c2; // İKİ KODU BİRDEN KOY
    }
    if (isPlausibleRxCode(c2) && !/^\d{11}$/.test(c1)) {
      return c2;
    }
  }

  // Katman 2: Reçetem özel kalıpları ("E-imza bekleniyor (K9PP7SIN)" ve "RR-20261210-K9PP7SIN")
  const foundSet = [];
  const parRe = /E-?imza\s+bekleniyor\s*\(\s*([A-Z0-9]{5,12})\s*\)/gi;
  for (const m of s.matchAll(parRe)) {
    if (isPlausibleRxCode(m[1]) && !foundSet.includes(m[1].toUpperCase())) foundSet.push(m[1].toUpperCase());
  }
  const rrRe = /\bRR[\s\-]20\d{6}[\s\-]([A-Z0-9]{5,12})\b/gi;
  for (const m of s.matchAll(rrRe)) {
    if (isPlausibleRxCode(m[1]) && !foundSet.includes(m[1].toUpperCase())) foundSet.push(m[1].toUpperCase());
  }
  if (foundSet.length) return foundSet.join(' / ');

  // Katman 3: Satır atlamasına dayanıklı "Reçete No" / "E-Reçete" başlığı sonrası tarama
  const lblRe = /(?:e[\-\s]?re[cç]ete(?:\s*no)?|re[cç]ete\s*no)\s*[:#\-]?\s*[\r\n\s]*([^\r\n]{4,40})/gi;
  for (const m of s.matchAll(lblRe)) {
    const seg = m[1];
    const toks = (seg.match(/\b[A-Z0-9]{5,12}\b/gi) || []).map(x => x.toUpperCase()).filter(isPlausibleRxCode);
    if (toks.length >= 2) return toks[0] + ' / ' + toks[1];
    if (toks.length === 1) return toks[0];
  }

  return '';
};

/* aiParsePolkPaste v21 override: İki reçete kodunu da koru + yerel bulunanı asla silme */
async function aiParsePolkPaste() {
  const raw = val('pPasteRaw');
  if (!raw) return showToast('Önce E-Reçete veya muayene metnini üstteki kutuya yapıştırınız.');

  pLocalParsePaste(false);
  const localRxBeforeAi = val('pEreceteNo');

  let apiKey = getGeminiApiKey();
  if (!apiKey) {
    apiKey = await requestGeminiApiKeyModal();
    if (!apiKey) return;
  }

  const btn = $('btnAiPolkParse');
  const prev = btn.textContent;
  btn.disabled = true; btn.textContent = '✨ Ayrıştırılıyor...';

  const sysPrompt =
    'Sen Türkiye\'deki işyeri hekimleri için çalışan, T.C. Sağlık Bakanlığı Reçetem (recetem.enabiz.gov.tr) ve MEDULA çıktılarına özel eğitilmiş bir poliklinik kayıt asistanısın.\n' +
    'Sana Reçetem ekranından kopyalanmış (kimlik bilgileri maskelenmiş) ham metin verilecek. Metinde ilaç fiyat/katkı payı tablosu ("P Satış Fiyatı", "Genel Toplam", "Katkı Payı %10/%20"), barkod numaraları (0869...), "(Kontrole Tabi)" ve "Hekim Bilgileri" yer alabilir; BUNLARI YOKSAY.\n' +
    'YALNIZCA şu anahtarlara sahip geçerli bir JSON döndür:\n' +
    '- "companyName": Metnin herhangi bir yerinde hastanın çalıştığı şirket/firma/işyeri adı geçiyorsa temiz adını yaz, yoksa ""\n' +
    '- "complaint": Şikayet / muayene bulgusu (metinde yoksa tanıya uygun kısa 3-5 kelimelik poliklinik başvuru ifadesi veya "")\n' +
    '- "icd": ICD-10 kodları (ör. "M62.6", "J06.9")\n' +
    '- "diagnosis": Türkçe tanı adı (İngilizce parantez içini sil; ör. "M62.6 Kas zorlanması (muscular strain)" -> "Kas zorlanması")\n' +
    '- "medications": Reçetedeki ilaçları temiz özetle (barkod ve "(Kontrole Tabi)" sil; ör. "Apranax Plus 20 Film Tablet — 1x1, 1 Kutu (Oral)"). Birden fazla ilaç varsa "; " ile ayır.\n' +
    '- "ereceteNo": E-reçete kodu. ÇOK ÖNEMLİ KURAL: Metinde iki reçete kodu varsa (ör. "DOCMMCU2 / 2T7PLV4"), İKİSİNİ BİRDEN "DOCMMCU2 / 2T7PLV4" şeklinde döndür! Tek kod varsa (ör. "E-imza bekleniyor (K9PP7SIN)" veya "RR-20261210-K9PP7SIN") kodu ("K9PP7SIN") döndür. Reçete kodunu asla atlama.\n' +
    '- "bpSys": Varsa sistolik TA sayısı, yoksa ""\n' +
    '- "bpDia": Varsa diyastolik TA sayısı, yoksa ""\n' +
    '- "job": Metinde geçiyorsa meslek/bölüm, yoksa ""\n' +
    '- "outcome": Şu seçeneklerden en uygunu: "İlaç / Öneri ile Gönderildi", "Revirde İzlem / Müdahale Yapıldı", "Hastaneye Sevk Edildi", "İstirahat Önerildi"\n' +
    'Metinde olmayan ilaç veya tanı uydurma. Sadece JSON döndür.';

  try {
    const p = await callGeminiSafe({
      systemPrompt: sysPrompt,
      userText: raw,
      temperature: 0.15,
      responseJson: true,
      apiKey
    });

    if (p.companyName && !val('pCompany')) {
      const cn = String(p.companyName).trim();
      const match = companies.find(c => c.name.toLocaleLowerCase('tr').includes(cn.toLocaleLowerCase('tr')) || cn.toLocaleLowerCase('tr').includes(c.name.toLocaleLowerCase('tr')));
      if (match) {
        $('pCompany').value = match.id; syncCompanySearchUi();
        setPolkNewCoBox(false);
      } else {
        setPolkNewCoBox(true, cn);
      }
    }
    if (p.complaint) $('pComplaint').value = String(p.complaint).trim();
    if (p.icd && !$('pIcd').value) $('pIcd').value = String(p.icd).trim();
    if (p.diagnosis) $('pDiagnosis').value = String(p.diagnosis).trim();
    if (p.medications) $('pMeds').value = String(p.medications).trim();

    const aiRx = String(p.ereceteNo || '').trim().toUpperCase();
    if (aiRx && (!localRxBeforeAi || (aiRx.includes('/') && !localRxBeforeAi.includes('/')))) {
      $('pEreceteNo').value = aiRx;
    } else if (localRxBeforeAi) {
      $('pEreceteNo').value = localRxBeforeAi;
    }

    if (p.bpSys) $('pBpSys').value = String(p.bpSys).replace(/\D/g, '');
    if (p.bpDia) $('pBpDia').value = String(p.bpDia).replace(/\D/g, '');
    if (p.job && !val('pJob')) $('pJob').value = String(p.job).trim();
    if (p.outcome) {
      const opts = Array.from($('pOutcome').options).map(o => o.value);
      if (opts.includes(p.outcome)) $('pOutcome').value = p.outcome;
    }

    const notes = [];
    if (polkCompanyIsNew) notes.push('Yeni işyeri eklenecek');
    if (polkPersonIsNew) notes.push('Yeni personel eklenecek');
    message('pMsg', '🔒 Reçetem verileri KVKK maskelenerek ayrıştırıldı.' + (notes.length ? ' (' + notes.join(' + ') + ')' : ''), 'success');
  } catch (err) {
    showToast('AI ayrıştırma başarısız: ' + err.message);
  } finally {
    btn.disabled = false; btn.textContent = prev;
  }
}

/* POLİKLİNİK DEFTERİ TABLO, PDF VE EXCEL: SADE TÜRKÇE TARİH/SAAT (GMT TEMİZLİĞİ) */
renderPolkLedger = function() {
  const s = polkLedgerStats;
  const sb = $('pStatsBar');
  if (polkLedgerRows.length) {
    sb.style.display = 'flex';
    sb.innerHTML =
      '<b>Toplam: ' + (s.total || polkLedgerRows.length) + '</b>' +
      ' · Poliklinik/Revir: <b>' + (s.poliklinik || 0) + '</b>' +
      ' · İşe Giriş/Periyodik: <b>' + (s.ek2 || 0) + '</b>' +
      ' · İşe Dönüş: <b>' + (s.iseDonus || 0) + '</b>' +
      ' · Forklift: <b>' + (s.forklift || 0) + '</b>' +
      ' · İş Kazası: <b>' + (s.kaza || 0) + '</b>' +
      ' · Sevk: <b>' + (s.sevk || 0) + '</b>';
  } else {
    sb.style.display = 'none';
  }

  if (!polkLedgerRows.length) {
    $('pLedgerTable').innerHTML = '<div class="note" style="padding:14px">Kayıt yok.</div>';
    return;
  }

  let h = '<table class="e3-table"><thead><tr><th class="sticky-col">Protokol</th><th>Tarih / Saat</th><th>Ad Soyad</th><th>T.C.</th><th>Görev</th><th>Tür</th><th>Vital / Şikayet</th><th>Tanı (ICD)</th><th>Müdahale / İlaç</th><th>Sonuç</th><th></th></tr></thead><tbody>';
  polkLedgerRows.forEach(r => {
    const comp = [r.vitals, r.complaint].filter(Boolean).join(' · ');
    const meds = [r.meds, r.ereceteNo ? ('E-Reçete: ' + r.ereceteNo) : ''].filter(Boolean).join(' · ');
    h += '<tr>' +
      '<td class="sticky-col"><b>' + escHtml(r.protocolNo) + '</b></td>' +
      '<td>' + escHtml(formatDateTimeTr(r.date, r.time)) + '</td>' +
      '<td><b>' + escHtml(r.name) + '</b></td>' +
      '<td>' + escHtml(r.tc) + '</td>' +
      '<td>' + escHtml(r.job) + '</td>' +
      '<td><span class="badge-new">' + escHtml(r.type) + '</span></td>' +
      '<td style="max-width:210px;white-space:normal">' + escHtml(comp) + '</td>' +
      '<td style="max-width:170px;white-space:normal">' + escHtml(r.diagnosis) + '</td>' +
      '<td style="max-width:220px;white-space:normal">' + escHtml(meds) + '</td>' +
      '<td>' + escHtml(r.outcome) + '</td>' +
      '<td><button type="button" class="danger-btn" style="padding:3px 7px;font-size:11px" onclick="confirmAction(this, ()=>polkDeleteRow(\'' + escHtml(r.id) + '\'))">Sil</button></td></tr>';
  });
  $('pLedgerTable').innerHTML = h + '</tbody></table>';
};

// PDF ve Excel'de de formatTimeTr / formatDateTrClean garantisi için polkLoadLedger sonuçlarını temizle
const _origPolkLoadLedgerV18 = polkLoadLedger;
polkLoadLedger = async function() {
  const cid = val('pCompany');
  message('pLedgerMsg', 'Protokol defteri yükleniyor...', 'info');
  try {
    const res = await callGas('listPoliklinikLedger', {
      companyId: cid,
      from: val('pFrom'),
      to: val('pTo'),
      typeFilter: val('pFilterType'),
      query: val('pFilterQ')
    });
    polkLedgerRows = ((res && res.rows) || []).map(r => ({
      ...r,
      date: r.date ? ( /^(\d{4}-\d{2}-\d{2})/.test(r.date) ? r.date.slice(0, 10) : formatDateTrClean(r.date) ) : '',
      time: formatTimeTr(r.time)
    }));
    polkLedgerStats = (res && res.stats) || {};
    renderPolkLedger();
    message('pLedgerMsg', polkLedgerRows.length ? (polkLedgerRows.length + ' protokol kaydı listelendi.') : 'Seçili filtrede kayıt bulunamadı.', polkLedgerRows.length ? 'success' : 'info');
  } catch (err) {
    message('pLedgerMsg', 'Hata: ' + err.message, 'error');
  }
};



/* ===== v22 GOLD: TOAST SİSTEMİ, DENETİM KALKANLARI, BAĞLAM TAŞIMA, SAYFALAMA & KISAYOLLAR ===== */

/* 1. MODERN TOAST BİLDİRİM SİSTEMİ (alert() yerine) */
function showToast(msg, type) {
  const host = $('toastHost');
  const txt = String(msg || '').trim();
  if (!txt) return;
  if (!host) return;
  let kind = type || 'info';
  if (!type) {
    if (/başarısız|hata|eksik|zorunlu|bulunamadı|geçersiz/i.test(txt)) kind = 'error';
    else if (/dikkat|uyarı|emin/i.test(txt)) kind = 'warn';
    else if (/tamam|kaydedil|aktarıl|oluşturul/i.test(txt)) kind = 'success';
  }
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = txt;
  host.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .25s ease, transform .25s ease';
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    setTimeout(() => el.remove(), 260);
  }, 3600);
}

/* 2. TEHLİKE SINIFI & SONRAKİ PERİYODİK MUAYENE ROZETİ (EK-2 ÜST ŞERİT) */
function updateHazardBadge() {
  const pill = $('ctxHazardBadge');
  if (!pill) return;
  const cid = val('company');
  if (!cid) { pill.style.display = 'none'; return; }
  const hz = companyHazards[cid] || 'tehlikeli';
  const map = {
    cok: { cls: 'cok', label: 'Çok Tehlikeli (1 Yıl)', yrs: 1 },
    tehlikeli: { cls: 'tehlikeli', label: 'Tehlikeli (3 Yıl)', yrs: 3 },
    az: { cls: 'az', label: 'Az Tehlikeli (5 Yıl)', yrs: 5 }
  };
  const info = map[hz] || map.tehlikeli;
  let extra = '';
  const ed = val('examDate');
  if (ed && val('eName')) {
    const d = new Date(ed);
    if (!isNaN(d.getTime())) {
      const nextIso = (d.getFullYear() + info.yrs) + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
      extra = ' · Sonraki: ' + formatDateTr(nextIso);
    }
  }
  pill.className = 'hz-pill ' + info.cls;
  pill.textContent = info.label + extra;
  pill.style.display = 'inline-flex';
}

/* 3. ANAMNEZ BEYAN ONAYI & DURUM ENTEGRASYONU */
const _origResetAnamV21 = resetAnamAllNo;
resetAnamAllNo = function() {
  _origResetAnamV21();
  if ($('anamDeclOk')) $('anamDeclOk').checked = true;
  updateStatus();
  showToast('Anamnez tümü Hayır olarak işaretlendi ve çalışan beyanı onaylandı.', 'success');
};

const _origUpdateStatusV21 = updateStatus;
updateStatus = function() {
  _origUpdateStatusV21();
  updateHazardBadge();
  // Anamnez özetinde beyan onayı göstergesi
  const sumA = $('sumAnam');
  const decl = $('anamDeclOk');
  if (sumA && decl && sumA.textContent.indexOf('Tümü Hayır') !== -1) {
    if (decl.checked) {
      sumA.textContent = '✓ Beyan Alındı (Tümü Hayır)';
      sumA.className = 'sec-sum ok';
    } else {
      sumA.textContent = 'Tümü Hayır (Beyan onayı bekleniyor)';
      sumA.className = 'sec-sum warn';
    }
  }
  // Aktif çalışan bağlamını güncelle
  syncActiveEmployeeContext();
};

/* 4. İŞ KAZASI 3 İŞ GÜNÜ SGK BİLDİRİM SAYACI (5510 s.K. m.13) */
function addBusinessDays(isoDate, days) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate || ''));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    const wd = d.getDay();
    if (wd !== 0 && wd !== 6) added++;
  }
  return d;
}

function updateKazaSgkDeadline() {
  const banner = $('kSgkBanner');
  if (!banner) return;
  const kd = val('kDate');
  if (!kd) return;
  const deadline = addBusinessDays(kd, 3);
  if (!deadline) return;
  const dlIso = deadline.getFullYear() + '-' + pad2(deadline.getMonth() + 1) + '-' + pad2(deadline.getDate());
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((deadline.getTime() - today.getTime()) / 86400000);

  if (diff < 0) {
    banner.className = 'al-item crit';
    banner.innerHTML = '🚨 <b>SGK BİLDİRİM SÜRESİ GEÇTİ (5510 s.K. m.13):</b> Olay tarihine (' + formatDateTr(kd) + ') göre 3 iş günlük yasal bildirim süresi <b>' + formatDateTr(dlIso) + '</b> tarihinde dolmuştur!';
  } else if (diff === 0) {
    banner.className = 'al-item crit';
    banner.innerHTML = '⏰ <b>BUGÜN SON GÜN (5510 s.K. m.13):</b> SGK e-Bildirim süresi <b>bugün (' + formatDateTr(dlIso) + ')</b> sona eriyor!';
  } else {
    banner.className = 'al-item warn';
    banner.innerHTML = '⚠️ <b>SGK Bildirim Takibi (5510 s.K. m.13):</b> 3 iş günlük yasal bildirim son günü <b>' + formatDateTr(dlIso) + '</b> (' + diff + ' gün kaldı).';
  }
}

const _origKazaFillV21 = kazaFillCompanies;
kazaFillCompanies = function() {
  _origKazaFillV21();
  updateKazaSgkDeadline();
};

/* 5. MODÜLLER ARASI AKTİF ÇALIŞAN BAĞLAM TAŞIMA */
let activeEmployeeCtx = null;

function syncActiveEmployeeContext() {
  const tc = val('tc').replace(/\D/g, '');
  const name = val('eName');
  const cid = val('company');
  if (/^\d{11}$/.test(tc) && name) {
    activeEmployeeCtx = {
      companyId: cid, tc, name,
      occupation: val('eOccupation'), department: val('department'),
      birthDate: val('eBirth'), gender: val('eGender'),
      phone: val('ePhone'), startDate: val('eStart'),
      bloodGroup: val('bloodGroup')
    };
  }
}

function renderCarryBarFor(mode) {
  const bar = $('carry_' + mode);
  if (!bar) return;
  const tcMap = { ek3:'e3Tc', ret:'rTc', fl:'flTc', kaza:'kTc', sevk:'sTc', polk:'pTc' };
  const targetTc = val(tcMap[mode]);
  if (!activeEmployeeCtx || !activeEmployeeCtx.tc || targetTc === activeEmployeeCtx.tc) {
    bar.classList.remove('show');
    return;
  }
  bar.innerHTML =
    '<span>👤 <b>Aktif Çalışan:</b> ' + escHtml(activeEmployeeCtx.name) + ' (' + escHtml(activeEmployeeCtx.tc) + ')</span>' +
    '<button type="button" class="ctx-btn" style="padding:5px 12px;font-size:12px" onclick="applyCarryToMode(\'' + mode + '\')">⚡ Bilgileri Bu Forma Aktar</button>';
  bar.classList.add('show');
}

function applyCarryToMode(mode) {
  const c = activeEmployeeCtx;
  if (!c) return;
  const jobDept = [c.occupation, c.department].filter(Boolean).join(' / ');
  if (mode === 'ek3') {
    if (c.companyId) $('e3Company').value = c.companyId;
    $('e3Tc').value = c.tc; $('e3Name').value = c.name;
    $('e3Job').value = c.occupation; $('e3Dept').value = c.department;
    $('e3Blood').value = c.bloodGroup; $('e3Phone').value = c.phone;
    $('e3Birth').value = c.birthDate; $('e3Gender').value = c.gender;
  } else if (mode === 'ret') {
    if (c.companyId) $('rCompany').value = c.companyId;
    $('rTc').value = c.tc; $('rName').value = c.name;
    $('rJob').value = c.occupation; $('rBirth').value = c.birthDate;
    $('rGender').value = c.gender; $('rPhone').value = c.phone;
  } else if (mode === 'fl') {
    if (c.companyId) $('flCompany').value = c.companyId;
    $('flTc').value = c.tc; $('flName').value = c.name;
    $('flBirth').value = c.birthDate; $('flBlood').value = c.bloodGroup;
  } else if (mode === 'kaza') {
    if (c.companyId) $('kCompany').value = c.companyId;
    $('kTc').value = c.tc; $('kName').value = c.name;
    $('kJob').value = jobDept; $('kBirth').value = c.birthDate;
    $('kStart').value = c.startDate; $('kPhone').value = c.phone;
  } else if (mode === 'sevk') {
    if (c.companyId) $('sCompany').value = c.companyId;
    $('sTc').value = c.tc; $('sName').value = c.name;
    $('sJob').value = jobDept; $('sBirth').value = c.birthDate;
    $('sGender').value = c.gender; $('sPhone').value = c.phone;
  } else if (mode === 'polk') {
    if (c.companyId) $('pCompany').value = c.companyId;
    $('pTc').value = c.tc; $('pName').value = c.name;
    $('pJob').value = jobDept;
    setPolkNewEmpBox(false);
  }
  syncCompanySearchUi();
  const bar = $('carry_' + mode);
  if (bar) bar.classList.remove('show');
  showToast(c.name + ' bilgileri forma aktarıldı.', 'success');
}

const _origSetModeV21 = setMode;
setMode = function(mode) {
  _origSetModeV21(mode);
  if (mode !== 'ek2') renderCarryBarFor(mode);
};

/* 6. POLİKLİNİK TEK TIKLA PANODAN YAPIŞTIR & AI AYRIŞTIR */
async function polkPasteFromClipboardAndParse() {
  try {
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      showToast('Tarayıcı pano erişimini desteklemiyor; kutuya Ctrl+V ile yapıştırabilirsiniz.', 'warn');
      return;
    }
    const text = await navigator.clipboard.readText();
    if (!text || !text.trim()) {
      showToast('Panoda kopyalanmış metin bulunamadı.', 'warn');
      return;
    }
    polkClearAll();
    $('pPasteRaw').value = text.trim();
    pLocalParsePaste(true);
    if (isAiEnabled()) {
      await aiParsePolkPaste();
    }
  } catch (err) {
    showToast('Pano izni verilmedi. Metni kutuya Ctrl+V ile yapıştırıp "AI ile Ayrıştır" butonuna basınız.', 'info');
  }
}

/* 7. POLİKLİNİK DEFTERİ SAYFALAMA (İLK 100 SATIR + DAHA FAZLA GÖSTER) & YASAL SİLME KORUMASI */
let polkLedgerLimit = 100;

renderPolkLedger = function() {
  const s = polkLedgerStats;
  const sb = $('pStatsBar');
  if (polkLedgerRows.length) {
    sb.style.display = 'flex';
    sb.innerHTML =
      '<b>Toplam: ' + (s.total || polkLedgerRows.length) + '</b>' +
      ' · Poliklinik/Revir: <b>' + (s.poliklinik || 0) + '</b>' +
      ' · İşe Giriş/Periyodik: <b>' + (s.ek2 || 0) + '</b>' +
      ' · İşe Dönüş: <b>' + (s.iseDonus || 0) + '</b>' +
      ' · Forklift: <b>' + (s.forklift || 0) + '</b>' +
      ' · İş Kazası: <b>' + (s.kaza || 0) + '</b>' +
      ' · Sevk: <b>' + (s.sevk || 0) + '</b>';
  } else {
    sb.style.display = 'none';
  }

  if (!polkLedgerRows.length) {
    $('pLedgerTable').innerHTML = '<div class="note" style="padding:14px">Kayıt yok.</div>';
    return;
  }

  const visible = polkLedgerRows.slice(0, polkLedgerLimit);
  let h = '<table class="e3-table"><thead><tr><th class="sticky-col">Protokol</th><th>Tarih / Saat</th><th>Ad Soyad</th><th>T.C.</th><th>Görev</th><th>Tür</th><th>Vital / Şikayet</th><th>Tanı (ICD)</th><th>Müdahale / İlaç</th><th>Sonuç</th><th>İşlem</th></tr></thead><tbody>';
  visible.forEach(r => {
    const comp = [r.vitals, r.complaint].filter(Boolean).join(' · ');
    const meds = [r.meds, r.ereceteNo ? ('E-Reçete: ' + r.ereceteNo) : ''].filter(Boolean).join(' · ');
    h += '<tr>' +
      '<td class="sticky-col"><b>' + escHtml(r.protocolNo) + '</b></td>' +
      '<td>' + escHtml(formatDateTimeTr(r.date, r.time)) + '</td>' +
      '<td><b>' + escHtml(r.name) + '</b></td>' +
      '<td>' + escHtml(r.tc) + '</td>' +
      '<td>' + escHtml(r.job) + '</td>' +
      '<td><span class="badge-new">' + escHtml(r.type) + '</span></td>' +
      '<td style="max-width:210px;white-space:normal">' + escHtml(comp) + '</td>' +
      '<td style="max-width:170px;white-space:normal">' + escHtml(r.diagnosis) + '</td>' +
      '<td style="max-width:220px;white-space:normal">' + escHtml(meds) + '</td>' +
      '<td>' + escHtml(r.outcome) + '</td>' +
      '<td><button type="button" class="danger-btn" style="padding:3px 7px;font-size:11px" title="Resmi defterden kayıt silme protokol numarasında boşluk yaratabilir" onclick="polkGuardedDelete(this, \'' + escHtml(r.id) + '\', \'' + escHtml(r.protocolNo) + '\')">Sil</button></td></tr>';
  });
  h += '</tbody></table>';

  if (polkLedgerRows.length > polkLedgerLimit) {
    h += '<div style="padding:10px;text-align:center;background:#f8fafc;border-top:1px solid var(--border-soft)">' +
      '<button type="button" class="secondary" onclick="polkLedgerLimit+=100;renderPolkLedger()">Daha Fazla Göster (' + visible.length + ' / ' + polkLedgerRows.length + ')</button>' +
      ' <span class="note">(PDF ve Excel çıktıları tüm ' + polkLedgerRows.length + ' kaydı içerir)</span></div>';
  }
  $('pLedgerTable').innerHTML = h;
};

function polkGuardedDelete(btn, id, proto) {
  if (btn.dataset.arm === '1') {
    btn.dataset.arm = ''; btn.classList.remove('armed'); btn.textContent = 'Sil';
    polkDeleteRow(id);
    return;
  }
  btn.dataset.arm = '1'; btn.classList.add('armed'); btn.textContent = 'Onayla?';
  showToast('⚠️ Dikkat (' + proto + '): Resmi protokol defterinden kayıt silmek protokol numarasında boşluk bırakabilir. Silmek için tekrar tıklayın.', 'warn');
  setTimeout(() => { if (btn.dataset.arm === '1') { btn.dataset.arm = ''; btn.classList.remove('armed'); btn.textContent = 'Sil'; } }, 4000);
}

const _origPolkLoadV21 = polkLoadLedger;
polkLoadLedger = async function() {
  polkLedgerLimit = 100;
  await _origPolkLoadV21();
};

/* 8. TÜM 7 MODÜLDE ORTAK Ctrl+S / Ctrl+P KISAYOLLARI */
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = String(e.key || '').toLowerCase();
  if (k === 's') {
    if ($('viewKaza').classList.contains('active')) { e.preventDefault(); kazaSave(); }
    else if ($('viewSevk').classList.contains('active')) { e.preventDefault(); sevkSave(); }
    else if ($('viewPolk').classList.contains('active') && $('pEntryPane').style.display !== 'none') { e.preventDefault(); polkSave(); }
  } else if (k === 'p') {
    if ($('viewKaza').classList.contains('active')) { e.preventDefault(); kazaPreview(); }
    else if ($('viewSevk').classList.contains('active')) { e.preventDefault(); sevkPreview(); }
  }
});



/* ===== v23 PRO: RESMİ PROTOKOL DEFTERİ (SATIR BAZLI HEKİM+İMZA), ARAMA ✕, SCROLL-SPY & SESLİ DİKTE ===== */

/* 1. ARAMA KUTULARINA TEK TIK ✕ TEMİZLEME BUTONU */
function initSearchClearButtons() {
  const wraps = document.querySelectorAll('.srch-wrap');
  wraps.forEach(wrap => {
    const inp = wrap.querySelector('input');
    if (!inp || wrap.querySelector('.srch-clr')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'srch-clr';
    btn.title = 'Temizle';
    btn.textContent = '✕';

    const sync = () => btn.classList.toggle('show', inp.value.trim().length > 0);
    btn.onmousedown = e => {
      e.preventDefault();
      inp.value = '';
      // İlişkili gizli select varsa onu da sıfırla
      const pair = CO_SEARCH_PAIRS.find(p => p[1] === inp.id);
      if (pair && $(pair[0])) {
        $(pair[0]).value = '';
        $(pair[0]).dispatchEvent(new Event('change', { bubbles: true }));
      }
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      sync();
      inp.focus();
    };

    inp.addEventListener('input', sync);
    inp.addEventListener('change', sync);
    inp.addEventListener('focus', sync);
    wrap.appendChild(btn);
    sync();
  });
}

// syncCompanySearchUi çağrıldığında ✕ ikonlarını da güncelle
const _origSyncCoV22 = syncCompanySearchUi;
syncCompanySearchUi = function() {
  _origSyncCoV22();
  document.querySelectorAll('.srch-wrap').forEach(w => {
    const inp = w.querySelector('input'), btn = w.querySelector('.srch-clr');
    if (inp && btn) btn.classList.toggle('show', inp.value.trim().length > 0);
  });
};

/* 2. EK-2 SOL MENÜ SCROLL-SPY (HANGİ BÖLÜMDEYİM GÖSTERGESİ) */
function initEk2ScrollSpy() {
  const secIds = ['secEmp', 'secHist', 'secAnam', 'secVital', 'secLab', 'secConcl'];
  const updateSpy = () => {
    if (!$('viewEk2') || !$('viewEk2').classList.contains('active')) return;
    let activeId = secIds[0];
    const offset = 130;
    for (let i = 0; i < secIds.length; i++) {
      const el = $(secIds[i]);
      if (el && el.getBoundingClientRect().top <= offset) activeId = secIds[i];
    }
    document.querySelectorAll('#sbNavEk2 .sb-step').forEach(btn => {
      btn.classList.toggle('active-sec', btn.dataset.target === activeId);
    });
  };
  window.addEventListener('scroll', updateSpy, { passive: true });
  setTimeout(updateSpy, 400);
}

/* 3. SESLİ POLİKLİNİK DİKTESİ (WEB SPEECH API tr-TR -> AI AYRIŞTIRMA) */
let polkSpeechRec = null;
let polkIsRecording = false;
let polkDictateBase = '';

function togglePolkVoiceDictation() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const btn = $('btnPolkMic');
  if (!SpeechRec) {
    showToast('Tarayıcınız sesli dikteyi desteklemiyor. Google Chrome veya Edge kullanınız.', 'warn');
    return;
  }

  if (polkIsRecording && polkSpeechRec) {
    polkIsRecording = false;
    try { polkSpeechRec.stop(); } catch (e) {}
    if (btn) { btn.classList.remove('rec'); btn.textContent = '🎙️ Sesli Dikte'; }
    if (val('pPasteRaw')) {
      showToast('Sesli not tamamlandı, AI ile alanlara dağıtılıyor...', 'info');
      pLocalParsePaste(false);
      aiParsePolkPaste();
    }
    return;
  }

  polkSpeechRec = new SpeechRec();
  polkSpeechRec.lang = 'tr-TR';
  polkSpeechRec.continuous = true;
  polkSpeechRec.interimResults = true;
  polkDictateBase = val('pPasteRaw') ? (val('pPasteRaw') + ' ') : '';

  polkSpeechRec.onstart = () => {
    polkIsRecording = true;
    if (btn) { btn.classList.add('rec'); btn.textContent = '⏹ Bitir & Ayrıştır'; }
    showToast('🎙️ Dinleniyor... (Örn: "Boğaz ağrısı, ateş 37.8, J06.9, Parol 3x1")', 'info');
  };

  polkSpeechRec.onresult = event => {
    let finalTxt = '', interimTxt = '';
    for (let i = 0; i < event.results.length; i++) {
      const tr = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalTxt += tr + ' ';
      else interimTxt += tr;
    }
    $('pPasteRaw').value = (polkDictateBase + finalTxt + interimTxt).trim();
  };

  polkSpeechRec.onerror = e => {
    polkIsRecording = false;
    if (btn) { btn.classList.remove('rec'); btn.textContent = '🎙️ Sesli Dikte'; }
    if (e.error !== 'no-speech' && e.error !== 'aborted') {
      showToast('Mikrofon hatası: ' + e.error + ' (Tarayıcı mikrofon iznini kontrol edin).', 'error');
    }
  };

  polkSpeechRec.onend = () => {
    if (polkIsRecording) {
      polkIsRecording = false;
      if (btn) { btn.classList.remove('rec'); btn.textContent = '🎙️ Sesli Dikte'; }
    }
  };

  try { polkSpeechRec.start(); } catch (err) {
    showToast('Sesli dikte başlatılamadı: ' + err.message, 'error');
  }
}

/* 4. PROTOKOL DEFTERİ EKRAN TABLOSU (HEKİM SÜTUNU EKLENDİ) */
const _origRenderPolkLedgerV22 = renderPolkLedger;
renderPolkLedger = function() {
  const s = polkLedgerStats;
  const sb = $('pStatsBar');
  if (polkLedgerRows.length) {
    sb.style.display = 'flex';
    sb.innerHTML =
      '<b>Toplam: ' + (s.total || polkLedgerRows.length) + '</b>' +
      ' · Poliklinik/Revir: <b>' + (s.poliklinik || 0) + '</b>' +
      ' · İşe Giriş/Periyodik: <b>' + (s.ek2 || 0) + '</b>' +
      ' · İşe Dönüş: <b>' + (s.iseDonus || 0) + '</b>' +
      ' · Forklift: <b>' + (s.forklift || 0) + '</b>' +
      ' · İş Kazası: <b>' + (s.kaza || 0) + '</b>' +
      ' · Sevk: <b>' + (s.sevk || 0) + '</b>';
  } else {
    sb.style.display = 'none';
  }

  if (!polkLedgerRows.length) {
    $('pLedgerTable').innerHTML = '<div class="note" style="padding:14px">Kayıt yok.</div>';
    return;
  }

  const defDoc = getDoctorInfo().doctorName || '—';
  const visible = polkLedgerRows.slice(0, polkLedgerLimit);
  let h = '<table class="e3-table"><thead><tr><th class="sticky-col">Protokol</th><th>Tarih / Saat</th><th>Ad Soyad</th><th>T.C.</th><th>Görev</th><th>Tür</th><th>Vital / Şikayet</th><th>Tanı (ICD)</th><th>Müdahale / İlaç</th><th>Sonuç</th><th>Hekim</th><th>İşlem</th></tr></thead><tbody>';
  visible.forEach(r => {
    const comp = [r.vitals, r.complaint].filter(Boolean).join(' · ');
    const meds = [r.meds, r.ereceteNo ? ('E-Reçete: ' + r.ereceteNo) : ''].filter(Boolean).join(' · ');
    h += '<tr>' +
      '<td class="sticky-col"><b>' + escHtml(r.protocolNo) + '</b></td>' +
      '<td>' + escHtml(formatDateTimeTr(r.date, r.time)) + '</td>' +
      '<td><b>' + escHtml(r.name) + '</b></td>' +
      '<td>' + escHtml(r.tc) + '</td>' +
      '<td>' + escHtml(r.job) + '</td>' +
      '<td><span class="badge-new">' + escHtml(r.type) + '</span></td>' +
      '<td style="max-width:200px;white-space:normal">' + escHtml(comp) + '</td>' +
      '<td style="max-width:160px;white-space:normal">' + escHtml(r.diagnosis) + '</td>' +
      '<td style="max-width:210px;white-space:normal">' + escHtml(meds) + '</td>' +
      '<td>' + escHtml(r.outcome) + '</td>' +
      '<td style="font-size:11.5px;color:#334155">' + escHtml(r.doctorName || defDoc) + '</td>' +
      '<td><button type="button" class="danger-btn" style="padding:3px 7px;font-size:11px" title="Resmi defterden kayıt silme protokol numarasında boşluk yaratabilir" onclick="polkGuardedDelete(this, \'' + escHtml(r.id) + '\', \'' + escHtml(r.protocolNo) + '\')">Sil</button></td></tr>';
  });
  h += '</tbody></table>';

  if (polkLedgerRows.length > polkLedgerLimit) {
    h += '<div style="padding:10px;text-align:center;background:#f8fafc;border-top:1px solid var(--border-soft)">' +
      '<button type="button" class="secondary" onclick="polkLedgerLimit+=100;renderPolkLedger()">Daha Fazla Göster (' + visible.length + ' / ' + polkLedgerRows.length + ')</button>' +
      ' <span class="note">(PDF ve Excel çıktıları tüm ' + polkLedgerRows.length + ' kaydı içerir)</span></div>';
  }
  $('pLedgerTable').innerHTML = h;
};

/* 5. RESMİ PROTOKOL DEFTERİ YATAY A4 PDF (HER SATIRIN EN SAĞINDA HEKİM + İMZA/PARAF + ALT SAYFA ONAYI) */
polkDownloadPdf = async function(mode) {
  if (!polkLedgerRows.length) return message('pLedgerMsg', 'Önce "Defteri Getir" ile en az 1 kayıt listeleyiniz.', 'error');
  const win = openPreviewTab();
  message('pLedgerMsg', 'Resmi Yatay A4 Protokol Defteri PDF hazırlanıyor...', 'info');

  try {
    if (!ek3FontB64) ek3FontB64 = pdfAssets ? pdfAssets.fontB64 : await getCachedAsset('font_tr', 'getPdfFontData');
    const pdfDoc = await PDFLib.PDFDocument.create();
    pdfDoc.registerFontkit(fontkit);
    const font = await pdfDoc.embedFont(b64ToBytes(ek3FontB64), { subset: true });

    const W = 841.89, H = 595.28; // Yatay A4
    const marginX = 36, usableW = W - marginX * 2; // ~769.89 pt
    const isEmployer = (mode === 'employer');
    const cid = val('pCompany');
    const co = companies.find(c => String(c.id) === cid);
    const coName = co ? (co.name + (co.sgk ? ' (SGK: ' + co.sgk + ')' : '')) : 'Tüm İşyerleri';
    const rangeTxt = (val('pFrom') || val('pTo')) ? (formatDateTr(val('pFrom')||'...') + ' – ' + formatDateTr(val('pTo')||'...')) : 'Tüm Tarihler';
    const doc = getDoctorInfo();
    const stampOn = $('pStamp') && $('pStamp').checked;

    // Satır bazlı kompakt imza görselini tek seferde göm (performanslı)
    let rowSignImg = null;
    if (stampOn && stampAssets && stampAssets.imza) {
      try { rowSignImg = await pdfDoc.embedPng(b64ToBytes(stampAssets.imza)); } catch (e) {}
    }

    const cols = isEmployer ? [
      { key:'protocolNo', title:'Protokol', w:68 },
      { key:'date', title:'Tarih / Saat', w:72 },
      { key:'name', title:'Çalışan Adı Soyadı', w:145 },
      { key:'job', title:'Görevi / Bölümü', w:120 },
      { key:'type', title:'İşlem / Muayene Türü', w:115 },
      { key:'outcome', title:'Sonuç / Durum (KVKK Gizli)', w:160 },
      { key:'doctorSign', title:'Hekim / İmza', w:90 }
    ] : [
      { key:'protocolNo', title:'Protokol', w:52 },
      { key:'date', title:'Tarih / Saat', w:62 },
      { key:'person', title:'Ad Soyad / T.C.', w:104 },
      { key:'job', title:'Görev', w:64 },
      { key:'type', title:'Tür', w:56 },
      { key:'comp', title:'Vital / Şikayet / Bulgu', w:124 },
      { key:'diagnosis', title:'Tanı (ICD-10)', w:94 },
      { key:'meds', title:'Tedavi / İşlem / Sonuç', w:124 },
      { key:'doctorSign', title:'Hekim / İmza', w:90 }
    ];

    const pages = [];
    let page = null, y = 0;

    function newPage(isFirst) {
      page = pdfDoc.addPage([W, H]);
      pages.push(page);
      // Kraliyet İndigo kurumsal PDF başlığı
      drawPdfBox(page, marginX, 24, usableW, isFirst ? 40 : 26, H, PDFLib.rgb(0.12, 0.11, 0.29), PDFLib.rgb(0.12, 0.11, 0.29));
      const title = isEmployer
        ? 'İŞYERİ SAĞLIK BİRİMİ FAALİYET VE PROTOKOL ÖZETİ (İŞVEREN / KURUL NÜSHASI)'
        : 'İŞYERİ HEKİMLİĞİ POLİKLİNİK VE PROTOKOL DEFTERİ (RESMİ DENETİM NÜSHASI)';
      page.drawText(sanitizeForFont(font, title), { x: marginX + 10, y: H - 41, size: isFirst ? 11.5 : 9.5, font, color: PDFLib.rgb(1,1,1) });
      if (isFirst) {
        const sub = 'İşyeri: ' + coName + '   |   Dönem: ' + rangeTxt + '   |   Toplam Kayıt: ' + polkLedgerRows.length;
        page.drawText(sanitizeForFont(font, sub), { x: marginX + 10, y: H - 56, size: 8.2, font, color: PDFLib.rgb(0.84, 0.87, 0.98) });
        y = 70;
        if (isEmployer) {
          const s = polkLedgerStats;
          const stTxt = 'Dönem İstatistiği ->  Poliklinik/Revir: ' + (s.poliklinik||0) + '   |   İşe Giriş/Periyodik: ' + (s.ek2||0) + '   |   İşe Dönüş: ' + (s.iseDonus||0) + '   |   Forklift: ' + (s.forklift||0) + '   |   İş Kazası: ' + (s.kaza||0) + '   |   Sevk: ' + (s.sevk||0);
          drawPdfBox(page, marginX, y, usableW, 20, H, PDFLib.rgb(0.94, 0.98, 0.95), PDFLib.rgb(0.73, 0.89, 0.78));
          page.drawText(sanitizeForFont(font, stTxt), { x: marginX + 8, y: H - y - 13, size: 8.2, font, color: PDFLib.rgb(0.08, 0.32, 0.18) });
          y += 24;
        }
      } else {
        y = 54;
      }

      let cx = marginX;
      cols.forEach(c => {
        drawPdfBox(page, cx, y, c.w, 18, H, PDFLib.rgb(0.93, 0.94, 0.98), PDFLib.rgb(0.74, 0.78, 0.88));
        page.drawText(sanitizeForFont(font, c.title), { x: cx + 4, y: H - y - 12, size: 7.6, font, color: PDFLib.rgb(0.12, 0.11, 0.29) });
        cx += c.w;
      });
      y += 18;
    }

    newPage(true);

    const maxBodyY = H - 72;
    polkLedgerRows.forEach((r, rowIdx) => {
      const drName = r.doctorName || doc.doctorName || '—';
      const vals = isEmployer ? {
        protocolNo: r.protocolNo,
        date: formatDateTimeTr(r.date, r.time),
        name: r.name,
        job: r.job || '—',
        type: r.type,
        outcome: sanitizeEmployerOutcome(r.outcome),
        doctorSign: drName
      } : {
        protocolNo: r.protocolNo,
        date: formatDateTimeTr(r.date, r.time),
        person: [r.name, r.tc].filter(Boolean).join(' / '),
        job: r.job || '—',
        type: r.type,
        comp: [r.vitals, r.complaint].filter(Boolean).join(' · ') || '—',
        diagnosis: r.diagnosis || '—',
        meds: [r.meds, r.ereceteNo ? ('Reç:' + r.ereceteNo) : '', r.outcome].filter(Boolean).join(' | '),
        doctorSign: drName
      };

      const wrappedCols = cols.map(c => {
        const lim = c.key === 'doctorSign' ? 2 : 4;
        return wrapText(font, sanitizeForFont(font, vals[c.key] || ''), c.w - 7, c.key === 'doctorSign' ? 6.8 : 7.3).slice(0, lim);
      });
      const maxLines = Math.max(1, ...wrappedCols.map(ls => ls.length));
      // Satır bazlı imza sığacak minimum yükseklik (imza varsa min 28pt)
      const minH = rowSignImg ? 28 : 19;
      const rowH = Math.max(minH, maxLines * 9.3 + 7);

      if (y + rowH > maxBodyY) newPage(false);

      const bg = rowIdx % 2 === 1 ? PDFLib.rgb(0.98, 0.985, 0.995) : null;
      let cx = marginX;
      cols.forEach((c, ci) => {
        drawPdfBox(page, cx, y, c.w, rowH, H, bg, PDFLib.rgb(0.84, 0.87, 0.92));
        if (c.key === 'doctorSign') {
          // Üstte hekim adı, altta kompakt imza/paraf
          const fSize = 6.6;
          wrappedCols[ci].forEach((line, li) => {
            page.drawText(line, { x: cx + 3.5, y: H - (y + 8.5 + li * 7.8), size: fSize, font, color: PDFLib.rgb(0.15, 0.18, 0.28) });
          });
          if (rowSignImg) {
            const availW = c.w - 14, availH = Math.max(10, rowH - (wrappedCols[ci].length * 8 + 4));
            const k = Math.min(availW / rowSignImg.width, availH / rowSignImg.height);
            const iw = rowSignImg.width * k, ih = rowSignImg.height * k;
            const opts = {
              x: cx + (c.w - iw) / 2,
              y: H - (y + rowH - 2),
              width: iw, height: ih, opacity: 0.92
            };
            if (PDFLib.BlendMode) opts.blendMode = PDFLib.BlendMode.Multiply;
            page.drawImage(rowSignImg, opts);
          }
        } else {
          wrappedCols[ci].forEach((line, li) => {
            page.drawText(line, { x: cx + 3.5, y: H - (y + 10.2 + li * 9.3), size: 7.3, font, color: PDFLib.rgb(0.10, 0.14, 0.20) });
          });
        }
        cx += c.w;
      });
      y += rowH;
    });

    // Sayfa sonu: Sayfa Onayı + Kaşe & İmza her sayfada
    for (let pi = 0; pi < pages.length; pi++) {
      const pg = pages[pi];
      const fy = H - 58;
      pg.drawLine({ start: { x: marginX, y: H - fy }, end: { x: W - marginX, y: H - fy }, thickness: 0.6, color: PDFLib.rgb(0.75, 0.80, 0.86) });
      pg.drawText(sanitizeForFont(font, 'Sayfa Onayı — İşyeri Hekimi: ' + (doc.doctorName || '—') + (doc.diplomaInfo ? ('  |  Diploma: ' + doc.diplomaInfo) : '') + (doc.workplaceCertInfo ? ('  |  İH Belge: ' + doc.workplaceCertInfo) : '')), { x: marginX, y: H - fy - 14, size: 7.8, font, color: PDFLib.rgb(0.20, 0.24, 0.34) });
      pg.drawText(sanitizeForFont(font, 'Düzenleme: ' + formatDateTr(todayIsoLocal()) + '   |   Sayfa ' + (pi + 1) + ' / ' + pages.length), { x: marginX, y: H - fy - 27, size: 7.5, font, color: PDFLib.rgb(0.42, 0.48, 0.56) });
      await drawStampAndSignature(pdfDoc, pg, H, {
        checkId: 'pStamp',
        stamp: { x: W - marginX - 115, top: fy + 4, w: 100, h: 38 },
        sign:  { x: W - marginX - 88,  top: fy + 5, w: 58,  h: 40 }
      });
    }

    const bytes = await pdfDoc.save();
    showPdfInTab(bytes, 'pLedgerPdfPreview', win);
    message('pLedgerMsg', 'Resmi Yatay A4 Protokol Defteri (' + pages.length + ' sayfa, satır bazlı hekim/imzalı) yeni sekmede açıldı.', 'success');
  } catch (err) {
    if (win && !win.closed) win.close();
    message('pLedgerMsg', 'PDF hatası: ' + err.message, 'error');
  }
};

window.addEventListener('DOMContentLoaded', () => {
  initSearchClearButtons();
  initEk2ScrollSpy();
});



/* ===== v24 CLEAN: HATASIZ DİKTE AKIŞI, MOBİL ARAMA LİSTESİ & SADELEŞTİRİLMİŞ HIZ ===== */

// Hatalı SpeechRecognition yerine her cihazda çalışan dikte & yapıştırma odaklayıcı
togglePolkVoiceDictation = function() {
  if (polkIsRecording && polkSpeechRec) {
    polkIsRecording = false;
    try { polkSpeechRec.stop(); } catch (e) {}
  }
  const btn = $('btnPolkMic');
  if (btn) { btn.classList.remove('rec'); btn.textContent = '🎙️ Sesli Dikte'; }

  const ta = $('pPasteRaw');
  if (ta) {
    ta.focus();
    try { ta.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
  }

  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || window.innerWidth <= 900;
  const isMac = /Mac/i.test(navigator.platform || '');
  if (isMobile) {
    showToast('Kutu odaklandı: Klavyenizdeki mikrofon simgesiyle konuşun, ardından "AI ile Ayrıştır"a basın.', 'info');
  } else if (isMac) {
    showToast('Kutu odaklandı: Fn tuşuna iki kez basarak veya Docs dikteyle konuşup "AI ile Ayrıştır"a basın.', 'info');
  } else {
    showToast('Kutu odaklandı: Win+H (veya Docs sesle yazma) ile konuşup "AI ile Ayrıştır"a basın.', 'info');
  }
};

// Mobil açılır listelerde (.srch-dd) kaydırma sırasında yanlışlıkla erken kapanmayı önle
(function enhanceMobileSearchDropdowns() {
  let touchScrolling = false;
  document.addEventListener('touchstart', () => { touchScrolling = false; }, { passive: true });
  document.addEventListener('touchmove', () => { touchScrolling = true; }, { passive: true });

  document.addEventListener('click', e => {
    const opt = e.target && e.target.closest ? e.target.closest('.srch-dd .srch-opt[data-id], .srch-dd .srch-opt[data-idx]') : null;
    if (!opt || touchScrolling) return;
    // Dokunmatik cihazlarda mousedown tetiklenmediyse tıklamayı güvenceye al
    const dd = opt.closest('.srch-dd');
    if (dd) dd.classList.remove('open');
  });
})();



/* ===== v25 SUITE: WIZARD & ODAK MODU, ÇOKLU HASTA SEKMESİ, VİZYON AI LAB, İSG-KATİP & KURUL RAPORU ===== */

/* 1. EK-2 ADIM ÇUBUĞU (WIZARD) & ODAK MODU */
let ek2CurrentStep = 'secEmp';
let ek2FocusOn = false;

function wizSelectStep(secId) {
  ek2CurrentStep = secId;
  document.querySelectorAll('#ek2WizardBar .wiz-step').forEach(b => {
    b.classList.toggle('on', b.dataset.sec === secId);
  });
  document.querySelectorAll('#viewEk2 .card').forEach(c => {
    c.classList.toggle('wiz-active', c.id === secId);
    if (c.id === secId) c.classList.remove('collapsed');
  });
  if (ek2FocusOn) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    jumpSec(secId);
  }
}

function toggleEk2FocusMode(enabled) {
  ek2FocusOn = !!enabled;
  document.body.classList.toggle('ek2-focus-mode', ek2FocusOn);
  wizSelectStep(ek2CurrentStep || 'secEmp');
  showToast(ek2FocusOn ? 'Odak Modu açıldı: yalnızca seçili adım gösteriliyor.' : 'Odak Modu kapatıldı: tüm bölümler görünür.', 'info');
}

/* 2. AHBS TARZI ÇOKLU HASTA SEKMESİ */
const PAT_TABS = { list: [{ id: 'p1', label: 'Hasta 1', snapshot: null }], activeId: 'p1', seq: 1 };

function captureEk2Snapshot() {
  return captureFullEk2State();
}

function applyEk2Snapshot(snap) {
  applyFullEk2State(snap);
}

function renderPatientTabs() {
  const host = $('patTabsList');
  if (!host) return;
  host.innerHTML = PAT_TABS.list.map(t => {
    let lbl = t.label;
    if (t.snapshot && t.snapshot.name) {
      const f = t.snapshot.fields || {};
      const by = (f.eBirth || '').slice(0, 4);
      const tc4 = (f.tc || '').replace(/\D/g, '').slice(-4);
      const tag = [by, tc4 ? ('**' + tc4) : ''].filter(Boolean).join(' · ') || t.label;
      lbl = t.snapshot.name.split(' ')[0] + ' (' + tag + ')';
    }
    return '<button type="button" class="pat-tab' + (t.id === PAT_TABS.activeId ? ' on' : '') + '" onclick="switchPatientTab(\'' + escHtml(t.id) + '\')">' +
      '<span>' + escHtml(lbl) + '</span>' +
      (PAT_TABS.list.length > 1 ? '<span class="pat-tab-x" title="Sekmeyi kapat" onclick="event.stopPropagation();closePatientTab(\'' + escHtml(t.id) + '\')">✕</span>' : '') +
      '</button>';
  }).join('');
}

function addNewPatientTab() {
  const cur = PAT_TABS.list.find(x => x.id === PAT_TABS.activeId);
  if (cur) cur.snapshot = captureEk2Snapshot();
  PAT_TABS.seq++;
  const newId = 'p' + PAT_TABS.seq;
  PAT_TABS.list.push({ id: newId, label: 'Hasta ' + PAT_TABS.seq, snapshot: null });
  PAT_TABS.activeId = newId;
  clearAllForNewPerson();
  renderPatientTabs();
  showToast('Yeni hasta sekmesi açıldı.', 'info');
}

function switchPatientTab(id) {
  if (id === PAT_TABS.activeId) return;
  const cur = PAT_TABS.list.find(x => x.id === PAT_TABS.activeId);
  if (cur) cur.snapshot = captureEk2Snapshot();
  const next = PAT_TABS.list.find(x => x.id === id);
  if (!next) return;
  PAT_TABS.activeId = id;
  if (next.snapshot) {
    applyEk2Snapshot(next.snapshot);
  } else {
    clearAllForNewPerson();
  }
  renderPatientTabs();
}

function closePatientTab(id) {
  if (PAT_TABS.list.length <= 1) return;
  const idx = PAT_TABS.list.findIndex(x => x.id === id);
  if (idx === -1) return;
  PAT_TABS.list.splice(idx, 1);
  if (PAT_TABS.activeId === id) {
    const fallback = PAT_TABS.list[Math.max(0, idx - 1)];
    PAT_TABS.activeId = fallback.id;
    if (fallback.snapshot) applyEk2Snapshot(fallback.snapshot);
    else clearAllForNewPerson();
  }
  renderPatientTabs();
}

/* 4. İSG-KATİP ÖRNEK CSV ŞABLONU */
function downloadIsgKatipSample() {
  if (!window.XLSX) return;
  const rows = [
    ['Calisan TC', 'Calisan Ad Soyad', 'Gorevi', 'Bolumu', 'Ise Giris Tarihi'],
    ['10000000146', 'Örnek Çalışan', 'Operatör', 'Üretim', formatDateTr(todayIsoLocal())]
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'ISG_KATIP_LISTE');
  XLSX.writeFile(wb, 'ISG_KATIP_ORNEK_LISTE.xlsx');
  showToast('İSG-KATİP uyumlu örnek liste indirildi.', 'success');
}

/* 5. YILLIK DEĞERLENDİRME & KURUL ÖZETİ PDF */
async function openCouncilSummaryPdf() {
  if (!polkLedgerRows.length) return message('pLedgerMsg', 'Önce "Defteri Getir" ile en az 1 kayıt listeleyiniz.', 'error');
  const win = openPreviewTab();
  message('pLedgerMsg', 'Yıllık Kurul Özeti PDF hazırlanıyor...', 'info');
  try {
    if (!ek3FontB64) ek3FontB64 = pdfAssets ? pdfAssets.fontB64 : await getCachedAsset('font_tr', 'getPdfFontData');
    const pdfDoc = await PDFLib.PDFDocument.create();
    pdfDoc.registerFontkit(fontkit);
    const font = await pdfDoc.embedFont(b64ToBytes(ek3FontB64), { subset: true });
    const page = pdfDoc.addPage([595.28, 841.89]);
    const H = page.getHeight();

    const cid = val('pCompany');
    const co = companies.find(c => String(c.id) === cid);
    const coName = co ? (co.name + (co.sgk ? ' (SGK: ' + co.sgk + ')' : '')) : 'Tüm İşyerleri';
    const rangeTxt = (val('pFrom') || val('pTo')) ? (formatDateTr(val('pFrom')||'...') + ' – ' + formatDateTr(val('pTo')||'...')) : 'Tüm Tarihler';
    const doc = getDoctorInfo();
    const s = polkLedgerStats;

    drawPdfHeaderBar(page, font, H, 'İŞ SAĞLIĞI VE GÜVENLİĞİ KURULU — DÖNEMSEL FAALİYET ÖZETİ', '6331 Sayılı Kanun Kapsamında Kurul Bilgilendirme ve Değerlendirme Raporu');
    let y = 88;
    y = drawPdfSecTitle(page, font, H, y, '1. İŞYERİ, DÖNEM VE İŞYERİ HEKİMİ BİLGİLERİ');
    y = drawPdfKVRow(page, font, H, y, [['İşyeri', coName], ['Rapor Dönemi', rangeTxt]]);
    y = drawPdfKVRow(page, font, H, y, [['İşyeri Hekimi', doc.doctorName || '—'], ['Diploma / İH Belge', [doc.diplomaInfo, doc.workplaceCertInfo].filter(Boolean).join(' / ') || '—']]);

    y += 8;
    y = drawPdfSecTitle(page, font, H, y, '2. SAĞLIK GÖZETİMİ VE POLİKLİNİK İSTATİSTİKLERİ (ANONİM ÖZET)');
    y = drawPdfKVRow(page, font, H, y, [['Toplam İşlem', String(s.total || polkLedgerRows.length)], ['Poliklinik / Revir', String(s.poliklinik || 0)], ['İşe Giriş / Periyodik', String(s.ek2 || 0)]]);
    y = drawPdfKVRow(page, font, H, y, [['İşe Dönüş', String(s.iseDonus || 0)], ['Forklift / Sürücü', String(s.forklift || 0)], ['İş Kazası / Sevk', String((s.kaza || 0) + ' / ' + (s.sevk || 0))]]);

    // En sık 5 tanı (KVKK uyumlu sayısal dağılım)
    const diagCounts = {};
    polkLedgerRows.forEach(r => {
      const d = String(r.diagnosis || '').trim();
      if (d) diagCounts[d] = (diagCounts[d] || 0) + 1;
    });
    const topDiags = Object.entries(diagCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const diagSummary = topDiags.length
      ? topDiags.map(([k, v], i) => (i + 1) + '. ' + k + ' (' + v + ' başvuru)').join('   |   ')
      : 'Seçili dönemde kayıtlı tanı özeti bulunmuyor.';

    y += 8;
    y = drawPdfSecTitle(page, font, H, y, '3. ÖNE ÇIKAN BAŞVURU VE TANI DAĞILIMI');
    y = drawPdfTextBlock(page, font, H, y, 76, diagSummary);

    y += 8;
    y = drawPdfSecTitle(page, font, H, y, '4. İŞYERİ HEKİMİ KURUL DEĞERLENDİRMESİ VE ÖNERİLER');
    const noteAuto = 'Dönem içi sağlık gözetimi ve poliklinik kayıtları düzenli olarak tutulmaktadır. Süresi yaklaşan periyodik muayenelerin planlanması, riskli bölümlerde KKD kullanımının sürdürülmesi ve iş kazası bildirim sürelerinin (3 iş günü) titizlikle takip edilmesi önerilir.';
    y = drawPdfTextBlock(page, font, H, y, 90, noteAuto);

    y += 12;
    drawPdfBox(page, 36, y, 523, 64, H, null, PDFLib.rgb(0.80, 0.84, 0.88));
    page.drawText(sanitizeForFont(font, 'Düzenleyen İşyeri Hekimi: ' + (doc.doctorName || '—')), { x: 46, y: H - y - 18, size: 9, font, color: PDFLib.rgb(0.12, 0.11, 0.29) });
    page.drawText(sanitizeForFont(font, 'Tarih: ' + formatDateTr(todayIsoLocal())), { x: 46, y: H - y - 36, size: 8.5, font, color: PDFLib.rgb(0.35, 0.40, 0.48) });
    await drawStampAndSignature(pdfDoc, page, H, { checkId: 'pStamp', stamp: { x: 420, top: y + 10, w: 100, h: 40 }, sign: { x: 446, top: y + 12, w: 58, h: 42 } });

    const bytes = await pdfDoc.save();
    showPdfInTab(bytes, 'pLedgerPdfPreview', win);
    message('pLedgerMsg', 'Yıllık Kurul Özeti PDF yeni sekmede açıldı.', 'success');
  } catch (err) {
    if (win && !win.closed) win.close();
    message('pLedgerMsg', 'Kurul PDF hatası: ' + err.message, 'error');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  renderPatientTabs();
});

