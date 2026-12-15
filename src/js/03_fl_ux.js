/* ===== v11: FORKLİFT / SÜRÜCÜ OLUR (EK-1) MODÜLÜ ===== */
const FORKLIFT_MAP = {
  text: [
    { id:'tc', x:174, baseline:73.3, w:198, size:9.5, lines:1, bold:true },
    { id:'name', x:174, baseline:85.0, w:198, size:9.5, lines:1, bold:true },
    { id:'fatherName', x:174, baseline:96.6, w:198, size:9.5, lines:1, bold:true },
    { id:'birthDate', x:174, baseline:108.3, w:198, size:9.5, lines:1, bold:true },
    { id:'bloodGroup', x:174, baseline:119.9, w:198, size:9.5, lines:1, bold:true },
    { id:'organization', x:196, baseline:152.4, w:268, size:9, lines:1, bold:true },
    { id:'dateNo', x:174, baseline:164.1, w:298, size:9, lines:1, bold:true },
    { id:'restrictionCodes', x:174, baseline:298.7, w:290, size:9, lines:1, bold:true },
    { id:'doctorName', x:342, baseline:264.0, w:140, size:8.5, lines:1, bold:true }
  ],
  diagLines: [
    { x:74, baseline:220.3, w:206 },
    { x:48, baseline:230.8, w:232 },
    { x:48, baseline:241.2, w:232 }
  ],
  decLines: [
    { x:84, baseline:251.7, w:196 },
    { x:48, baseline:262.1, w:232 },
    { x:48, baseline:276.0, w:126 }
  ],
  marks: {
    ok: [486.4, 197.2, 208.8],
    refer: [486.6, 215.1, 226.5]
  },
  stampBox: { x: 364, top: 266, w: 94, h: 31 },
  signBox:  { x: 388, top: 265, w: 56, h: 33 }
};

let flTemplateB64 = '', flCurrentId = '', flRows = [];

function initFlUi() {
  $('flBlood').innerHTML = '<option value="">Seçiniz</option>' + EK3_BLOOD.map(b => '<option>' + b + '</option>').join('');
  flSyncDecisionText();
}

function flFillCompanies() {
  if (!$('flCompany').value && $('company').value) $('flCompany').value = $('company').value; syncCompanySearchUi();
  if (!$('flOrg').value) {
    const co = companies.find(c => String(c.id) === val('flCompany'));
    if (co) $('flOrg').value = co.name + ' İSGB';
  }
}

function flTab(t) {
  $('flSingle').style.display = t === 'single' ? 'block' : 'none';
  $('flBulk').style.display = t === 'bulk' ? 'block' : 'none';
  $('flTabSingle').classList.toggle('on', t === 'single');
  $('flTabBulk').classList.toggle('on', t === 'bulk');
}

const FL_DEFAULT_DIAG = 'OPERATÖRLÜK İŞİNDE BEDENEN VE RUHEN ÇALIŞMAYA ELVERİŞLİDİR.';
const FL_DEFAULT_DEC  = 'KİŞİSEL KORUYUCU DONANIM KULLANMAK ŞARTIYLA ÇALIŞMAYA ELVERİŞLİDİR.';

function flFillNormal(which) {
  if (which === 'diag' || !which) $('flDiag').value = FL_DEFAULT_DIAG;
  if (which === 'dec' || !which) $('flDecisionText').value = FL_DEFAULT_DEC;
}

function flSyncDecisionText() {
  const d = document.querySelector('input[name="flDecision"]:checked');
  const v = d ? d.value : 'ok';
  if (v === 'ok') {
    if (!$('flDiag').value.trim() || $('flDiag').value.trim() === 'Uzman hekim değerlendirmesi uygundur.') $('flDiag').value = FL_DEFAULT_DIAG;
    $('flDecisionText').value = FL_DEFAULT_DEC;
  } else {
    if (!$('flDiag').value.trim() || $('flDiag').value.trim() === FL_DEFAULT_DIAG) $('flDiag').value = 'Uzman hekim değerlendirmesi uygundur.';
    $('flDecisionText').value = 'Uzman tabip muayenesi gerekir';
  }
}

function flToggleCode(code) {
  const el = $('flCodes');
  const cur = el.value.trim();
  if (!cur || cur === 'Yok') { el.value = code; return; }
  if (cur.indexOf(code) !== -1) return;
  el.value = cur + ', ' + code;
}

function flClearAll() {
  ['flTc','flName','flFather','flBirth','flBlood','flNo','flCodes','flDiag','flDecisionText'].forEach(id => $(id).value = '');
  $('flDate').value = todayIsoLocal();
  document.querySelectorAll('input[name="flDecision"]').forEach(r => r.checked = (r.value === 'ok'));
  flSyncDecisionText();
  flCurrentId = '';
  $('flResult').innerHTML = ''; $('flPreview').innerHTML = '';
  message('flMsg', '', ''); message('flSearchMsg', '', '');
}

async function flSearch() {
  flCurrentId = '';
  const tc = val('flTc'), cid = val('flCompany');
  if (!cid || !/^\d{11}$/.test(tc)) return message('flSearchMsg', 'Şirket ve 11 haneli T.C. giriniz.', 'error');
  message('flSearchMsg', 'Sorgulanıyor...', 'info');
  try {
    const emp = await callGas('searchEmployee', tc, cid);
    if (!emp.found) return message('flSearchMsg', 'Kayıtlı değil; bilgileri elle doldurabilirsiniz.', 'info');
    $('flName').value = emp.name || '';
    $('flBirth').value = emp.birthDate || '';
    const last = await callGas('findLatestRecordByTc', tc).catch(() => null);
    if (last && last.found) {
      const h = last.record.personalAndWorkHistory || {};
      if (h.bloodGroup) $('flBlood').value = h.bloodGroup;
    }
    message('flSearchMsg', 'Çalışan bilgileri getirildi.', 'success');
  } catch (err) { message('flSearchMsg', err.message, 'error'); }
}

function flCollect() {
  const co = companies.find(c => String(c.id) === val('flCompany')) || { id:'', name:'' };
  const d = document.querySelector('input[name="flDecision"]:checked');
  return {
    id: flCurrentId,
    company: co,
    employee: { tc: val('flTc'), name: val('flName'), birthDate: $('flBirth').value, occupation: 'Forklift Operatörü' },
    fatherName: val('flFather'),
    bloodGroup: val('flBlood'),
    examDate: val('flDate'),
    reportNo: val('flNo'),
    organization: val('flOrg') || (co.name ? co.name + ' İSGB' : ''),
    decision: d ? d.value : 'ok',
    diagnosis: val('flDiag'),
    decisionText: val('flDecisionText'),
    restrictionCodes: val('flCodes'),
    doctorName: getDoctorInfo().doctorName
  };
}

function flProblems(rec) {
  const p = [];
  if (!rec.company.id) p.push('Şirket seçilmedi');
  if (!/^\d{11}$/.test(rec.employee.tc)) p.push('T.C. 11 hane olmalı');
  if (!rec.employee.name) p.push('Ad soyad boş');
  if (!rec.examDate) p.push('Rapor tarihi boş');
  return p;
}

function drawMultiLineSpots(page, font, H, spots, rawText, size) {
  const txt = sanitizeForFont(font, rawText);
  if (!txt) return;
  const words = txt.split(' ');
  let wIdx = 0;
  for (let sIdx = 0; sIdx < spots.length && wIdx < words.length; sIdx++) {
    const sp = spots[sIdx];
    let cur = '';
    while (wIdx < words.length) {
      const test = cur ? (cur + ' ' + words[wIdx]) : words[wIdx];
      if (!cur || font.widthOfTextAtSize(test, size) <= sp.w) { cur = test; wIdx++; }
      else break;
    }
    if (sIdx === spots.length - 1 && wIdx < words.length) cur = ellipsize(font, cur, sp.w, size);
    page.drawText(cur, { x: sp.x, y: H - sp.baseline, size, font, color: PDFLib.rgb(0,0,0) });
  }
}

async function buildForkliftPdfBytes(rec) {
  if (!flTemplateB64) flTemplateB64 = await getCachedAsset('tpl_forklift', 'getForkliftTemplateData');
  if (!ek3FontB64) ek3FontB64 = pdfAssets ? pdfAssets.fontB64 : await getCachedAsset('font_tr', 'getPdfFontData');
  const pdfDoc = await PDFLib.PDFDocument.load(b64ToBytes(flTemplateB64));
  pdfDoc.registerFontkit(fontkit);
  const font = await pdfDoc.embedFont(b64ToBytes(ek3FontB64), { subset: true });
  const page = pdfDoc.getPages()[0], H = page.getHeight(), warnings = [];

  const dateNo = [formatDateTr(rec.examDate), rec.reportNo ? ('No: ' + rec.reportNo) : ''].filter(Boolean).join(' / ');
  const stampOn = $('flStamp') && $('flStamp').checked && stampAssets && stampAssets.kase;
  const v = {
    tc: rec.employee.tc,
    name: rec.employee.name,
    fatherName: rec.fatherName,
    birthDate: formatDateTr(rec.employee.birthDate),
    bloodGroup: rec.bloodGroup,
    organization: rec.organization,
    dateNo: dateNo,
    restrictionCodes: rec.restrictionCodes,
    doctorName: stampOn ? '' : rec.doctorName
  };

  FORKLIFT_MAP.text.forEach(f => drawField(page, font, H, f, v[f.id], warnings));
  drawMultiLineSpots(page, font, H, FORKLIFT_MAP.diagLines, rec.diagnosis, 8.5);
  drawMultiLineSpots(page, font, H, FORKLIFT_MAP.decLines, rec.decisionText, 8.5);

  const mk = FORKLIFT_MAP.marks[rec.decision === 'refer' ? 'refer' : 'ok'];
  if (mk) drawX(page, font, H, mk[0], mk[1], mk[2]);

  await drawStampAndSignature(pdfDoc, page, H, { checkId: 'flStamp', stamp: FORKLIFT_MAP.stampBox, sign: FORKLIFT_MAP.signBox });
  return { bytes: await pdfDoc.save(), warnings };
}

async function flPreview() {
  const rec = flCollect(), pr = flProblems(rec);
  if (pr.length) return message('flMsg', 'Eksik: ' + pr.join(', '), 'error');
  const win = openPreviewTab();
  message('flMsg', 'PDF önizleme hazırlanıyor...', 'info');
  try {
    const r = await buildForkliftPdfBytes(rec);
    await renderPdfPreview(r.bytes, 'flPreview', win);
    message('flMsg', 'Önizleme yeni sekmede açıldı.' + pdfWarnSuffix(r.warnings), 'success');
  } catch (err) { if (win && !win.closed) win.close(); message('flMsg', err.message, 'error'); }
}

async function flSave() {
  const rec = flCollect(), pr = flProblems(rec);
  if (pr.length) return message('flMsg', 'Eksik: ' + pr.join(', '), 'error');
  message('flMsg', 'Kaydediliyor ve arşivleniyor...', 'info');
  try {
    const r = await buildForkliftPdfBytes(rec);
    const s = await callGas('saveAndArchiveForklift', { record: rec, pdfBase64: bytesToB64(r.bytes) });
    flCurrentId = s.id;
    autoLogPoliklinikFromFl(rec, s.id);
    $('flResult').innerHTML = '<div class="pdf-result"><b>✓ Forklift / Sürücü Olur Belgesi Arşivlendi</b><br><a class="pdf-link" href="' + escHtml(s.url) + '" target="_blank">PDF\'i Aç</a></div>';
    message('flMsg', s.message, 'success');
    await renderPdfPreview(r.bytes, 'flPreview');
  } catch (err) { message('flMsg', err.message, 'error'); }
}

/* FORKLİFT TOPLU EXCEL & PARALEL ÜRETİM */
function downloadFlExcelTemplate() {
  if (!window.XLSX) return;
  const headers = ['TC Kimlik No', 'Ad Soyad', 'Baba Adı', 'Doğum Tarihi', 'Kan Grubu', 'Rapor Tarihi', 'Rapor No', 'Düzenleyen Kuruluş', 'Kısıtlama Kodu'];
  const sample = ['10000000146', 'Örnek Operatör', 'Ahmet', '15.05.1990', 'A Rh+', formatDateTr(todayIsoLocal()), '2026/01', 'Örnek İSGB', ''];
  const ws = XLSX.utils.aoa_to_sheet([headers, sample]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'FORKLIFT_EK1');
  XLSX.writeFile(wb, 'FORKLIFT_SURUCU_OLUR_SABLONU.xlsx');
}

async function onFlExcelFile(input) {
  const file = input.files && input.files[0]; if (!file) return;
  const cid = val('flCompany');
  if (!cid) { message('flBulkMsg', 'Önce üst şeritten İşyeri seçiniz.', 'error'); input.value = ''; return; }
  try { await openExcelMapper(file, 'fl'); }
  catch (err) { message('flBulkMsg', 'Excel hatası: ' + err.message, 'error'); }
  finally { input.value = ''; }
}

function loadRowsIntoFlTable(rawRows) {
  const defDate = val('flBulkDate') || todayIsoLocal();
  const co = companies.find(c => String(c.id) === val('flCompany'));
  const defOrg = val('flBulkOrg') || (co ? co.name + ' İSGB' : '');
  flRows = rawRows.map(x => ({
    ...x,
    examDate: x.examDate || defDate,
    organization: x.organization || defOrg,
    decision: 'ok',
    diagnosis: FL_DEFAULT_DIAG,
    decisionText: FL_DEFAULT_DEC,
    restrictionCodes: x.restrictionCodes || '',
    sel: true,
    done: false,
    status: ''
  }));
  $('flBulkInfo').innerHTML = '<b>' + flRows.length + '</b> kişi yüklendi.';
  $('flBulkTools').style.display = flRows.length ? 'flex' : 'none';
  $('flRunBtn').style.display = flRows.length ? 'inline-block' : 'none';
  $('flBulkLinks').innerHTML = '';
  flRender();
}

function flRender() {
  const optBlood = cur => '<option value="">—</option>' + EK3_BLOOD.map(v => '<option' + (v === cur ? ' selected' : '') + '>' + v + '</option>').join('');
  let h = '<table class="e3-table"><thead><tr><th class="sticky-col">Seç / Ad Soyad</th><th>T.C.</th><th>Baba Adı</th><th>Doğum</th><th>Kan</th><th>Tarih</th><th>Rapor No</th><th>Kuruluş</th><th>Karar</th><th>Kısıtlama Kodu</th><th>Sonuç</th></tr></thead><tbody>';
  flRows.forEach((r, i) => {
    h += '<tr' + (r.done ? ' class="done"' : '') + '>' +
      '<td class="sticky-col"><label style="display:flex;align-items:center;gap:6px;margin:0;cursor:pointer"><input type="checkbox" onchange="flRows['+i+'].sel=this.checked"' + (r.sel ? ' checked' : '') + '><b>' + escHtml(r.name) + '</b></label></td>' +
      '<td>' + escHtml(r.tc) + '</td>' +
      '<td><input value="' + escHtml(r.fatherName || '') + '" oninput="flRows['+i+'].fatherName=this.value" style="width:95px" placeholder="Baba adı"></td>' +
      '<td><input type="date" value="' + escHtml(r.birthDate || '') + '" onchange="flRows['+i+'].birthDate=this.value"></td>' +
      '<td><select onchange="flRows['+i+'].bloodGroup=this.value">' + optBlood(r.bloodGroup) + '</select></td>' +
      '<td><input type="date" value="' + escHtml(r.examDate || '') + '" onchange="flRows['+i+'].examDate=this.value"></td>' +
      '<td><input value="' + escHtml(r.reportNo || '') + '" oninput="flRows['+i+'].reportNo=this.value" style="width:80px"></td>' +
      '<td><input value="' + escHtml(r.organization || '') + '" oninput="flRows['+i+'].organization=this.value" style="width:130px"></td>' +
      '<td><select onchange="flRows['+i+'].decision=this.value;flRows['+i+'].decisionText=this.value===\'ok\'?FL_DEFAULT_DEC:\'Uzman tabip muayenesi gerekir\';"><option value="ok"' + (r.decision === 'ok' ? ' selected' : '') + '>Sürücü Olabilir</option><option value="refer"' + (r.decision === 'refer' ? ' selected' : '') + '>Uzman Sevk</option></select></td>' +
      '<td><input value="' + escHtml(r.restrictionCodes || '') + '" oninput="flRows['+i+'].restrictionCodes=this.value" style="width:110px" placeholder="01.01 vb."></td>' +
      '<td>' + escHtml(r.status) + '</td></tr>';
  });
  $('flTable').innerHTML = h + '</tbody></table>';
}

function flBulkApplyOrg() { const o = val('flBulkOrg'); if (!o) return; flRows.filter(r => r.sel).forEach(r => r.organization = o); flRender(); }
function flBulkApplyDate() { const d = val('flBulkDate'); if (!d) return; flRows.filter(r => r.sel).forEach(r => r.examDate = d); flRender(); }
function flBulkAllOk() { flRows.filter(r => r.sel).forEach(r => { r.decision = 'ok'; r.diagnosis = FL_DEFAULT_DIAG; r.decisionText = FL_DEFAULT_DEC; }); flRender(); }

async function flBulkRun() {
  const sel = flRows.filter(r => r.sel);
  const co = companies.find(c => String(c.id) === val('flCompany'));
  if (!sel.length || !co) return message('flBulkMsg', 'Şirket ve en az bir satır seçiniz.', 'error');

  $('flRunBtn').disabled = true;
  $('flBulkLinks').innerHTML = '';

  message('flBulkMsg', '1/2 Çalışanlar veritabanına kaydediliyor (' + sel.length + ' kişi)...', 'info');
  try {
    await saveEmployeeListToDb(co.id, sel.map(r => ({
      tc: r.tc, name: r.name, birthDate: r.birthDate || '', gender: r.gender || '',
      phone: r.phone || '', occupation: r.occupation || 'Forklift Operatörü', department: r.department || ''
    })));
  } catch (err) {
    $('flRunBtn').disabled = false;
    return message('flBulkMsg', 'Personel kayıt hatası: ' + err.message, 'error');
  }

  if (!flTemplateB64) flTemplateB64 = await getCachedAsset('tpl_forklift', 'getForkliftTemplateData');
  if (!ek3FontB64) ek3FontB64 = pdfAssets ? pdfAssets.fontB64 : await getCachedAsset('font_tr', 'getPdfFontData');

  const doctor = getDoctorInfo().doctorName;
  let ok = 0, fail = 0, doneCount = 0, cursor = 0;
  const links = [];
  bulkPdfBytesStore.fl = [];
  if ($('flMergeBtn')) $('flMergeBtn').style.display = 'none';

  async function worker() {
    while (cursor < sel.length) {
      const idx = cursor++;
      const r = sel[idx];
      try {
        const rec = {
          id: '', company: { id: co.id, name: co.name },
          employee: { tc: r.tc, name: r.name, birthDate: r.birthDate || '', occupation: r.occupation || 'Forklift Operatörü' },
          fatherName: r.fatherName || '', bloodGroup: r.bloodGroup || '',
          examDate: r.examDate || todayIsoLocal(), reportNo: r.reportNo || '',
          organization: r.organization || (co.name + ' İSGB'),
          decision: r.decision || 'ok',
          diagnosis: r.diagnosis || FL_DEFAULT_DIAG,
          decisionText: r.decisionText || FL_DEFAULT_DEC,
          restrictionCodes: r.restrictionCodes || '',
          doctorName: doctor
        };
        const pdf = await buildForkliftPdfBytes(rec);
        const saved = await callGasRetry('saveAndArchiveForklift', { record: rec, pdfBase64: bytesToB64(pdf.bytes) });
        bulkPdfBytesStore.fl.push(pdf.bytes);
        r.status = '✓ Arşivlendi'; r.done = true; r.sel = false; ok++;
        links.push('<a href="' + escHtml(saved.url) + '" target="_blank" style="margin-right:10px">' + escHtml(r.name) + '</a>');
      } catch (err) {
        r.status = '✗ ' + err.message; fail++;
      } finally {
        doneCount++;
        message('flBulkMsg', 'Paralel Forklift (EK-1) üretimi: ' + doneCount + '/' + sel.length + ' tamamlandı...', 'info');
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, sel.length) }, worker));

  flRender();
  $('flRunBtn').disabled = false;
  if (bulkPdfBytesStore.fl.length && $('flMergeBtn')) $('flMergeBtn').style.display = 'inline-block';
  if (links.length) {
    $('flBulkLinks').innerHTML = '<div class="pdf-result"><b>Üretilen Forklift / Sürücü Olur PDF Dosyaları:</b><div style="margin-top:6px;line-height:1.8">' + links.join('') + '</div></div>';
  }
  message('flBulkMsg', ok + ' belge üretilip arşivlendi' + (fail ? ', ' + fail + ' hata' : '') + '.', fail ? 'error' : 'success');
}



/* ===== v14: UX BİRLİĞİ, EK-3 UYARILARI, TOPLU PDF BİRLEŞTİRME, KAYIP KORUMASI & KISAYOLLAR ===== */
const bulkPdfBytesStore = { ek3: [], fl: [] };

async function openMergedBulkPdf(kind) {
  const list = bulkPdfBytesStore[kind] || [];
  if (!list.length) return showToast('Birleştirilecek üretilmiş PDF bulunamadı.');
  const win = openPreviewTab();
  try {
    const merged = await PDFLib.PDFDocument.create();
    for (let i = 0; i < list.length; i++) {
      const src = await PDFLib.PDFDocument.load(list[i]);
      const pages = await merged.copyPages(src, src.getPageIndices());
      pages.forEach(p => merged.addPage(p));
    }
    const outBytes = await merged.save();
    showPdfInTab(outBytes, kind === 'ek3' ? 'e3BulkLinks' : 'flBulkLinks', win);
  } catch (err) {
    if (win && !win.closed) win.close();
    showToast('PDF birleştirme hatası: ' + err.message);
  }
}

/* TÜM MODÜLLERDE ARANABİLİR İŞYERİ SEÇİCİ */
const CO_SEARCH_PAIRS = [
  ['company', 'companySearch', 'companyDd'],
  ['e3Company', 'e3CompanySearch', 'e3CompanyDd'],
  ['rCompany', 'rCompanySearch', 'rCompanyDd'],
  ['flCompany', 'flCompanySearch', 'flCompanyDd'],
  ['kCompany', 'kCompanySearch', 'kCompanyDd'],
  ['sCompany', 'sCompanySearch', 'sCompanyDd'],
  ['pCompany', 'pCompanySearch', 'pCompanyDd'],
  ['empCompany', 'empCompanySearch', 'empCompanyDd']
];

const _origSyncCoUi = syncCompanySearchUi;
syncCompanySearchUi = function() {
  CO_SEARCH_PAIRS.forEach(([selId, inpId]) => {
    const inp = $(inpId);
    if (!inp) return;
    const cid = val(selId);
    const co = companies.find(c => String(c.id) === cid);
    inp.value = co ? co.name : '';
  });
};

function bindExtraSearchableCompanies() {
  CO_SEARCH_PAIRS.slice(1).forEach(([selId, inpId, ddId]) => {
    const inp = $(inpId), dd = $(ddId);
    if (!inp || !dd || inp.dataset.ready) return;
    inp.dataset.ready = '1';

    function renderDd(filterText) {
      const q = String(filterText || '').trim().toLocaleLowerCase('tr');
      const hits = companies.filter(c => !q || String(c.name || '').toLocaleLowerCase('tr').includes(q)).slice(0, 40);
      if (!hits.length) {
        dd.innerHTML = '<div class="srch-opt"><small>Eşleşen işyeri bulunamadı</small></div>';
      } else {
        dd.innerHTML = hits.map(c =>
          '<div class="srch-opt" data-id="' + escHtml(c.id) + '"><b>' + escHtml(c.name) + '</b>' +
          (c.sgk ? '<small>SGK: ' + escHtml(c.sgk) + '</small>' : '') + '</div>'
        ).join('');
        dd.querySelectorAll('.srch-opt[data-id]').forEach(el => {
          el.onmousedown = e => {
            e.preventDefault();
            $(selId).value = el.dataset.id;
            syncCompanySearchUi();
            dd.classList.remove('open');
            $(selId).dispatchEvent(new Event('change', { bubbles: true }));
          };
        });
      }
      dd.classList.add('open');
    }

    inp.addEventListener('focus', () => { inp.select(); renderDd(''); });
    inp.addEventListener('input', () => { if (!inp.value.trim()) $(selId).value = ''; renderDd(inp.value); });
    inp.addEventListener('blur', () => setTimeout(() => { dd.classList.remove('open'); syncCompanySearchUi(); }, 160));
  });
}

/* TÜM MODÜLLERDE ANLIK (0 ms) AD-SOYAD / T.C. ARAMA */
function bindInstantPersonSearchTo(inpId, ddId, compSelId, searchFn) {
  const inp = $(inpId), dd = $(ddId);
  if (!inp || !dd || inp.dataset.dirReady) return;
  inp.dataset.dirReady = '1';

  inp.addEventListener('input', () => {
    const q = inp.value.trim();
    if (/^\d{11}$/.test(q) || q.length < 2) { dd.classList.remove('open'); return; }
    const hits = filterDirectory(q);
    if (!hits.length) { dd.classList.remove('open'); return; }
    const compMap = {};
    companies.forEach(c => compMap[String(c.id)] = c.name);
    dd.innerHTML = hits.map((p, idx) =>
      '<div class="srch-opt" data-idx="' + idx + '"><b>' + escHtml(p.name) + '</b>' +
      '<small>' + escHtml(p.tc) + ' · ' + escHtml(compMap[String(p.cid)] || 'Şirket') + (p.occ ? ' · ' + escHtml(p.occ) : '') + '</small></div>'
    ).join('');
    dd.querySelectorAll('.srch-opt').forEach(el => {
      el.onmousedown = e => {
        e.preventDefault();
        const p = hits[Number(el.dataset.idx)];
        if (!p) return;
        dd.classList.remove('open');
        $(compSelId).value = p.cid;
        syncCompanySearchUi();
        inp.value = p.tc;
        searchFn();
      };
    });
    dd.classList.add('open');
  });
  inp.addEventListener('blur', () => setTimeout(() => dd.classList.remove('open'), 160));
}

/* EK-3 CANLI KLİNİK UYARI ŞERİDİ */
function updateE3ClinicalAlerts() {
  const host = $('e3ClinicalAlerts');
  if (!host) return;
  const alerts = [];

  if (val('e3Tet') === 'Var' && val('e3TetYear')) {
    const y = parseInt(val('e3TetYear'), 10);
    if (y > 1950) {
      const yrs = new Date().getFullYear() - y;
      if (yrs >= 10) alerts.push({ cls: 'crit', msg: '💉 Tetanoz aşısı ' + yrs + ' yıl önce (' + y + '): Rapel süresi dolmuş.' });
      else if (yrs >= 5) alerts.push({ cls: 'warn', msg: '💉 Tetanoz aşısı ' + yrs + ' yıl önce (' + y + '): Riskli işlerde rapel değerlendirilebilir.' });
    }
  }
  if (val('e3Fa') === 'Var' && val('e3FaDate')) {
    const diff = Math.ceil((new Date(val('e3FaDate')).getTime() - Date.now()) / 86400000);
    if (diff < 0) alerts.push({ cls: 'crit', msg: '🩹 İlkyardımcı sertifikası süresi dolmuş (' + formatDateTr(val('e3FaDate')) + ').' });
    else if (diff <= 90) alerts.push({ cls: 'warn', msg: '🩹 İlkyardımcı sertifikası ' + diff + ' gün içinde doluyor.' });
  }
  const hasBad = EK3_ROWS.some(([k]) => {
    const c = document.querySelector('input[name="e3r_' + k + '"]:checked');
    return c && (c.value === 'Çalışamaz' || c.value === 'Sevk');
  });
  if (hasBad) {
    alerts.push({ cls: 'info', msg: '🛡️ "Çalışamaz / Sevk" seçili: İşverene gidecek açıklama kutusuna tanı veya ilaç adı yazmadığınızdan emin olun.' });
  }

  host.innerHTML = alerts.map(a => '<div class="al-item ' + a.cls + '">' + escHtml(a.msg) + '</div>').join('');
  host.classList.toggle('show', alerts.length > 0);
}

/* KAYDEDİLMEMİŞ DEĞİŞİKLİK KORUMASI (beforeunload) & KLAVYE KISAYOLLARI (Ctrl+P / Ctrl+S) */
let formIsDirty = false;
document.addEventListener('input', e => {
  if (e.target && e.target.closest('#viewEk2')) formIsDirty = true;
  if (e.target && e.target.closest('#viewEk3')) updateE3ClinicalAlerts();
});
document.addEventListener('change', e => {
  if (e.target && e.target.closest('#viewEk3')) updateE3ClinicalAlerts();
});
window.addEventListener('beforeunload', e => {
  if (formIsDirty && val('eName')) {
    e.preventDefault();
    e.returnValue = '';
  }
});

document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = String(e.key || '').toLowerCase();
  if (k === 'p') {
    e.preventDefault();
    if ($('viewEk2').classList.contains('active')) previewPdfOnly();
    else if ($('viewEk3').classList.contains('active') && $('e3Single').style.display !== 'none') e3Preview();
    else if ($('viewRet').classList.contains('active')) retPreview();
    else if ($('viewFl').classList.contains('active') && $('flSingle').style.display !== 'none') flPreview();
  } else if (k === 's') {
    e.preventDefault();
    if ($('viewEk2').classList.contains('active')) saveAndGeneratePdf();
    else if ($('viewEk3').classList.contains('active') && $('e3Single').style.display !== 'none') e3Save();
    else if ($('viewRet').classList.contains('active')) retSave();
    else if ($('viewFl').classList.contains('active') && $('flSingle').style.display !== 'none') flSave();
  }
});

/* initApp sonrası v14 bağlayıcılarını çalıştır */
window.addEventListener('DOMContentLoaded', () => {
  bindExtraSearchableCompanies();
  bindInstantPersonSearchTo('e3Tc', 'e3TcDd', 'e3Company', e3Search);
  bindInstantPersonSearchTo('rTc', 'rTcDd', 'rCompany', retSearch);
  bindInstantPersonSearchTo('flTc', 'flTcDd', 'flCompany', flSearch);
});


