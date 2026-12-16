/* ===== EK-3 MODÜLÜ ===== */
const EK3_MAP = { text:[{id:'facility',x:103,top:123,bottom:143,w:185,size:10,lines:1,bold:true},{id:'date',x:373,top:123,bottom:143,w:190,size:10,lines:1,bold:true},{id:'name',x:103,top:143,bottom:163,w:185,size:10,lines:1,bold:true},{id:'department',x:103,top:163,bottom:183,w:185,size:10,lines:1,bold:true},{id:'job',x:103,top:183,bottom:203,w:185,size:10,lines:1,bold:true},{id:'bloodGroup',x:373,top:143,bottom:203,w:70,size:10,lines:1,bold:true},{id:'tetanusYear',x:524,top:183,bottom:203,w:40,size:9.5,lines:1,bold:true},{id:'firstAidDate',x:498,top:203,bottom:223,w:66,size:9,lines:1,bold:true}], doctorField:{id:'doctorName',x:160,top:690,bottom:704,w:250,size:10,lines:1,bold:true}, marks:{ tetanus:{'Var':[542.3,153.0],'Yok':[542.5,173.8]}, firstAid:{'Var':[256.1,214.8],'Yok':[340.4,213.9]}, reason:{'İşe Giriş':[292.6,233.9],'Periyodik':[505.6,233.3],'İşe Dönüş':[293.6,252.9],'Poliklinik':[504.9,254.1]}, results:{ general:[[247.2,292.6],[383.6,295.1],[505.8,292.1]], night:[[248.2,332.8],[384.4,332.8],[505.3,334.0]], height:[[247.4,375.1],[383.0,375.1],[505.2,375.1]], confined:[[249.9,413.8],[384.1,412.8],[505.6,412.5]], noise:[[249.6,455.1],[385.6,455.1],[506.6,452.7]] }, equipment:{ glasses:[249.9,492.8], ear:[386.4,491.2], other:[507.4,488.6] } }, explain:{x:26,w:536,top:530,bottom:611} };
const EK3_STAMP_BOX = {x:124,top:722,w:100,h:40}, EK3_SIGN_BOX = {x:150,top:722,w:60,h:44};
const EK3_REASONS = ['İşe Giriş','Periyodik','İşe Dönüş','Poliklinik'];
const EK3_ROWS = [['general','Sonuç (belirtilen görevde)'],['night','Gece çalışması'],['height','Yüksekte çalışma'],['confined','Kapalı/sınırlı alanda çalışma'],['noise','Gürültülü ortamda çalışma']];
const EK3_CHOICES = ['Çalışabilir','Çalışamaz','Sevk'];
const EK3_BLOOD = ['A Rh+','A Rh-','B Rh+','B Rh-','AB Rh+','AB Rh-','0 Rh+','0 Rh-','Bilinmiyor'];
const EK3_SAFE_CONDITIONS = ['KKD kullanması','Sorumlu personel nezareti','Yıllık uzman hekim kontrolü','Gözlük/lens kullanması','Ağır yük kaldırmaması'];

let ek3TemplateB64 = '', ek3FontB64 = '', e3CurrentId = '', e3Ek2Id = '', e3Rows = [], e3LastInput = null, e3LastDraft = '', ek3StampId = 'e3Stamp', e3FromExcel = false;

function initEk3Ui() {
  $('e3Blood').innerHTML = '<option value="">Seçiniz</option>' + EK3_BLOOD.map(b => '<option>'+b+'</option>').join('');
  $('e3ReasonBox').innerHTML = EK3_REASONS.map(r => '<label class="e3-opt"><input type="radio" name="e3Reason" value="'+r+'"> '+r+'</label>').join('');
  $('e3RowsBox').innerHTML = EK3_ROWS.map(([k, l]) => '<div class="e3-row"><span><b>'+l+'</b></span><div>' + EK3_CHOICES.map(c => '<label class="e3-opt"><input type="radio" name="e3r_'+k+'" value="'+c+'" onchange="e3AutoExplain(false)"> '+c+'</label>').join('') + '</div></div>').join('');
  $('e3BCol').innerHTML = '<option value="reason">Muayene sebebi</option><option value="tetanus">Tetanoz</option><option value="firstAid">İlkyardımcı</option>' + EK3_ROWS.map(([k, l]) => '<option value="'+k+'">'+l+'</option>').join('');
  e3BValFill();
  ['e3Glasses','e3Ear','e3Other'].forEach(id => $(id).addEventListener('change', () => e3AutoExplain(false)));
  ['e3Job','e3OtherText'].forEach(id => $(id).addEventListener('input', () => e3AutoExplain(false)));
}

function e3FillCompanies() { if (!$('e3Company').value && $('company').value) $('e3Company').value = $('company').value; syncCompanySearchUi(); }
function e3Tab(t) { $('e3Single').style.display = t==='single'?'block':'none'; $('e3Bulk').style.display = t==='bulk'?'block':'none'; $('e3TabSingle').classList.toggle('on',t==='single'); $('e3TabBulk').classList.toggle('on',t==='bulk'); }
function e3BValFill() { const c = $('e3BCol').value; const list = c === 'reason' ? EK3_REASONS : (c === 'tetanus' || c === 'firstAid' ? ['Var','Yok'] : EK3_CHOICES); $('e3BVal').innerHTML = list.map(v => '<option>'+v+'</option>').join(''); }
const e3SetRadio = (name, value) => document.querySelectorAll('input[name="'+name+'"]').forEach(r => r.checked = (r.value === value));
function e3AllOk() { EK3_ROWS.forEach(([k]) => e3SetRadio('e3r_'+k, 'Çalışabilir')); e3AutoExplain(false); }
function e3ClearCond() { EK3_ROWS.forEach(([k]) => e3SetRadio('e3r_'+k, '')); ['e3Glasses','e3Ear','e3Other'].forEach(id => $(id).checked = false); $('e3OtherText').value = ''; $('e3Expl').value = ''; e3LastDraft = ''; }
function e3ClearAll() { ['e3Tc','e3Name','e3Dept','e3Job','e3Blood','e3Tet','e3TetYear','e3Fa','e3FaDate','e3Birth','e3Gender','e3Phone'].forEach(id => $(id).value = ''); $('e3Date').value = todayIsoLocal(); e3SetRadio('e3Reason',''); e3ClearCond(); e3CurrentId = ''; e3Ek2Id = ''; $('e3Result').innerHTML = ''; $('e3Preview').innerHTML = ''; }

function ek3ExplainText(s) {
  const job = String(s.job||'').trim(), where = job ? '“'+job+'” işinde' : 'görevinde';
  const lead = 'Yapılan muayene ve incelenen tetkikler sonucunda, yukarıda kimlik bilgileri yer alan personelin ' + where;
  const parts = [];
  if (s.general === 'Çalışabilir') parts.push(lead + ' çalışmasında tıbbi bir engel yoktur.');
  else if (s.general === 'Çalışamaz') parts.push(lead + ' çalışması sağlık açısından uygun değildir.');
  else if (s.general === 'Sevk') parts.push(lead + ' çalışabilmesi için ileri değerlendirme amacıyla sevk edilmiştir.');
  const rt = { night:['Gece çalışamaz.','Gece çalışması yönünden sevk edilmiştir.'], height:['Yüksekte çalışamaz.','Yüksekte çalışma yönünden sevk edilmiştir.'], confined:['Kapalı ve sınırlı alanlarda çalışamaz.','Kapalı alanda çalışma yönünden sevk edilmiştir.'], noise:['Gürültülü ortamda çalışamaz.','Gürültülü ortam yönünden sevk edilmiştir.'] };
  ['night','height','confined','noise'].forEach(k => { if (s[k]==='Çalışamaz') parts.push(rt[k][0]); else if (s[k]==='Sevk') parts.push(rt[k][1]); });
  const conds = (s.conds||[]).filter(c => EK3_SAFE_CONDITIONS.includes(c) && c !== 'Gözlük/lens kullanması');
  if (s.glasses) conds.push('Gözlük/lens kullanması');
  if (s.ear) conds.push('Kulak koruyucu kullanması');
  if (s.other && String(s.otherText||'').trim()) conds.push(String(s.otherText).trim());
  if (conds.length && s.general === 'Çalışabilir') parts.push('Şartlar: ' + conds.join(', ') + '.');
  return parts.join(' ');
}

function e3AutoExplain(force) {
  const box = $('e3Expl'), cur = box.value.trim();
  if (!force && cur && cur !== e3LastDraft) { $('e3ExplNote').style.display = 'inline'; return; }
  const r = k => { const c = document.querySelector('input[name="e3r_'+k+'"]:checked'); return c ? c.value : ''; };
  const t = ek3ExplainText({ job: val('e3Job'), general: r('general'), night: r('night'), height: r('height'), confined: r('confined'), noise: r('noise'), glasses: $('e3Glasses').checked, ear: $('e3Ear').checked, other: $('e3Other').checked, otherText: val('e3OtherText'), conds: (e3LastInput && e3LastInput.conds) || [] });
  if (force && !t) {
    message('e3Msg', 'Taslak oluşturmak için önce en az bir çalışma koşulu (ör. "Tümü: Çalışabilir") seçiniz.', 'info');
    return;
  }
  box.value = t; e3LastDraft = t; $('e3ExplNote').style.display = 'none';
}

function ek3ParseTetanus(t) { t = String(t||'').trim(); if (!t) return {tetanus:'',year:''}; if (/yok/i.test(t)) return {tetanus:'Yok',year:''}; const m = t.match(/(19|20)\d{2}/); return m ? {tetanus:'Var',year:m[0]} : {tetanus:'',year:''}; }
function ek3Suggest(x) {
  const types = String(x.conclusionType||'').split('+').filter(Boolean), conds = (x.conditions||[]).filter(c => EK3_SAFE_CONDITIONS.includes(c)), extras = x.extras || [];
  return { general: types.length ? 'Çalışabilir' : '', night: extras.includes('Gece çalışabilir') ? 'Çalışabilir' : '', height: extras.includes('Yüksekte çalışabilir') ? 'Çalışabilir' : '', glasses: conds.includes('Gözlük/lens kullanması'), input: { conds } };
}

function ek3FromExam() {
  const rec = collectEK2MedicalRecord();
  if (!rec.company.id || !rec.employee.tc || !rec.employee.name) return message('saveMessage', 'Önce şirket, T.C. ve ad soyad giriniz.', 'error');
  const h = rec.personalAndWorkHistory || {}, x = rec.examination || {}, tet = ek3ParseTetanus(h.vaccineTetanus);
  setMode('ek3'); e3Tab('single');
  $('e3Company').value = rec.company.id; $('e3Tc').value = rec.employee.tc; $('e3Name').value = rec.employee.name;
  $('e3Dept').value = h.department || ''; $('e3Job').value = rec.employee.occupation || ''; $('e3Blood').value = h.bloodGroup || '';
  $('e3Tet').value = tet.tetanus; $('e3TetYear').value = tet.year; $('e3Date').value = x.examDate || todayIsoLocal();
  $('e3Fa').value = $('eFirstAid').value; $('e3FaDate').value = $('eFirstAidDate').value;
  e3SetRadio('e3Reason', x.examType || '');
  const sug = ek3Suggest({ conclusionType: x.conclusionType, conditions: x.conclusionConditions, extras: x.conclusionExtras });
  EK3_ROWS.forEach(([k]) => e3SetRadio('e3r_'+k, sug[k] || ''));
  $('e3Glasses').checked = sug.glasses; e3LastInput = sug.input; e3AutoExplain(true);
  message('e3SearchMsg', 'EK-2 verileri aktarıldı.', 'success');
}

async function e3Search() {
  e3CurrentId = ''; e3Ek2Id = '';
  const tc = val('e3Tc'), cid = val('e3Company');
  if (!cid || !/^\d{11}$/.test(tc)) return message('e3SearchMsg', 'Şirket ve 11 haneli T.C. giriniz.', 'error');
  message('e3SearchMsg', 'Sorgulanıyor...', 'info');
  try {
    const emp = await callGas('searchEmployee', tc, cid);
    if (!emp.found) return message('e3SearchMsg', 'Kayıtlı değil; bilgileri elle doldurabilirsiniz.', 'info');
    $('e3Name').value = emp.name; $('e3Dept').value = emp.department; $('e3Job').value = emp.occupation;
    $('e3Fa').value = emp.firstAid; $('e3FaDate').value = emp.firstAidValidUntil; $('e3Phone').value = emp.phone || '';
    const last = await callGas('findLatestRecordByTc', tc);
    if (last && last.found) {
      const h = last.record.personalAndWorkHistory || {}, x = last.record.examination || {}, tet = ek3ParseTetanus(h.vaccineTetanus);
      $('e3Blood').value = h.bloodGroup || ''; $('e3Tet').value = tet.tetanus; $('e3TetYear').value = tet.year;
      e3SetRadio('e3Reason', x.examType || ''); $('e3Date').value = last.examDate || todayIsoLocal(); e3Ek2Id = last.reportId;
      const sug = ek3Suggest({ conclusionType: x.conclusionType, conditions: x.conclusionConditions, extras: x.conclusionExtras });
      EK3_ROWS.forEach(([k]) => e3SetRadio('e3r_'+k, sug[k] || '')); $('e3Glasses').checked = sug.glasses; e3LastInput = sug.input; e3AutoExplain(true);
    }
    message('e3SearchMsg', 'Bilgiler getirildi.', 'success');
  } catch (err) { message('e3SearchMsg', err.message, 'error'); }
}

function e3Collect() {
  const co = companies.find(c => c.id === val('e3Company')) || { id:'', name:'' }, results = {};
  EK3_ROWS.forEach(([k]) => { const c = document.querySelector('input[name="e3r_'+k+'"]:checked'); results[k] = c ? c.value : ''; });
  const rs = document.querySelector('input[name="e3Reason"]:checked');
  return { ek3Id: e3CurrentId, ek2ReportId: e3Ek2Id, company: co, employee: { tc: val('e3Tc'), name: val('e3Name'), birthDate: $('e3Birth').value, gender: $('e3Gender').value, phone: val('e3Phone') }, examDate: val('e3Date'), reason: rs ? rs.value : '', department: val('e3Dept'), job: val('e3Job'), bloodGroup: val('e3Blood'), tetanus: val('e3Tet'), tetanusYear: val('e3TetYear'), firstAid: { has: val('e3Fa'), validUntil: val('e3FaDate') }, results, equipment: { glasses: $('e3Glasses').checked, ear: $('e3Ear').checked, other: $('e3Other').checked, otherText: val('e3OtherText') }, explanation: val('e3Expl'), doctorName: getDoctorInfo().doctorName };
}

function e3Problems(rec) {
  const p = [];
  if (!rec.company.id) p.push('Şirket seçilmedi');
  if (!/^\d{11}$/.test(rec.employee.tc)) p.push('T.C. 11 hane olmalı');
  if (!rec.employee.name) p.push('Ad soyad boş');
  if (!rec.examDate) p.push('Tarih boş');
  if (!rec.reason) p.push('Muayene sebebi seçilmedi');
  EK3_ROWS.forEach(([k, l]) => { if (!rec.results[k]) p.push(l + ' seçilmedi'); });
  const cb = $(ek3StampId);
  if (!(cb && cb.checked && stampAssets && stampAssets.kase) && !rec.doctorName) p.push('Hekim adı (Ayarlar) gerekli');
  return p;
}

async function buildEk3PdfBytes(rec) {
  if (!ek3TemplateB64) ek3TemplateB64 = await getCachedAsset('tpl_ek3', 'getEk3TemplateData');
  if (!ek3FontB64) ek3FontB64 = pdfAssets ? pdfAssets.fontB64 : await getCachedAsset('font_tr', 'getPdfFontData');
  const pdfDoc = await PDFLib.PDFDocument.load(b64ToBytes(ek3TemplateB64));
  pdfDoc.registerFontkit(fontkit);
  const font = await pdfDoc.embedFont(b64ToBytes(ek3FontB64), { subset: true });
  const page = pdfDoc.getPages()[0], H = page.getHeight(), warnings = [];
  const v = { facility: rec.company.name, date: formatDateTr(rec.examDate), name: rec.employee.name, department: rec.department, job: rec.job, bloodGroup: rec.bloodGroup, tetanusYear: rec.tetanus==='Var'?rec.tetanusYear:'', firstAidDate: rec.firstAid.has==='Var'?formatDateTr(rec.firstAid.validUntil):'' };
  EK3_MAP.text.forEach(f => drawField(page, font, H, f, v[f.id], warnings));
  const cb = $(ek3StampId);
  if (!(cb && cb.checked && stampAssets && stampAssets.kase) && rec.doctorName) drawField(page, font, H, EK3_MAP.doctorField, rec.doctorName, warnings);
  const m = EK3_MAP.marks, pts = [];
  if (m.tetanus[rec.tetanus]) pts.push(m.tetanus[rec.tetanus]);
  if (m.firstAid[rec.firstAid.has]) pts.push(m.firstAid[rec.firstAid.has]);
  if (m.reason[rec.reason]) pts.push(m.reason[rec.reason]);
  EK3_ROWS.forEach(([k]) => { const i = EK3_CHOICES.indexOf(rec.results[k]); if (i !== -1) pts.push(m.results[k][i]); });
  ['glasses','ear','other'].forEach(k => { if (rec.equipment[k]) pts.push(m.equipment[k]); });
  pts.forEach(c => drawX(page, font, H, c[0], c[1]-0.1, c[1]+0.1));
  const expl = [rec.explanation, (rec.equipment.other && rec.equipment.otherText) ? 'Diğer: '+rec.equipment.otherText : ''].filter(Boolean).join(' ');
  if (expl) {
    const e = EK3_MAP.explain, lines = wrapText(font, sanitizeForFont(font, expl), e.w, 9);
    lines.slice(0, 7).forEach((l, i) => page.drawText(l, { x: e.x, y: H - (e.top + 9 + i * 11.2), size: 9, font, color: PDFLib.rgb(0,0,0) }));
  }
  await drawStampAndSignature(pdfDoc, page, H, { checkId: ek3StampId, stamp: EK3_STAMP_BOX, sign: EK3_SIGN_BOX });
  return { bytes: await pdfDoc.save(), warnings };
}

async function e3Preview() {
  const rec = e3Collect(), pr = e3Problems(rec);
  if (pr.length) return message('e3Msg', 'Eksik: ' + pr.join(', '), 'error');
  const win = openPreviewTab();
  message('e3Msg', 'Hazırlanıyor...', 'info');
  try { const r = await buildEk3PdfBytes(rec); await renderPdfPreview(r.bytes, 'e3Preview', win); message('e3Msg', 'Önizleme yeni sekmede açıldı.' + pdfWarnSuffix(r.warnings), 'success'); }
  catch (err) { if (win && !win.closed) win.close(); message('e3Msg', err.message, 'error'); }
}

async function e3Save() {
  const rec = e3Collect(), pr = e3Problems(rec);
  if (pr.length) return message('e3Msg', 'Eksik: ' + pr.join(', '), 'error');
  message('e3Msg', 'Kaydediliyor...', 'info');
  try {
    const r = await buildEk3PdfBytes(rec);
    const s = await callGas('saveAndArchiveEk3', { record: rec, pdfBase64: bytesToB64(r.bytes) });
    callGas('clearArchiveCache').catch(() => {});
    e3CurrentId = s.ek3Id;
    $('e3Result').innerHTML = '<div class="pdf-result"><b>✓ EK-3 Arşivlendi</b><br><a class="pdf-link" href="'+escHtml(s.url)+'" target="_blank">PDF\'i Aç</a></div>';
    message('e3Msg', s.message + pdfWarnSuffix(r.warnings), 'success');
    await renderPdfPreview(r.bytes, 'e3Preview');
  } catch (err) { message('e3Msg', err.message, 'error'); }
}

/* ===== TOPLU EK-3 & EXCEL YÜKLEME MOTORU ===== */
function e3RowAuto(r) {
  const t = ek3ExplainText({ job: r.job, general: r.results.general, night: r.results.night, height: r.results.height, confined: r.results.confined, noise: r.results.noise, glasses: r.glasses, ear: r.ear, conds: r.conditions || [] });
  if (!r.expl || r.expl === r.autoExpl) { r.expl = t; r.autoExpl = t; }
}

function loadRowsIntoE3Table(rawRows, existingSet) {
  const defDate = val('e3BulkDate') || todayIsoLocal();
  e3FromExcel = true;
  e3Rows = rawRows.map(x => {
    const row = {
      ...x,
      job: x.job || x.occupation || '',
      examDate: x.examDate || defDate,
      reason: x.reason || '',
      ek2ReportId: x.ek2ReportId || '',
      ek3Done: !!x.ek3Done,
      isExisting: existingSet.has(x.tc),
      sel: true,
      results: {
        general: (x.results && x.results.general) || '',
        night: (x.results && x.results.night) || '',
        height: (x.results && x.results.height) || '',
        confined: (x.results && x.results.confined) || '',
        noise: (x.results && x.results.noise) || ''
      },
      glasses: !!x.glasses,
      ear: !!x.ear,
      expl: x.expl || '',
      autoExpl: '',
      status: ''
    };
    if (row.results.general) e3RowAuto(row);
    return row;
  });

  const newCount = e3Rows.filter(r => !r.isExisting).length;
  $('e3BulkInfo').innerHTML = '<b>' + e3Rows.length + '</b> personel yüklendi (' + newCount + ' yeni veritabanına kaydedilecek, ' + (e3Rows.length - newCount) + ' kayıtlı).';
  $('e3BulkTools').style.display = e3Rows.length ? 'flex' : 'none';
  $('e3RunBtn').style.display = e3Rows.length ? 'inline-block' : 'none';
  $('e3BulkLinks').innerHTML = '';
  e3Render();
}

async function onE3ExcelFile(input) {
  const file = input.files && input.files[0]; if (!file) return;
  const cid = val('e3Company');
  if (!cid) { message('e3BulkMsg', 'Önce üst şeritten İşyeri seçiniz.', 'error'); input.value = ''; return; }
  try {
    await openExcelMapper(file, 'ek3');
  } catch (err) {
    message('e3BulkMsg', 'Excel hatası: ' + err.message, 'error');
  } finally {
    input.value = '';
  }
}

async function e3Load() {
  const cid = val('e3Company'); if (!cid) return message('e3BulkMsg', 'Önce işyeri seçiniz.', 'error');
  message('e3BulkMsg', 'Sistemden getiriliyor...', 'info');
  try {
    const r = await callGas('getEk3Candidates', cid);
    e3FromExcel = false;
    e3Rows = r.rows.map(x => { const t = ek3ParseTetanus(x.tetanusText); return { ...x, isExisting: true, reason: EK3_REASONS.includes(x.examType)?x.examType:'', tetanus: t.tetanus, tetYear: t.year, sel: false, results: {}, glasses: false, ear: false, expl: '', autoExpl: '', status: '' }; });
    $('e3BulkInfo').textContent = r.withExam + ' personelin EK-2 muayenesi var.';
    $('e3BulkTools').style.display = e3Rows.length ? 'flex' : 'none';
    $('e3RunBtn').style.display = e3Rows.length ? 'inline-block' : 'none';
    $('e3BulkLinks').innerHTML = '';
    e3Render(); message('e3BulkMsg', 'Liste hazır.', 'success');
  } catch (err) { message('e3BulkMsg', err.message, 'error'); }
}

function e3Render() {
  const opt = (l, c) => '<option value="">—</option>' + l.map(v => '<option'+(v===c?' selected':'')+'>'+v+'</option>').join('');
  let h = '<table class="e3-table"><thead><tr><th class="sticky-col">Seç / Ad Soyad</th><th>Durum</th><th>T.C.</th><th>Görevi</th><th>Bölüm</th><th>Kan</th><th>Tetanoz</th><th>İlkyard.</th><th>Tarih</th><th>Sebep</th>' +
    EK3_ROWS.map(([,l])=>'<th>'+l.split(' ')[0]+'</th>').join('') +
    '<th>Gözlük</th><th>Kulak</th><th>Açıklama</th><th>Sonuç</th></tr></thead><tbody>';

  e3Rows.forEach((r, i) => {
    const badge = r.isExisting ? '<span class="badge-old">Kayıtlı</span>' : '<span class="badge-new">Yeni</span>';
    h += '<tr data-i="'+i+'"'+(r.ek3Done?' class="done"':'')+'>' +
      '<td class="sticky-col"><label style="display:flex;align-items:center;gap:6px;margin:0;cursor:pointer"><input type="checkbox" onchange="e3Rows['+i+'].sel=this.checked"'+(r.sel?' checked':'')+'><b>'+escHtml(r.name)+'</b></label></td>' +
      '<td>'+badge+'</td>' +
      '<td>'+escHtml(r.tc)+'</td>' +
      '<td><input value="'+escHtml(r.job||'')+'" oninput="e3Rows['+i+'].job=this.value;e3RowAuto(e3Rows['+i+'])" style="width:115px" placeholder="Görevi"></td>' +
      '<td><input value="'+escHtml(r.department||'')+'" oninput="e3Rows['+i+'].department=this.value" style="width:100px" placeholder="Bölüm"></td>' +
      '<td><select onchange="e3Rows['+i+'].bloodGroup=this.value">'+opt(EK3_BLOOD,r.bloodGroup)+'</select></td>' +
      '<td><select onchange="e3Rows['+i+'].tetanus=this.value">'+opt(['Var','Yok'],r.tetanus)+'</select></td>' +
      '<td><select onchange="e3Rows['+i+'].firstAid=this.value">'+opt(['Var','Yok'],r.firstAid)+'</select></td>' +
      '<td><input type="date" value="'+escHtml(r.examDate)+'" onchange="e3Rows['+i+'].examDate=this.value"></td>' +
      '<td><select onchange="e3Rows['+i+'].reason=this.value">'+opt(EK3_REASONS,r.reason)+'</select></td>' +
      EK3_ROWS.map(([k]) => '<td><select onchange="e3Rows['+i+'].results.'+k+'=this.value;e3RowAuto(e3Rows['+i+']);e3Render();">'+opt(EK3_CHOICES,r.results[k])+'</select></td>').join('') +
      '<td><input type="checkbox" onchange="e3Rows['+i+'].glasses=this.checked;e3RowAuto(e3Rows['+i+']);e3Render();"'+(r.glasses?' checked':'')+'></td>' +
      '<td><input type="checkbox" onchange="e3Rows['+i+'].ear=this.checked;e3RowAuto(e3Rows['+i+']);e3Render();"'+(r.ear?' checked':'')+'></td>' +
      '<td><input value="'+escHtml(r.expl)+'" oninput="e3Rows['+i+'].expl=this.value" style="min-width:170px"></td>' +
      '<td>'+escHtml(r.status || (r.ek3Done?'✓ Var':''))+'</td></tr>';
  });
  $('e3Table').innerHTML = h + '</tbody></table>';
}

function e3BulkApplyDate() {
  const d = val('e3BulkDate'); if (!d) return;
  e3Rows.filter(r => r.sel).forEach(r => r.examDate = d);
  e3Render();
}

function e3BulkAllOk() {
  const sel = e3Rows.filter(r => r.sel);
  if (!sel.length) return message('e3BulkMsg', 'Önce satır seçiniz.', 'error');
  sel.forEach(r => {
    EK3_ROWS.forEach(([k]) => r.results[k] = 'Çalışabilir');
    e3RowAuto(r);
  });
  e3Render();
}

function e3BulkApply() {
  const col = $('e3BCol').value, v = $('e3BVal').value;
  e3Rows.filter(r => r.sel).forEach(r => {
    if (col === 'reason') r.reason = v;
    else if (col === 'tetanus') r.tetanus = v;
    else if (col === 'firstAid') r.firstAid = v;
    else r.results[col] = v;
    e3RowAuto(r);
  });
  e3Render();
}

function e3BulkSuggest() {
  e3Rows.filter(r => r.sel).forEach(r => {
    const s = ek3Suggest(r);
    ['general','night','height'].forEach(k => { if (!r.results[k] && s[k]) r.results[k] = s[k]; });
    if (s.glasses) r.glasses = true;
    e3RowAuto(r);
  });
  e3Render();
}

async function e3BulkRun() {
  const sel = e3Rows.filter(r => r.sel);
  const co = companies.find(c => c.id === val('e3Company'));
  if (!sel.length || !co) return message('e3BulkMsg', 'Şirket ve en az bir satır seçiniz.', 'error');

  const doctor = getDoctorInfo().doctorName;
  const stampOn = $('e3Stamp').checked && stampAssets && stampAssets.kase;
  if (!stampOn && !doctor) return message('e3BulkMsg', 'Kaşe kapalı olduğu için Ayarlar\'dan Hekim Adı giriniz.', 'error');

  const bad = sel.filter(r => !r.reason || !r.examDate || EK3_ROWS.some(([k]) => !r.results[k]));
  if (bad.length) {
    bad.forEach(r => r.status = '⚠ Eksik seçim');
    e3Render();
    return message('e3BulkMsg', bad.length + ' satırda tarih, muayene sebebi veya çalışma koşulu eksik. Üstteki toplu doldurma çubuğunu kullanabilirsiniz.', 'error');
  }

  $('e3RunBtn').disabled = true;
  $('e3BulkLinks').innerHTML = '';

  // 1. Adım: Çalışanları veritabanına kaydet / güncelle
  if (e3FromExcel) {
    message('e3BulkMsg', '1/2 Çalışanlar veritabanına kaydediliyor (' + sel.length + ' kişi)...', 'info');
    try {
      const dbRes = await saveEmployeeListToDb(co.id, sel.map(r => ({
        tc: r.tc, name: r.name, birthDate: r.birthDate || '', gender: r.gender || '',
        phone: r.phone || '', address: r.address || '', education: r.education || '',
        occupation: r.job || r.occupation || '', startDate: r.startDate || '',
        birthPlace: r.birthPlace || '', maritalStatus: r.maritalStatus || '',
        childrenCount: r.childrenCount || '', department: r.department || '',
        firstAid: r.firstAid || '', firstAidValidUntil: r.firstAidValidUntil || ''
      })));
      sel.forEach(r => r.isExisting = true);
    } catch (err) {
      $('e3RunBtn').disabled = false;
      return message('e3BulkMsg', 'Personel kayıt hatası: ' + err.message, 'error');
    }
  }

  // 2. Adım: 3'erli paralel kuyrukla EK-3 PDF üret ve yerel arşive kaydet (~3x hızlı)
  let ok = 0, fail = 0, doneCount = 0;
  const links = [];
  bulkPdfBytesStore.ek3 = [];
  if ($('e3MergeBtn')) $('e3MergeBtn').style.display = 'none';
  // Şablon ve fontu paralel başlamadan önce tek seferde önbellekten hazırla
  if (!ek3TemplateB64) ek3TemplateB64 = await getCachedAsset('tpl_ek3', 'getEk3TemplateData');
  if (!ek3FontB64) ek3FontB64 = pdfAssets ? pdfAssets.fontB64 : await getCachedAsset('font_tr', 'getPdfFontData');

  let cursor = 0;
  async function worker() {
    while (cursor < sel.length) {
      const idx = cursor++;
      const r = sel[idx];
      try {
        const rec = {
          ek3Id: '', ek2ReportId: r.ek2ReportId || '',
          company: { id: co.id, name: co.name },
          employee: { tc: r.tc, name: r.name, birthDate: r.birthDate || '', gender: r.gender || '', phone: r.phone || '' },
          examDate: r.examDate, reason: r.reason,
          department: r.department || '', job: r.job || '',
          bloodGroup: r.bloodGroup || '', tetanus: r.tetanus || '', tetanusYear: r.tetYear || '',
          firstAid: { has: r.firstAid || '', validUntil: r.firstAidValidUntil || '' },
          results: r.results,
          equipment: { glasses: r.glasses, ear: r.ear, other: false, otherText: '' },
          explanation: r.expl, doctorName: doctor
        };
        const pdf = await buildEk3PdfBytes(rec);
        const saved = await callGasRetry('saveAndArchiveEk3', { record: rec, pdfBase64: bytesToB64(pdf.bytes) });
        bulkPdfBytesStore.ek3.push(pdf.bytes);
        r.status = '✓ Arşivlendi'; r.ek3Done = true; r.sel = false; ok++;
        links.push('<a href="' + escHtml(saved.url) + '" target="_blank" style="margin-right:10px">' + escHtml(r.name) + '</a>');
      } catch (err) {
        r.status = '✗ ' + err.message; fail++;
      } finally {
        doneCount++;
        message('e3BulkMsg', 'Paralel EK-3 üretimi: ' + doneCount + '/' + sel.length + ' tamamlandı...', 'info');
      }
    }
  }
  const concurrency = Math.min(3, sel.length);
  await Promise.all(Array.from({ length: concurrency }, worker));
  callGas('clearArchiveCache').catch(() => {});

  e3Render();
  $('e3RunBtn').disabled = false;
  if (bulkPdfBytesStore.ek3.length && $('e3MergeBtn')) $('e3MergeBtn').style.display = 'inline-block';
  if (links.length) {
    $('e3BulkLinks').innerHTML = '<div class="pdf-result"><b>Üretilen EK-3 PDF Dosyaları:</b><div style="margin-top:6px;line-height:1.8">' + links.join('') + '</div></div>';
  }
  message('e3BulkMsg', ok + ' çalışan kaydedildi ve EK-3 PDF arşivlendi' + (fail ? ', ' + fail + ' hata' : '') + '.', fail ? 'error' : 'success');
}

/* ===== İŞE DÖNÜŞ MODÜLÜ ===== */
const ISE_MAP = {"text":[{"id":"formNo","x":77,"baseline":81.5,"w":146,"size":9,"lines":1,"bold":true},{"id":"examD","x":453.3,"baseline":81.5,"w":17,"size":9,"lines":1,"bold":true},{"id":"examM","x":479.3,"baseline":81.5,"w":17,"size":9,"lines":1,"bold":true},{"id":"examY","x":505.3,"baseline":81.5,"w":31,"size":9,"lines":1,"bold":true},{"id":"name","x":111,"top":105,"bottom":125,"w":180,"size":9,"lines":1,"bold":true},{"id":"tc","x":381,"top":105,"bottom":125,"w":173.3,"size":9,"lines":1,"bold":true},{"id":"workplace","x":111,"top":125,"bottom":145,"w":180,"size":9,"lines":1,"bold":true},{"id":"job","x":381,"top":125,"bottom":145,"w":173.3,"size":9,"lines":1,"bold":true},{"id":"restStartD","x":376,"baseline":178.5,"w":17,"size":9,"lines":1,"bold":true},{"id":"restStartM","x":402,"baseline":178.5,"w":17,"size":9,"lines":1,"bold":true},{"id":"restStartY","x":428,"baseline":178.5,"w":31,"size":9,"lines":1,"bold":true},{"id":"restEndD","x":475,"baseline":178.5,"w":17,"size":9,"lines":1,"bold":true},{"id":"restEndM","x":501,"baseline":178.5,"w":17,"size":9,"lines":1,"bold":true},{"id":"restEndY","x":527,"baseline":178.5,"w":31,"size":9,"lines":1,"bold":true},{"id":"returnD","x":130,"baseline":200.5,"w":17,"size":9,"lines":1,"bold":true},{"id":"returnM","x":156,"baseline":200.5,"w":17,"size":9,"lines":1,"bold":true},{"id":"returnY","x":182,"baseline":200.5,"w":31,"size":9,"lines":1,"bold":true},{"id":"restDays","x":376,"baseline":201.5,"w":40,"size":9,"lines":1,"bold":true},{"id":"facility","x":119,"top":209,"bottom":231,"w":435.3,"size":9,"lines":1,"bold":true},{"id":"bpSys","x":138.0,"baseline":327.1,"w":23,"size":9,"lines":1,"bold":true},{"id":"bpDia","x":178.1,"baseline":327.1,"w":23,"size":9,"lines":1,"bold":true},{"id":"pulse","x":261.5,"baseline":327.1,"w":23,"size":9,"lines":1,"bold":true},{"id":"temp","x":330.5,"baseline":327.1,"w":23,"size":9,"lines":1,"bold":true},{"id":"spo2","x":398.9,"baseline":327.1,"w":23,"size":9,"lines":1,"bold":true},{"id":"controlD","x":130,"baseline":692.5,"w":17,"size":9,"lines":1,"bold":true},{"id":"controlM","x":156,"baseline":692.5,"w":17,"size":9,"lines":1,"bold":true},{"id":"controlY","x":182,"baseline":692.5,"w":31,"size":9,"lines":1,"bold":true},{"id":"workerName","x":88,"baseline":745,"w":128,"size":9,"lines":1,"bold":true},{"id":"doctorName","x":286,"baseline":745,"w":112,"size":9,"lines":1,"bold":true},{"id":"doctorDiploma","x":286,"baseline":760,"w":112,"size":8.5,"lines":1,"bold":true},{"id":"doctorDateD","x":270,"baseline":775.5,"w":17,"size":9,"lines":1,"bold":true},{"id":"doctorDateM","x":296,"baseline":775.5,"w":17,"size":9,"lines":1,"bold":true},{"id":"doctorDateY","x":322,"baseline":775.5,"w":31,"size":9,"lines":1,"bold":true}],"blocks":[{"id":"history","x":119,"top":255,"w":435.3,"h":54},{"id":"physical","x":119,"top":339,"w":435.3,"h":62},{"id":"tests","x":119,"top":409,"w":435.3,"h":38},{"id":"diagnosis","x":119,"top":475,"w":435.3,"h":36},{"id":"treatment","x":119,"top":519,"w":435.3,"h":36},{"id":"restrictions","x":119,"top":634,"w":435.3,"h":42}],"marks":{"reason":{"accident":[128.0,176.0],"illness":[182.0,176.0],"other":[235.4,176.0]},"decision":[[49.2,587.8],[49.2,604.8],[49.2,621.8]]},"boxes":{"stamp":{"x":402,"top":736,"w":149.3,"h":40}}};
const ISE_REASONS = [['accident','İş kazası'],['illness','Hastalık'],['other','Diğer']];
const ISE_DECISIONS = [['no_objection','Mevcut görevine dönmesinde sakınca yoktur'],['restricted','Belirtilen kısıtlama ve önerilerle çalışması uygundur'],['further','İleri değerlendirme gereklidir']];
let iseTemplateB64 = '', retId = '', retEk3Id = '', retEmp = {};

function initRetUi() {
  $('rReasonBox').innerHTML = ISE_REASONS.map(([v, l]) => '<label class="e3-opt"><input type="radio" name="rReason" value="'+v+'"> '+l+'</label>').join('');
  $('rDecisionBox').innerHTML = ISE_DECISIONS.map(([v, l]) => '<label class="e3-opt"><input type="radio" name="rDecision" value="'+v+'" onchange="retDraft()"> '+l+'</label>').join('');
  $('rEk3RowsBox').innerHTML = EK3_ROWS.slice(1).map(([k, l]) => '<div class="e3-row"><span>'+l+'</span><div>' + EK3_CHOICES.map(c => '<label class="e3-opt"><input type="radio" name="rr_'+k+'" value="'+c+'" onchange="retDraft()"> '+c+'</label>').join('') + '</div></div>').join('');
}
function retFillCompanies() { if (!$('rCompany').value && $('company').value) $('rCompany').value = $('company').value; syncCompanySearchUi(); }
function retRestDays() { const a = $('rRestStart').value, b = $('rRestEnd').value; if (a && b) { const d = Math.round((new Date(b)-new Date(a))/86400000)+1; $('rRestDays').value = d > 0 ? d : ''; } }
function retClearAll() { ['rFormNo','rTc','rName','rWorkplace','rJob','rBirth','rGender','rPhone','rRestStart','rRestEnd','rRestDays','rReturn','rFacility','rHistory','rBpSys','rBpDia','rPulse','rTemp','rSpo2','rPhysical','rTests','rDiagnosis','rTreatment','rRestrictions','rControl','rE3Expl'].forEach(id => $(id).value = ''); $('rDate').value = todayIsoLocal(); retId = ''; retEk3Id = ''; $('rResult').innerHTML = ''; $('rPreview').innerHTML = ''; }
function retDraft() {
  const d = document.querySelector('input[name="rDecision"]:checked'); if (!d) return;
  const rad = k => { const c = document.querySelector('input[name="rr_'+k+'"]:checked'); return c ? c.value : ''; };
  $('rE3Expl').value = ek3ExplainText({ job: val('rJob'), general: d.value==='further'?'Sevk':'Çalışabilir', night: rad('night'), height: rad('height'), confined: rad('confined'), noise: rad('noise'), glasses: $('rGlasses').checked, ear: $('rEar').checked });
}
async function retSearch() {
  retId = ''; retEk3Id = '';
  const tc = val('rTc'), cid = val('rCompany');
  if (!cid || !/^\d{11}$/.test(tc)) return message('rSearchMsg', 'Şirket ve 11 haneli T.C. giriniz.', 'error');
  try {
    const e = await callGas('searchEmployee', tc, cid);
    if (!e.found) return message('rSearchMsg', 'Kayıtlı değil; elle girebilirsiniz.', 'info');
    retEmp = e; $('rName').value = e.name; $('rJob').value = e.occupation; $('rBirth').value = e.birthDate; $('rGender').value = e.gender; $('rPhone').value = e.phone;
    const co = companies.find(c => c.id === cid); $('rWorkplace').value = [co ? co.name : '', e.department].filter(Boolean).join(' / ');
    message('rSearchMsg', 'Bilgiler getirildi.', 'success');
  } catch (err) { message('rSearchMsg', err.message, 'error'); }
}
function retCollect() {
  const co = companies.find(c => c.id === val('rCompany')) || { id:'', name:'' }, rs = document.querySelector('input[name="rReason"]:checked'), dc = document.querySelector('input[name="rDecision"]:checked'), doc = getDoctorInfo();
  return { id: retId, company: co, employee: { tc: val('rTc'), name: val('rName'), birthDate: $('rBirth').value, gender: $('rGender').value, phone: val('rPhone') }, examDate: val('rDate'), formNo: val('rFormNo'), workplace: val('rWorkplace'), job: val('rJob'), reason: rs?rs.value:'', restStart: val('rRestStart'), restEnd: val('rRestEnd'), restDays: val('rRestDays'), returnDate: val('rReturn'), facility: val('rFacility'), history: val('rHistory'), bpSys: val('rBpSys'), bpDia: val('rBpDia'), pulse: val('rPulse'), temp: val('rTemp'), spo2: val('rSpo2'), physical: val('rPhysical'), tests: val('rTests'), diagnosis: val('rDiagnosis'), treatment: val('rTreatment'), decision: dc?dc.value:'', restrictions: val('rRestrictions'), controlDate: val('rControl'), doctor: { name: doc.doctorName, diploma: doc.diplomaInfo } };
}
function retProblems(rec) {
  const p = [];
  if (!rec.company.id) p.push('Şirket seçilmedi');
  if (!/^\d{11}$/.test(rec.employee.tc)) p.push('T.C. 11 hane olmalı');
  if (!rec.employee.name) p.push('Ad soyad boş');
  if (!rec.examDate) p.push('Tarih boş');
  if (!rec.decision) p.push('İşe dönüş kararı seçilmedi');
  return p;
}
async function buildIsePdfBytes(rec) {
  if (!iseTemplateB64) iseTemplateB64 = await getCachedAsset('tpl_ise', 'getIseDonusTemplateData');
  if (!ek3FontB64) ek3FontB64 = pdfAssets ? pdfAssets.fontB64 : await getCachedAsset('font_tr', 'getPdfFontData');
  const pdfDoc = await PDFLib.PDFDocument.load(b64ToBytes(iseTemplateB64));
  pdfDoc.registerFontkit(fontkit);
  const font = await pdfDoc.embedFont(b64ToBytes(ek3FontB64), { subset: true });
  const page = pdfDoc.getPages()[0], H = page.getHeight(), warnings = [];
  const v = { formNo: rec.formNo, name: rec.employee.name, tc: rec.employee.tc, workplace: rec.workplace, job: rec.job, facility: rec.facility, restDays: rec.restDays, bpSys: rec.bpSys, bpDia: rec.bpDia, pulse: rec.pulse, temp: rec.temp, spo2: rec.spo2, workerName: rec.employee.name, doctorName: rec.doctor.name, doctorDiploma: rec.doctor.diploma };
  [['exam',rec.examDate],['restStart',rec.restStart],['restEnd',rec.restEnd],['return',rec.returnDate],['control',rec.controlDate],['doctorDate',rec.examDate]].forEach(([p, d]) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d||''); if (m) { v[p+'D']=m[3]; v[p+'M']=m[2]; v[p+'Y']=m[1]; } });
  ISE_MAP.text.forEach(f => drawField(page, font, H, f, v[f.id], warnings));
  ISE_MAP.blocks.forEach(b => { if (rec[b.id]) wrapText(font, sanitizeForFont(font, rec[b.id]), b.w, 8.5).slice(0, 4).forEach((l, i) => page.drawText(l, { x: b.x, y: H - (b.top + 8.5 + i*10.5), size: 8.5, font, color: PDFLib.rgb(0,0,0) })); });
  if (ISE_MAP.marks.reason[rec.reason]) { const c = ISE_MAP.marks.reason[rec.reason]; drawX(page, font, H, c[0], c[1]-0.1, c[1]+0.1); }
  const di = ISE_DECISIONS.map(d => d[0]).indexOf(rec.decision);
  if (di !== -1) { const c = ISE_DECISIONS[di] ? ISE_MAP.marks.decision[di] : null; if (c) drawX(page, font, H, c[0], c[1]-0.1, c[1]+0.1); }
  const a = ISE_MAP.boxes.stamp;
  await drawStampAndSignature(pdfDoc, page, H, { checkId:'rStamp', stamp:{x:a.x+(a.w-100)/2,top:a.top,w:100,h:a.h}, sign:{x:a.x+(a.w-62)/2+12,top:a.top+4,w:62,h:46} });
  return { bytes: await pdfDoc.save(), warnings };
}
async function retPreview() {
  const rec = retCollect(), pr = retProblems(rec);
  if (pr.length) return message('rMsg', 'Eksik: ' + pr.join(', '), 'error');
  const win = openPreviewTab();
  message('rMsg', 'Hazırlanıyor...', 'info');
  try { const r = await buildIsePdfBytes(rec); await renderPdfPreview(r.bytes, 'rPreview', win); message('rMsg', 'Önizleme yeni sekmede açıldı.' + pdfWarnSuffix(r.warnings), 'success'); }
  catch (err) { if (win && !win.closed) win.close(); message('rMsg', err.message, 'error'); }
}
async function retSave() {
  const rec = retCollect(), pr = retProblems(rec);
  if (pr.length) return message('rMsg', 'Eksik: ' + pr.join(', '), 'error');
  message('rMsg', 'Kaydediliyor...', 'info');
  try {
    const r = await buildIsePdfBytes(rec);
    const s = await callGas('saveAndArchiveIseDonus', { record: rec, pdfBase64: bytesToB64(r.bytes) });
    callGas('clearArchiveCache').catch(() => {});
    retId = s.id;
    autoLogPoliklinikFromRet(rec, s.id);
    let html = '<div class="pdf-result"><b>✓ İşe Dönüş Formu Arşivlendi</b><br><a class="pdf-link" href="'+escHtml(s.url)+'" target="_blank">PDF\'i Aç</a></div>';
    if ($('rEk3').checked) {
      const rad = k => { const c = document.querySelector('input[name="rr_'+k+'"]:checked'); return c ? c.value : ''; };
      const ek3 = { ek3Id: retEk3Id, ek2ReportId:'', company: rec.company, employee: rec.employee, examDate: rec.examDate, reason:'İşe Dönüş', department:'', job: rec.job, bloodGroup:'', tetanus:'', tetanusYear:'', firstAid:{has:retEmp.firstAid||'',validUntil:retEmp.firstAidValidUntil||''}, results:{general:rec.decision==='further'?'Sevk':'Çalışabilir', night:rad('night'), height:rad('height'), confined:rad('confined'), noise:rad('noise')}, equipment:{glasses:$('rGlasses').checked,ear:$('rEar').checked,other:false,otherText:''}, explanation:val('rE3Expl'), doctorName:rec.doctor.name };
      ek3StampId = 'rStamp'; const r3 = await buildEk3PdfBytes(ek3); ek3StampId = 'e3Stamp';
      const s3 = await callGas('saveAndArchiveEk3', { record: ek3, pdfBase64: bytesToB64(r3.bytes) });
      retEk3Id = s3.ek3Id;
      html += '<div class="pdf-result"><b>✓ EK-3 Arşivlendi</b><br><a class="pdf-link" href="'+escHtml(s3.url)+'" target="_blank">PDF\'i Aç</a></div>';
    }
    $('rResult').innerHTML = html;
    message('rMsg', 'İşlem tamamlandı.', 'success');
    await renderPdfPreview(r.bytes, 'rPreview');
  } catch (err) { message('rMsg', err.message, 'error'); }
}

/* ===== ALAN ÖNERİLERİ ===== */
const SUG_DEFAULTS = {
  education:['İlkokul','Ortaokul','Lise','Meslek Lisesi','Önlisans','Lisans','Yüksek Lisans','Doktora'],
  occupation:['Mühendis','Teknisyen','Operatör','Büro Personeli','Şoför','Güvenlik Görevlisi','Temizlik Görevlisi','Kaynakçı','Elektrikçi','Depo Görevlisi','Forklift Operatörü','İşçi','Şef','Müdür'],
  sector:['Metal','Gıda','Tekstil','İnşaat','Sağlık','Bilişim','Ticaret','Taşımacılık','Kimya','Otomotiv','Hizmet']
};
const SUG_FIELDS = { occupation:['eOccupation','conclusionText','e3Job','rJob'], department:['department','e3Dept'], birthPlace:['birthPlace'], education:['eEducation'], sector:['previous1Sector','previous2Sector','previous3Sector'], prevJob:['previous1Job','previous2Job','previous3Job'] };
function sugApply() {
  Object.keys(SUG_FIELDS).forEach(k => {
    const merged = [...new Set([...(sugDb[k]||[]), ...(SUG_DEFAULTS[k]||[])])];
    let dl = $('dl_'+k); if (!dl) { dl = document.createElement('datalist'); dl.id = 'dl_'+k; document.body.appendChild(dl); }
    dl.innerHTML = merged.map(v => '<option value="'+escHtml(v)+'"></option>').join('');
    SUG_FIELDS[k].forEach(fid => { if ($(fid)) { $(fid).setAttribute('list', 'dl_'+k); $(fid).setAttribute('autocomplete', 'off'); } });
  });
}

window.addEventListener('DOMContentLoaded', initApp);

/* ===== BÖLÜM TEMİZLEME FONKSİYONLARI ===== */
function clearHistorySection() {
  ['personalHistory','chronicDiseases','vaccineTetanus','vaccineHepatitis','vaccineOther',
   'familyMother','familyFather','familySibling','familyChildren',
   'previous1Sector','previous1Job','previous1Dates','previous2Sector','previous2Job','previous2Dates',
   'previous3Sector','previous3Job','previous3Dates'].forEach(id => { if ($(id)) $(id).value = ''; });
  $('prevRow2').style.display = 'none'; $('prevRow3').style.display = 'none'; updatePrevBtn();
  updateStatus();
}

function clearAnamnezSection() {
  Object.keys(anamnezAnswers).forEach(k => delete anamnezAnswers[k]);
  initAnamnezState(); renderAnamnez();
  updateStatus();
}

function clearVitalPhysSection() {
  ['examBpSys','examBpDia','examPulse','examHeight','examWeight','examBmi'].forEach(id => $(id).value = '');
  EXAM_SYSTEM_FIELDS.forEach(([id]) => $(id).value = '');
  updateBmi();
  updateStatus();
}

function clearLabSection() {
  EXAM_LAB_FIELDS.forEach(([id]) => $(id).value = '');
  updateStatus();
}

function clearConclusionSection() {
  setCheckedChips('conclusionTypeChips', []);
  setCheckedChips('conclusionConditionsChips', []);
  setCheckedChips('conclusionExtrasChips', []);
  ['conclusionText','conclusionOther','conclusionNote'].forEach(id => $(id).value = '');
  lastAutoJob = '';
  updateConclusionUI();
  updateStatus();
}

/* ===== ADRES (MAHALLE -> İL/İLÇE) & DOĞUM YERİ (İL/İLÇE) HIZLI BULMA ===== */
// Sık kullanılan il/ilçe/mahalle verisi + kayıtlı geçmiş/veritabanı birleşimi
const TR_DISTRICTS = {
  'İzmit': 'Kocaeli', 'Gebze': 'Kocaeli', 'Darıca': 'Kocaeli', 'Çayırova': 'Kocaeli', 'Körfez': 'Kocaeli',
  'Gölcük': 'Kocaeli', 'Kandıra': 'Kocaeli', 'Karamürsel': 'Kocaeli', 'Kartepe': 'Kocaeli', 'Başiskele': 'Kocaeli',
  'Dilovası': 'Kocaeli',
  'Kadıköy': 'İstanbul', 'Üsküdar': 'İstanbul', 'Beşiktaş': 'İstanbul', 'Şişli': 'İstanbul', 'Bakırköy': 'İstanbul',
  'Maltepe': 'İstanbul', 'Kartal': 'İstanbul', 'Pendik': 'İstanbul', 'Tuzla': 'İstanbul', 'Ümraniye': 'İstanbul',
  'Ataşehir': 'İstanbul', 'Sancaktepe': 'İstanbul', 'Sultanbeyli': 'İstanbul', 'Çekmeköy': 'İstanbul', 'Beykoz': 'İstanbul',
  'Fatih': 'İstanbul', 'Zeytinburnu': 'İstanbul', 'Eyüpsüp': 'İstanbul', 'Eyüp': 'İstanbul', 'Kağıthane': 'İstanbul',
  'Bayrampaşa': 'İstanbul', 'Esenler': 'İstanbul', 'Güngören': 'İstanbul', 'Bağcılar': 'İstanbul', 'Bahçelievler': 'İstanbul',
  'Avcılar': 'İstanbul', 'Küçükçekmece': 'İstanbul', 'Büyükçekmece': 'İstanbul', 'Beylikdüzü': 'İstanbul', 'Esenyurt': 'İstanbul',
  'Silivri': 'İstanbul', 'Çatalca': 'İstanbul', 'Arnavutköy': 'İstanbul', 'Sarıyer': 'İstanbul', 'Adalar': 'İstanbul',
  'Çankaya': 'Ankara', 'Keçiören': 'Ankara', 'Yenimahalle': 'Ankara', 'Mamak': 'Ankara', 'Etimesgut': 'Ankara', 'Sincan': 'Ankara',
  'Konak': 'İzmir', 'Karşıyaka': 'İzmir', 'Bornova': 'İzmir', 'Buca': 'İzmir', 'Bayraklı': 'İzmir', 'Çiğli': 'İzmir',
  'Osmangazi': 'Bursa', 'Nilüfer': 'Bursa', 'Yıldırım': 'Bursa', 'İnegöl': 'Bursa', 'Gemlik': 'Bursa', 'Mudanya': 'Bursa',
  'Adapazarı': 'Sakarya', 'Serdivan': 'Sakarya', 'Akyazı': 'Sakarya', 'Hendek': 'Sakarya', 'Karasu': 'Sakarya', 'Sapanca': 'Sakarya',
  'Merkez': 'Yalova', 'Çiftlikköy': 'Yalova', 'Altınova': 'Yalova',
  'Muratpaşa': 'Antalya', 'Kepez': 'Antalya', 'Konyaaltı': 'Antalya', 'Alanya': 'Antalya',
  'Seyhan': 'Adana', 'Yüreğir': 'Adana', 'Çukurova': 'Adana',
  'Şahinbey': 'Gaziantep', 'Şehitkamil': 'Gaziantep',
  'Selçuklu': 'Konya', 'Meram': 'Konya', 'Karatay': 'Konya',
  'Odunpazarı': 'Eskişehir', 'Tepebaşı': 'Eskişehir',
  'Melikgazi': 'Kayseri', 'Kocasinan': 'Kayseri',
  'İlkadım': 'Samsun', 'Atakum': 'Samsun',
  'Ortahisar': 'Trabzon', 'Akçaabat': 'Trabzon',
  'Çorlu': 'Tekirdağ', 'Çerkezköy': 'Tekirdağ', 'Süleymanpaşa': 'Tekirdağ', 'Ergene': 'Tekirdağ'
};

const TR_NEIGHBORHOODS = [
  ['Yenişehir Mah.', 'İzmit', 'Kocaeli'], ['Yahyakaptan Mah.', 'İzmit', 'Kocaeli'], ['Körfez Mah.', 'İzmit', 'Kocaeli'],
  ['28 Haziran Mah.', 'İzmit', 'Kocaeli'], ['Karabaş Mah.', 'İzmit', 'Kocaeli'], ['Ömerağa Mah.', 'İzmit', 'Kocaeli'],
  ['Cedit Mah.', 'İzmit', 'Kocaeli'], ['Bekirdere Mah.', 'İzmit', 'Kocaeli'], ['Turgut Mah.', 'İzmit', 'Kocaeli'],
  ['Fatih Mah.', 'Gebze', 'Kocaeli'], ['Sultan Orhan Mah.', 'Gebze', 'Kocaeli'], ['Osmanyılmaz Mah.', 'Gebze', 'Kocaeli'],
  ['Atatürk Mah.', 'Gebze', 'Kocaeli'], ['Cumhuriyet Mah.', 'Gebze', 'Kocaeli'], ['Mimar Sinan Mah.', 'Çayırova', 'Kocaeli'],
  ['Özgürlük Mah.', 'Çayırova', 'Kocaeli'], ['Yalı Mah.', 'Kartal', 'İstanbul'], ['Soğanlık Yeni Mah.', 'Kartal', 'İstanbul'],
  ['İçmeler Mah.', 'Tuzla', 'İstanbul'], ['Aydınlı Mah.', 'Tuzla', 'İstanbul'], ['Yenişehir Mah.', 'Pendik', 'İstanbul'],
  ['Kaynarca Mah.', 'Pendik', 'İstanbul'], ['Caferağa Mah.', 'Kadıköy', 'İstanbul'], ['Fenerbahçe Mah.', 'Kadıköy', 'İstanbul'],
  ['Atatürk Mah.', 'Ataşehir', 'İstanbul'], ['İçerenköy Mah.', 'Ataşehir', 'İstanbul'], ['Namık Kemal Mah.', 'Ümraniye', 'İstanbul']
];

function getSavedAddresses() {
  try { return JSON.parse(localStorage.getItem('ek2_saved_addresses') || '[]'); } catch (e) { return []; }
}
function saveAddressToCache(fullAddr) {
  const s = String(fullAddr || '').trim();
  if (s.length < 4) return;
  try {
    const list = getSavedAddresses().filter(x => x.toLocaleLowerCase('tr') !== s.toLocaleLowerCase('tr'));
    list.unshift(s);
    localStorage.setItem('ek2_saved_addresses', JSON.stringify(list.slice(0, 100)));
  } catch (e) {}
}

// Kaydetme sırasında adresi otomatik önbelleğe al
(function hookAddressCache() {
  const origSaveEmp = window.saveEmployee;
  if (typeof origSaveEmp === 'function') {
    window.saveEmployee = function() { saveAddressToCache(val('eAddress')); return origSaveEmp.apply(this, arguments); };
  }
  const origSaveRec = window.saveCurrentEK2MedicalRecord;
  if (typeof origSaveRec === 'function') {
    window.saveCurrentEK2MedicalRecord = function() { saveAddressToCache(val('eAddress')); return origSaveRec.apply(this, arguments); };
  }
})();

function initAddressAndBirthPlaceHelpers() {
  // 1. Doğum yeri datalist'ine il + ilçe ekle
  const bpList = [];
  Object.entries(TR_DISTRICTS).forEach(([dist, prov]) => {
    bpList.push(dist + ' / ' + prov);
    if (!bpList.includes(prov)) bpList.unshift(prov);
  });
  let dlBp = $('dl_birthPlace');
  if (!dlBp) { dlBp = document.createElement('datalist'); dlBp.id = 'dl_birthPlace'; document.body.appendChild(dlBp); }
  const mergedBp = [...new Set([...(sugDb.birthPlace || []), ...bpList])];
  dlBp.innerHTML = mergedBp.map(v => '<option value="'+escHtml(v)+'"></option>').join('');
  if ($('birthPlace')) { $('birthPlace').setAttribute('list', 'dl_birthPlace'); $('birthPlace').setAttribute('autocomplete', 'off'); }

  // 2. Ev Adresi için Mahalle yazınca İl/İlçe öneri açılır listesi
  const addrInput = $('eAddress');
  if (!addrInput || addrInput.dataset.helperReady) return;
  addrInput.dataset.helperReady = '1';

  const parent = addrInput.parentElement;
  const wrap = document.createElement('div');
  wrap.className = 'addr-wrap';
  parent.insertBefore(wrap, addrInput);
  wrap.appendChild(addrInput);

  const dd = document.createElement('div');
  dd.className = 'addr-dd';
  wrap.appendChild(dd);

  function showAddressSuggestions() {
    const q = addrInput.value.trim();
    const ql = q.toLocaleLowerCase('tr');
    const saved = getSavedAddresses().filter(a => !ql || a.toLocaleLowerCase('tr').includes(ql)).slice(0, 5);

    const candidates = [];
    saved.forEach(a => candidates.push({ text: a, sub: 'Kayıtlı adres' }));

    TR_NEIGHBORHOODS.forEach(([mah, dist, prov]) => {
      const base = mah.replace(/\s*Mah\.$/i, '').toLocaleLowerCase('tr');
      const full = mah + ' ' + dist + ' / ' + prov;
      if (!ql || mah.toLocaleLowerCase('tr').includes(ql) || base.includes(ql) || dist.toLocaleLowerCase('tr').includes(ql)) {
        candidates.push({ text: full, sub: dist + ' / ' + prov });
      }
    });

    Object.entries(TR_DISTRICTS).forEach(([dist, prov]) => {
      const label = (ql ? q + ' ' : '') + dist + ' / ' + prov;
      if (!ql || dist.toLocaleLowerCase('tr').includes(ql) || prov.toLocaleLowerCase('tr').includes(ql)) {
        candidates.push({ text: label, sub: 'İlçe / İl' });
      }
    });

    const unique = [];
    const seen = new Set();
    for (const c of candidates) {
      const k = c.text.toLocaleLowerCase('tr');
      if (!seen.has(k)) { seen.add(k); unique.push(c); }
      if (unique.length >= 8) break;
    }

    if (!unique.length) { dd.classList.remove('open'); return; }
    dd.innerHTML = unique.map(item =>
      '<div class="addr-opt" data-val="'+escHtml(item.text)+'"><span>'+escHtml(item.text)+'</span><small>'+escHtml(item.sub)+'</small></div>'
    ).join('');
    dd.querySelectorAll('.addr-opt').forEach(el => {
      el.onmousedown = e => {
        e.preventDefault();
        addrInput.value = el.dataset.val;
        dd.classList.remove('open');
        addrInput.dispatchEvent(new Event('input', { bubbles: true }));
      };
    });
    dd.classList.add('open');
  }

  addrInput.addEventListener('input', showAddressSuggestions);
  addrInput.addEventListener('focus', showAddressSuggestions);
  addrInput.addEventListener('blur', () => setTimeout(() => dd.classList.remove('open'), 150));
}

// sugApply çalıştığında adres ve doğum yeri listelerini de tazele
(function hookSugApply() {
  const orig = window.sugApply;
  if (typeof orig === 'function') {
    window.sugApply = function() {
      orig.apply(this, arguments);
      initAddressAndBirthPlaceHelpers();
    };
  }
})();

/* ===== AI İLE DÜZENLE (GEMINI API — v1.2.1 OTO-MODEL KEŞFİ & YUMUŞAK HATA YÖNETİMİ) ===== */
const GEMINI_KEY_STORAGE = 'ek2_gemini_api_key';
const GEMINI_MODEL_USER_STORAGE = 'ek2_gemini_model_user';
const GEMINI_MODEL_AUTO_STORAGE = 'ek2_gemini_model_auto';
const GEMINI_DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_FALLBACK_CANDIDATES = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.0-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.0-flash'
];

let _aiKeyModalResolver = null;
function requestGeminiApiKeyModal() {
  return new Promise(resolve => {
    _aiKeyModalResolver = resolve;
    const inp = $('aiKeyModalInput');
    if (inp) inp.value = '';
    message('aiKeyModalMsg', '', '');
    openModal('aiKeyModal');
    setTimeout(() => { if (inp) inp.focus(); }, 60);
  });
}
function submitAiKeyModal() {
  const inp = $('aiKeyModalInput');
  const key = inp ? inp.value.trim() : '';
  if (!key) return message('aiKeyModalMsg', 'Lütfen geçerli bir Gemini API anahtarı yapıştırınız.', 'error');
  try { localStorage.setItem(GEMINI_KEY_STORAGE, key); } catch (e) {}
  if ($('geminiApiKey')) $('geminiApiKey').value = key;
  const res = _aiKeyModalResolver;
  _aiKeyModalResolver = null;
  closeAllOverlays();
  if (res) res(key);
}
function cancelAiKeyModal() {
  const res = _aiKeyModalResolver;
  _aiKeyModalResolver = null;
  closeAllOverlays();
  if (res) res('');
}
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && $('aiKeyModal') && $('aiKeyModal').classList.contains('open')) {
    if (document.activeElement && document.activeElement.id === 'aiKeyModalInput') {
      e.preventDefault();
      submitAiKeyModal();
    }
  }
});

function getGeminiApiKey() {
  const inp = $('geminiApiKey');
  const fromInput = inp ? inp.value.trim() : '';
  if (fromInput) {
    try { localStorage.setItem(GEMINI_KEY_STORAGE, fromInput); } catch (e) {}
    return fromInput;
  }
  try { return localStorage.getItem(GEMINI_KEY_STORAGE) || ''; } catch (e) { return ''; }
}

function getPreferredGeminiModel() {
  const inp = $('geminiModelInput');
  const userInp = inp ? inp.value.trim() : '';
  if (userInp) {
    try { localStorage.setItem(GEMINI_MODEL_USER_STORAGE, userInp); } catch (e) {}
    return userInp;
  }
  try {
    const u = localStorage.getItem(GEMINI_MODEL_USER_STORAGE);
    if (u && u.trim()) return u.trim();
  } catch (e) {}
  if (window._remoteAiModel && String(window._remoteAiModel).trim()) {
    return String(window._remoteAiModel).trim();
  }
  try {
    const auto = localStorage.getItem(GEMINI_MODEL_AUTO_STORAGE);
    if (auto && auto.trim()) return auto.trim();
  } catch (e) {}
  return GEMINI_DEFAULT_MODEL;
}

(function syncGeminiKeyAndModelInput() {
  const inp = $('geminiApiKey');
  if (inp) {
    try { inp.value = localStorage.getItem(GEMINI_KEY_STORAGE) || ''; } catch (e) {}
    inp.addEventListener('change', () => {
      try { localStorage.setItem(GEMINI_KEY_STORAGE, inp.value.trim()); } catch (e) {}
    });
  }
  const minp = $('geminiModelInput');
  if (minp) {
    try { minp.value = localStorage.getItem(GEMINI_MODEL_USER_STORAGE) || ''; } catch (e) {}
    minp.addEventListener('change', () => {
      try { localStorage.setItem(GEMINI_MODEL_USER_STORAGE, minp.value.trim()); } catch (e) {}
    });
  }
})();

function formatFriendlyGeminiError_(status, rawMsg) {
  const m = String(rawMsg || '');
  if (!navigator.onLine) return 'İnternet bağlantısı yok — metni elle düzenlemeye devam edebilirsiniz.';
  if (status === 401 || status === 403 || /API_KEY_INVALID|permission|invalid.*key/i.test(m)) {
    return 'Gemini API anahtarınız geçersiz veya yetkisiz. Ayarlar > Hekim Bilgileri ekranından kontrol edebilir, o sırada metni elle düzenleyebilirsiniz.';
  }
  if (status === 429 || /quota|rate limit|RESOURCE_EXHAUSTED/i.test(m)) {
    return 'Ücretsiz API kullanım kotanız geçici olarak doldu. Kısa süre sonra tekrar deneyebilir veya metni elle düzenleyebilirsiniz.';
  }
  if (/no longer available|not found|deprecated|not supported/i.test(m)) {
    return 'Kullanılan yapay zekâ modeli güncelleniyor; otomatik yedek model bulunamadı. Ayarlar > AI Modeli kutusuna güncel bir Gemini model adı yazabilirsiniz.';
  }
  return 'Yapay zekâ şu an yanıt veremedi (' + (status || 'ağ') + '). Metni elle düzenleyebilirsiniz.';
}

async function discoverLatestGeminiModel_(apiKey, failedModel) {
  try {
    const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/models?key=' + encodeURIComponent(apiKey));
    if (!resp.ok) return '';
    const data = await resp.json();
    const models = (data && data.models) || [];
    const usable = models
      .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map(m => String(m.name || '').replace(/^models\//, ''))
      .filter(name => /^gemini-/i.test(name) && !/embedding|imagen|veo|tts|audio|live/i.test(name) && name !== failedModel);
    if (!usable.length) return '';

    // En güncel flash-lite -> flash -> diğer gemini sıralaması
    const score = name => {
      let s = 0;
      const verM = name.match(/gemini-(\d+)(?:\.(\d+))?/i);
      if (verM) s += parseInt(verM[1], 10) * 100 + parseInt(verM[2] || '0', 10) * 10;
      if (/flash-lite/i.test(name)) s += 50;
      else if (/flash/i.test(name)) s += 30;
      if (/preview|exp/i.test(name)) s -= 5;
      return s;
    };
    usable.sort((a, b) => score(b) - score(a));
    return usable[0] || '';
  } catch (e) {
    return '';
  }
}

/* ===== v1.2.1: MERKEZİ KVKK-MASKELEMELİ & OTO-YEDEKLİ GEMINI İSTEMCİSİ ===== */
async function callGeminiSafe(opts) {
  if (!isAiEnabled()) {
    throw new Error('Yapay Zekâ Asistanı kapalı. Ayarlar > Hekim Bilgileri bölümünden etkinleştirebilirsiniz.');
  }
  const apiKey = (opts && opts.apiKey) || getGeminiApiKey();
  if (!apiKey) {
    throw new Error('Gemini API anahtarı bulunamadı. Ayarlar ekranından anahtarınızı ekleyebilirsiniz.');
  }
  const systemPrompt = String((opts && opts.systemPrompt) || '').trim();
  const safeUserText = maskSensitiveForAi(String((opts && opts.userText) || ''));
  const genCfg = { temperature: (opts && typeof opts.temperature === 'number') ? opts.temperature : 0.2 };
  if (opts && opts.responseJson) genCfg.responseMimeType = 'application/json';

  const bodyStr = JSON.stringify({
    system_instruction: { parts: [{ text: systemPrompt }] },
    contents: [{ parts: [{ text: safeUserText }] }],
    generationConfig: genCfg
  });

  const invokeModel = async modelName => {
    const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modelName) + ':generateContent?key=' + encodeURIComponent(apiKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bodyStr
    });
    const data = await resp.json().catch(() => ({}));
    return { ok: resp.ok, status: resp.status, data };
  };

  let curModel = getPreferredGeminiModel();
  let res;
  try {
    res = await invokeModel(curModel);
  } catch (netErr) {
    throw new Error(formatFriendlyGeminiError_(0, netErr && netErr.message));
  }

  // Model emekli / bulunamadıysa otomatik /v1beta/models keşfi + yedek zinciri ile kod güncellemesiz devam et
  const errMsg0 = (res.data && res.data.error && res.data.error.message) || '';
  const isModelRetired = !res.ok && (res.status === 404 || (res.status === 400 && /no longer available|not found|deprecated|not supported/i.test(errMsg0)));
  if (isModelRetired) {
    const discovered = await discoverLatestGeminiModel_(apiKey, curModel);
    const tryList = [...new Set([discovered].concat(GEMINI_FALLBACK_CANDIDATES).filter(m => m && m !== curModel))];
    for (let i = 0; i < tryList.length; i++) {
      const cand = tryList[i];
      try {
        const retry = await invokeModel(cand);
        if (retry.ok) {
          res = retry;
          curModel = cand;
          try { localStorage.setItem(GEMINI_MODEL_AUTO_STORAGE, cand); } catch (e) {}
          showToast('AI modeli otomatik olarak ' + cand + ' sürümüne güncellendi.', 'info');
          break;
        }
      } catch (e) {}
    }
  }

  if (!res.ok) {
    const rawMsg = (res.data && res.data.error && res.data.error.message) || '';
    throw new Error(formatFriendlyGeminiError_(res.status, rawMsg));
  }

  let text = (((((res.data.candidates || [])[0] || {}).content || {}).parts || [])[0] || {}).text || '';
  text = text.trim();
  if (!text) throw new Error('Yapay zekâ boş yanıt döndürdü; metni elle düzenleyebilirsiniz.');
  if (opts && opts.responseJson) {
    text = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/, '').trim();
    return JSON.parse(text);
  }
  return text.replace(/^["“]|["”]$/g, '');
}

async function aiPolishText(textareaId, contextType, btnId) {
  const ta = $(textareaId);
  const btn = $(btnId);
  if (!ta) return;

  const rawText = ta.value.trim();
  if (!rawText) {
    showToast('Önce düzenlenecek metni yazınız.');
    return;
  }

  let apiKey = getGeminiApiKey();
  if (!apiKey) {
    apiKey = await requestGeminiApiKeyModal();
    if (!apiKey) return;
  }

  const prompts = {
    ek3: 'Sen Türkiye\'deki işyeri hekimleri için çalışan bir asistansın. EK-3 (İşveren Bilgilendirme) açıklama metnini yazım ve dilbilgisi açısından düzelt; gereksiz uzatma, kısa ve resmi İSG dilinde tut (en fazla 1-2 cümle). KESİN KURAL: Bu belge işverene gider; tanı, hastalık adı, laboratuvar değeri veya ilaç adı KESİNLİKLE yazma, yalnızca çalışma koşulu/kısıtlama/ekipman/kontrol ifadelerini koru. Sadece düzeltilmiş metni döndür.',
    job: 'Sen Türkiye\'deki işyeri hekimleri için çalışan bir asistansın. EK-2 "Yaptığı İş" tek satır form kutusu için verilen görev notunun yazım hatalarını düzelt, kısa ve öz tut (en fazla 8-12 kelime). Düz yazıya çevirme, gereksiz uzatma, anlamı bozma. Örnek: "forklift depo yukleme gece" -> "Depo forklift ile yükleme-boşaltma (gece)". Sadece düzeltilmiş metni döndür.',
    medical: 'Sen Türkiye\'deki işyeri hekimleri için çalışan bir asistansın. EK-2 tıbbi form alanı (Özgeçmiş / Kronik Hastalık) için verilen hekim notunu DÜZ YAZIYA ÇEVİRMEDEN, kısa ve öz klinik form formatında toparla. Yazım, boşluk, büyük/küçük harf ve noktalama hatalarını düzelt. Standart tıbbi kısaltmaları (HT, DM, KOAH, KAH, mg, 1x1, 2x1, op. vb.) koru; doz, süre, ilaç veya bulgu ekleme ya da silme. Örnek: "ht 5 yıl amlodipin 5"MG1X1 -> "HT (5 yıl), Amlodipin 5 mg 1x1". Sadece düzeltilmiş metni döndür.',
    short_cond: 'Sen Türkiye\'deki işyeri hekimleri için çalışan bir asistansın. Verilen çalışma şartını EK-2 PDF formunun dar alanına sığacak şekilde yazım hatalarını düzelterek en fazla 5-7 kelimelik kısa, öz ve resmi İSG şartına dönüştür; anlamı bozma. Sadece sonucu döndür.',
    short_note: 'Sen Türkiye\'deki işyeri hekimleri için çalışan bir asistansın. Verilen ek muayene notunu EK-2 PDF formunun tek satırlık dar alanına sığacak şekilde kısa ve öz tut, yazım hatalarını düzelt, düz yazıya çevirip uzatma. Sadece düzeltilmiş metni döndür.',
    ret: 'Sen Türkiye\'deki işyeri hekimleri için çalışan bir asistansın. İşe dönüş formu klinik notunu düz yazıya çevirip uzatmadan, kısa ve öz poliklinik/epikriz form dilinde düzenle. Yazım, boşluk ve noktalama hatalarını düzelt; standart tıbbi kısaltmaları (TA, SpO2, mg, 1x1 vb.) koru, bilgi uydurma veya eksiltme. Sadece düzeltilmiş metni döndür.'
  };
  const systemPrompt = prompts[contextType] || prompts.ret;

  const prevLabel = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = '✨ Düzenleniyor...'; }

  try {
    const polished = await callGeminiSafe({ systemPrompt, userText: rawText, temperature: 0.25, apiKey });
    ta.value = polished;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    if (textareaId === 'e3Expl') {
      e3LastDraft = ta.value;
      if ($('e3ExplNote')) $('e3ExplNote').style.display = 'none';
    }
  } catch (err) {
    showToast('AI düzenleme başarısız: ' + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = prevLabel; }
  }
}


/* ===== FAZ 1–3 YENİ MODÜLLER (TEHLİKE SINIFI, KLİNİK UYARI, PROFİLLER, EK-2+EK-3, GÜVENLİ AI) ===== */
let companyHazards = {};

function getLocalHazards() {
  try { return JSON.parse(localStorage.getItem('ek2_company_hazards') || '{}'); } catch (e) { return {}; }
}
function saveCompanyHazard(cid, hz) {
  if (!cid) return;
  companyHazards[cid] = hz;
  try { localStorage.setItem('ek2_company_hazards', JSON.stringify(companyHazards)); } catch (e) {}
  callGas('saveCompanyHazardClass', cid, hz).catch(() => {});
}

/* CANLI KLİNİK UYARI MOTORU */
function updateClinicalAlerts() {
  const host = $('clinicalAlerts');
  if (!host) return;
  const alerts = [];

  const sys = parseFloat(val('examBpSys')), dia = parseFloat(val('examBpDia'));
  if (sys >= 180 || dia >= 110) {
    alerts.push({ cls: 'crit', msg: '🚨 Hipertansif Kriz Düzeyi (TA ' + (sys||'–') + '/' + (dia||'–') + '): Acil değerlendirme gerekir; yüksekte çalışma, gece vardiyası ve ağır eforu kısıtlayın.' });
  } else if (sys >= 140 || dia >= 90) {
    alerts.push({ cls: 'warn', msg: '⚠️ Yüksek Tansiyon (TA ' + (sys||'–') + '/' + (dia||'–') + '): Yüksekte çalışma ve gece vardiyasını dikkatle değerlendirin.' });
  }

  const pulse = parseFloat(val('examPulse'));
  if (pulse > 0 && (pulse < 50 || pulse > 110)) {
    alerts.push({ cls: 'warn', msg: '⚠️ Nabız Sınır Dışı (' + pulse + '/dk): Kardiyovasküler değerlendirme ve EKG kontrolü önerilir.' });
  }

  const tet = val('vaccineTetanus');
  const tetM = tet.match(/(19|20)\d{2}/);
  if (tetM) {
    const yrs = new Date().getFullYear() - parseInt(tetM[0], 10);
    if (yrs >= 10) alerts.push({ cls: 'crit', msg: '💉 Tetanoz Aşısı ' + yrs + ' Yıl Önce (' + tetM[0] + '): Rapel doz süresi dolmuştur.' });
    else if (yrs >= 5) alerts.push({ cls: 'warn', msg: '💉 Tetanoz Aşısı ' + yrs + ' Yıl Önce (' + tetM[0] + '): Riskli işlerde 5 yıllık rapel değerlendirilebilir.' });
  }

  const faHas = val('eFirstAid'), faDate = val('eFirstAidDate');
  if (faHas === 'Var' && faDate) {
    const diff = Math.ceil((new Date(faDate).getTime() - Date.now()) / 86400000);
    if (diff < 0) alerts.push({ cls: 'crit', msg: '🩹 İlkyardımcı Sertifikası Süresi Dolmuş (' + formatDateTr(faDate) + ').' });
    else if (diff <= 90) alerts.push({ cls: 'warn', msg: '🩹 İlkyardımcı Sertifikası ' + diff + ' Gün İçinde Doluyor (' + formatDateTr(faDate) + ').' });
  }

  // Anamnez <-> Kanaat çelişki kontrolü
  const dis = (anamnezAnswers && anamnezAnswers.diseases) || {};
  const conds = getCheckedChips('conclusionConditionsChips');
  if (dis.item_6 && dis.item_6.answer === 'Evet' && !conds.includes('Gözlük/lens kullanması')) {
    alerts.push({ cls: 'info', msg: '👓 Anamnezde "Görme bozukluğu: Evet" işaretli; Kanaat şartlarında "Gözlük/lens kullanması" eklemeyi unutmayın.' });
  }
  if (dis.item_5 && dis.item_5.answer === 'Evet' && !conds.includes('KKD kullanması')) {
    alerts.push({ cls: 'info', msg: '🎧 Anamnezde "İşitme kaybı: Evet" işaretli; gürültülü işlerde KKD/kulak koruyucu değerlendirin.' });
  }

  const empAge = calcAgeYearsClient(val('eBirth'));
  if (empAge !== null && empAge < 18) alerts.push({ cls: 'info', msg: '👶 18 Yaş Altı Genç Çalışan (' + empAge + ' yaş): Mevzuat gereği periyodik muayene süresi 6 ay olarak takip edilir.' });
  if (val('eCustomNextDate')) alerts.push({ cls: 'info', msg: '📅 Özel Kontrol Tarihi Tanımlı: ' + formatDateTr(val('eCustomNextDate')) + (val('eRiskNote') ? (' · ' + val('eRiskNote')) : '') });
    host.innerHTML = alerts.map(a => '<div class="al-item ' + a.cls + '">' + escHtml(a.msg) + '</div>').join('');
  host.classList.toggle('show', alerts.length > 0);
}

/* MESLEK BAZLI HAZIR PROFİLLER */
const JOB_PROFILES = {
  ofis: {
    name: 'Ofis / Büro Personeli',
    labs: {
      labBlood: 'HEMOGRAM: NORMAL; AKŞ: NORMAL',
      labUrine: 'TİT: NORMAL',
      labRadiology: 'PAAG: NORMAL',
      labAudiometry: '-',
      labSft: '-',
      labPsychTests: '-',
      labOther: 'GÖZ: REFRAKSİYON KUSURU YOK/ RENK KÖRLÜĞÜ YOK'
    },
    extras: ['Fazla mesai yapabilir']
  },
  sofor: {
    name: 'Şoför / Forklift Operatörü',
    labs: {
      labBlood: 'HEMOGRAM: NORMAL; AKŞ: NORMAL; KCFT: NORMAL; BFT: NORMAL',
      labUrine: 'TİT: NORMAL',
      labRadiology: 'PAAG: NORMAL',
      labAudiometry: 'NORMAL',
      labSft: 'NORMAL',
      labPsychTests: 'PSİKOTEKNİK UYGUN',
      labOther: 'EKG: NORMAL; GÖZ: REFRAKSİYON KUSURU YOK/ RENK KÖRLÜĞÜ YOK'
    },
    extras: ['Vardiyalı çalışabilir', 'Gece çalışabilir', 'Tehlikeli ve çok tehlikeli işlerde çalışabilir']
  },
  asci: {
    name: 'Aşçı / Gıda Personeli',
    labs: {
      labBlood: 'HEMOGRAM: NORMAL; AKŞ: NORMAL; HBsAg: NEGATİF; Anti-HCV: NEGATİF',
      labUrine: 'TİT: NORMAL; GAİTA KÜLTÜRÜ/PARAZİT: NEGATİF; BURUN/BOĞAZ KÜLTÜRÜ: NORMAL FLORA',
      labRadiology: 'PAAG: NORMAL',
      labAudiometry: '-',
      labSft: '-',
      labPsychTests: '-',
      labOther: 'EKG: NORMAL; DERİ/EL MUAYENESİ: DOĞAL'
    },
    extras: ['Vardiyalı çalışabilir']
  },
  kaynak: {
    name: 'Kaynakçı / Metal İşçisi',
    labs: {
      labBlood: 'HEMOGRAM: NORMAL; AKŞ: NORMAL; KCFT: NORMAL; BFT: NORMAL',
      labUrine: 'TİT: NORMAL',
      labRadiology: 'PAAG: NORMAL; PNÖMOKONYOZ: NORMAL',
      labAudiometry: 'NORMAL',
      labSft: 'NORMAL',
      labPsychTests: '-',
      labOther: 'EKG: NORMAL; GÖZ: REFRAKSİYON KUSURU YOK/ RENK KÖRLÜĞÜ YOK'
    },
    extras: ['Vardiyalı çalışabilir', 'Tehlikeli ve çok tehlikeli işlerde çalışabilir'],
    conditions: ['KKD kullanması']
  },
  yuksek: {
    name: 'Yüksekte Çalışan',
    labs: {
      labBlood: 'HEMOGRAM: NORMAL; AKŞ: NORMAL; KCFT: NORMAL; BFT: NORMAL',
      labUrine: 'TİT: NORMAL',
      labRadiology: 'PAAG: NORMAL',
      labAudiometry: 'NORMAL (DENGE/VESTİBÜLER DOĞAL)',
      labSft: 'NORMAL',
      labPsychTests: '-',
      labOther: 'EKG: NORMAL; GÖZ: REFRAKSİYON KUSURU YOK/ RENK KÖRLÜĞÜ YOK'
    },
    extras: ['Yüksekte çalışabilir', 'Tehlikeli ve çok tehlikeli işlerde çalışabilir'],
    conditions: ['KKD kullanması']
  }
};

function applyJobProfile(key) {
  const p = JOB_PROFILES[key]; if (!p) return;
  Object.keys(p.labs).forEach(id => { if ($(id) && !val(id)) $(id).value = p.labs[id]; });
  if (p.extras && p.extras.length) {
    const cur = getCheckedChips('conclusionExtrasChips');
    setCheckedChips('conclusionExtrasChips', [...new Set(cur.concat(p.extras))]);
  }
  if (p.conditions && p.conditions.length) {
    const types = getCheckedChips('conclusionTypeChips');
    if (!types.includes('2')) setCheckedChips('conclusionTypeChips', [...new Set(types.concat(['2']))]);
    const curC = getCheckedChips('conclusionConditionsChips');
    setCheckedChips('conclusionConditionsChips', [...new Set(curC.concat(p.conditions))]);
  }
  updateConclusionUI();
  updateStatus();
  message('saveMessage', '"' + p.name + '" profili laboratuvar ve ek hususlara uygulandı.', 'info');
}

/* TEK TIKLA KAYDET + EK-2 & EK-3 BİRLİKTE ÜRET */
async function saveAndGenerateBothEk2AndEk3() {
  if (!validateBeforeSave()) return;
  $('pdfResult').innerHTML = ''; $('pdfPreview').innerHTML = '';

  const btn = $('btnSaveBoth');
  if (btn) btn.disabled = true;

  try {
    const rec = collectEK2MedicalRecord();
    const sig = pdfSignature(rec);
    let reportId = '';

    if (lastSavedEK2ReportId && sig === lastSavedSignature) {
      reportId = lastSavedEK2ReportId;
    } else {
      message('saveMessage', '1/4 EK-2 kaydı yapılıyor...', 'info');
      const s = await callGas('saveEK2MedicalRecord', rec);
      reportId = s.reportId; lastSavedEK2ReportId = reportId; lastSavedSignature = sig; formIsDirty = false;
      autoLogPoliklinikFromEk2(rec, reportId);
    }

    message('saveMessage', '2/4 EK-2 PDF hazırlanıyor ve arşivleniyor...', 'info');
    const co = await getCompanyDetailsCached(rec.company.id);
    const ek2Res = await buildPdfBytes(rec, co);
    const ek2Arc = await callGas('archiveEK2Report', reportId, bytesToB64(ek2Res.bytes));

    message('saveMessage', '3/4 EK-3 PDF hazırlanıyor...', 'info');
    const h = rec.personalAndWorkHistory || {}, x = rec.examination || {};
    const tet = ek3ParseTetanus(h.vaccineTetanus);
    const sug = ek3Suggest({ conclusionType: x.conclusionType, conditions: x.conclusionConditions, extras: x.conclusionExtras });
    const dis = (rec.anamnesis && rec.anamnesis.diseases) || {};
    const glasses = sug.glasses || !!(dis.item_6 && dis.item_6.answer === 'Evet');
    const ear = !!(dis.item_5 && dis.item_5.answer === 'Evet');
    const resObj = {
      general: sug.general || 'Çalışabilir',
      night: sug.night || 'Çalışabilir',
      height: sug.height || 'Çalışabilir',
      confined: 'Çalışabilir',
      noise: 'Çalışabilir'
    };
    const safeExpl = ek3ExplainText({
      job: rec.employee.occupation,
      general: resObj.general, night: resObj.night, height: resObj.height,
      confined: resObj.confined, noise: resObj.noise,
      glasses, ear, other: false, otherText: '',
      conds: (sug.input && sug.input.conds) || []
    });

    const ek3Rec = {
      ek3Id: '', ek2ReportId: reportId,
      company: { id: rec.company.id, name: rec.company.name },
      employee: { tc: rec.employee.tc, name: rec.employee.name, birthDate: rec.employee.birthDate, gender: rec.employee.gender, phone: rec.employee.phone },
      examDate: x.examDate || todayIsoLocal(),
      reason: EK3_REASONS.includes(x.examType) ? x.examType : 'Periyodik',
      department: h.department || '', job: rec.employee.occupation || '',
      bloodGroup: h.bloodGroup || '', tetanus: tet.tetanus, tetanusYear: tet.year,
      firstAid: { has: val('eFirstAid'), validUntil: val('eFirstAidDate') },
      results: resObj,
      equipment: { glasses, ear, other: false, otherText: '' },
      explanation: safeExpl,
      doctorName: getDoctorInfo().doctorName
    };

    ek3StampId = 'stampInclude';
    const ek3Pdf = await buildEk3PdfBytes(ek3Rec);
    ek3StampId = 'e3Stamp';

    message('saveMessage', '4/4 EK-3 yerel arşive kaydediliyor...', 'info');
    const ek3Arc = await callGas('saveAndArchiveEk3', { record: ek3Rec, pdfBase64: bytesToB64(ek3Pdf.bytes) });
    callGas('clearArchiveCache').catch(() => {});

    $('pdfResult').innerHTML =
      '<div class="pdf-result"><b>✓ EK-2 ve EK-3 Birlikte Kaydedildi ve Arşivlendi!</b><br>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px">' +
      '<a class="pdf-link" href="' + escHtml(ek2Arc.url) + '" target="_blank">📄 EK-2 PDF Aç</a>' +
      '<a class="pdf-link" style="background:#0f766e" href="' + escHtml(ek3Arc.url) + '" target="_blank">📋 EK-3 PDF Aç</a>' +
      '</div></div>';
    invalidateDashboardCache(); clearEk2AutoDraft();
    message('saveMessage', 'EK-2 ve EK-3 başarıyla arşivlendi.', 'success');
    try { await renderPdfPreview(ek2Res.bytes, 'pdfPreview'); } catch (e) {}
  } catch (err) {
    message('saveMessage', 'Hata: ' + err.message, 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

/* EK-3 GİZLİLİK FİLTRELİ AI TASLAK (EK-2 BULGULARINDAN TANISIZ/İLAÇSIZ ÜRETİM) */
async function aiGenerateSafeEk3FromEk2() {
  const btn = $('btnAiEk3Safe');
  const rec = e3Collect();
  const ek2 = collectEK2MedicalRecord();

  const summary = [
    'Görev: ' + (rec.job || ek2.employee.occupation || 'Belirtilmemiş'),
    'Muayene Sebebi: ' + (rec.reason || 'Belirtilmemiş'),
    'Sonuçlar: Görevde=' + (rec.results.general || '—') + ', Gece=' + (rec.results.night || '—') + ', Yüksekte=' + (rec.results.height || '—') + ', Kapalı=' + (rec.results.confined || '—') + ', Gürültü=' + (rec.results.noise || '—'),
    'Ekipmanlar: ' + [rec.equipment.glasses ? 'Gözlük' : '', rec.equipment.ear ? 'Kulak koruyucu' : '', rec.equipment.other ? rec.equipment.otherText : ''].filter(Boolean).join(', '),
    'EK-2 Kanaat Şartları: ' + ((ek2.examination.conclusionConditions || []).concat(ek2.examination.conclusionOther ? [ek2.examination.conclusionOther] : []).join(', ') || 'Yok'),
    'EK-2 Ek Hususlar: ' + ((ek2.examination.conclusionExtras || []).join(', ') || 'Yok'),
    'Hekim ön notu (işverene gizli tıbbi veriler temizlenecek): ' + (val('e3Expl') || ek2.examination.conclusionNote || 'Yok')
  ].join('\n');

  let apiKey = getGeminiApiKey();
  if (!apiKey) {
    apiKey = await requestGeminiApiKeyModal();
    if (!apiKey) return;
  }

  const prev = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = '🛡️ Üretiliyor...'; }

  try {
    const text = await callGeminiSafe({
      systemPrompt: 'Sen Türkiye\'deki işyeri hekimleri için çalışan İSG hukukuna hakim bir asistansın. Verilen özetten işverene verilecek EK-3 Muayene Sonuç Belgesi için gereksiz uzatmadan 1-2 cümlelik kısa, öz ve resmi bir açıklama yaz. KESİN GİZLİLİK KURALI: Hiçbir hastalık adı, tıbbi tanı, tansiyon/kan değeri veya ilaç adı YAZMA. Yalnızca çalışabilirlik durumu, kısıtlama, KKD/gözlük/kulaklık gerekliliği ve kontrol önerisi yaz. Sadece sonuç metnini döndür.',
      userText: summary,
      temperature: 0.2,
      apiKey
    });
    $('e3Expl').value = text;
    e3LastDraft = $('e3Expl').value;
    if ($('e3ExplNote')) $('e3ExplNote').style.display = 'none';
  } catch (err) {
    showToast('Güvenli taslak üretilemedi: ' + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = prev; }
  }
}



/* ===== ANAMNEZ TOPLU AI TOPARLAMA (1-2 EVET AÇIKLAMALARI & 3-8 DETAYLARI) ===== */
async function aiPolishAnamnezBatch(mode, btnId) {
  const btn = $(btnId);
  const items = {};
  const refs = {};

  if (mode === 'yes') {
    anamnezGroups.forEach(g => {
      g.items.forEach((label, i) => {
        const st = anamnezAnswers[g.id]['item_' + i];
        if (st && st.answer === 'Evet' && String(st.explanation || '').trim()) {
          const k = g.id + '_' + i;
          items[k] = { alan: label, metin: String(st.explanation).trim() };
          refs[k] = st;
        }
      });
    });
  } else {
    anamnezQuestions.forEach(q => {
      const st = anamnezAnswers[q.id];
      if (st && st.answer === 'Evet' && String(st.explanation || '').trim()) {
        items[q.id] = { alan: q.q, metin: String(st.explanation).trim() };
        refs[q.id] = st;
      }
    });
  }

  const keys = Object.keys(items);
  if (!keys.length) {
    showToast(mode === 'yes'
      ? 'Toparlanacak dolu bir açıklama bulunamadı. Önce "Evet" işaretli satırlara kısa notunuzu yazınız.'
      : '3–8. sorularda "Evet" seçili ve açıklaması yazılmış bir satır bulunamadı.');
    return;
  }

  let apiKey = getGeminiApiKey();
  if (!apiKey) {
    apiKey = await requestGeminiApiKeyModal();
    if (!apiKey) return;
  }

  const sysPrompt = mode === 'yes'
    ? 'Sen Türkiye\'deki işyeri hekimleri için çalışan bir asistansın. Sana JSON formatında EK-2 anamnez (yakınma/hastalık) açıklamaları verilecek. Her bir metni EK-2 PDF formunun dar kutusuna (X (...) içine) sığacak şekilde ÇOK KISA, ÖZ ve YAZIM HATASIZ klinik form dilinde toparla. Düz yazıya çevirme, uzatma, bilgi uydurma. Standart tıbbi kısaltmaları (HT, DM, mg, 1x1 vb.) koru; birden fazla bilgi varsa ";" ile ayır. YALNIZCA aynı anahtarlara sahip geçerli bir JSON nesnesi döndür (ör: {"diseases_0": "HT (5 yıl), Amlodipin 5 mg 1x1"}). Markdown veya açıklama ekleme.'
    : 'Sen Türkiye\'deki işyeri hekimleri için çalışan bir asistansın. Sana JSON formatında EK-2 anamnez 3–8. soru (Hastane yatışı, Ameliyat, İş kazası, Meslek hastalığı, Maluliyet, Tedavi) açıklamaları verilecek. Her bir metni DÜZ YAZIYA ÇEVİRMEDEN, kısa, öz, yazım hatasız ve aşağıdaki standart klinik form formatına dönüştür:\n- Hastane/Ameliyat/İş Kazası/Meslek Hastalığı/Maluliyet için ideal format: "YIL/TARİH -> İşlem veya Neden -> Sonuç (varsa)" (ör: "2019 -> Apendektomi -> Komplikasyonsuz; 2022 -> Sağ el parmak kesisi -> Sekelsiz iyileşme"). Tarih veya sonuç metinde yoksa uydurma, sadece olan kısımları "->" ile bağla.\n- Tedavi (treatment) için ideal format: "Durum -> İlaç Doz" (ör: "HT -> Amlodipin 5 mg 1x1; DM -> Metformin 1000 mg 2x1").\n- Birden fazla işlem/durum varsa aralarına "; " (noktalı virgül) koy.\n- Standart tıbbi kısaltmaları koru, bilgi uydurma veya eksiltme.\nYALNIZCA aynı anahtarlara sahip geçerli bir JSON nesnesi döndür. Markdown veya ekstra açıklama ekleme.';

  const prev = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = '✨ Toparlanıyor...'; }

  try {
    const parsed = await callGeminiSafe({
      systemPrompt: sysPrompt,
      userText: JSON.stringify(items),
      temperature: 0.2,
      responseJson: true,
      apiKey
    });
    keys.forEach(k => {
      if (parsed && typeof parsed[k] === 'string' && parsed[k].trim()) {
        refs[k].explanation = parsed[k].trim();
      }
    });
    renderAnamnez();
  } catch (err) {
    showToast('Anamnez AI toparlama başarısız: ' + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = prev; }
  }
}



/* ===== v9: 0 SN ÖNBELLEK AÇILIŞI, ARANABİLİR İŞYERİ & ANLIK KİŞİ ARAMA ===== */
let employeeDirectory = [];
const BOOT_CACHE_KEY = 'ek2_boot_cache_v9';

function saveBootCache(obj) {
  try {
    // KVKK (v1.1.0): Çalışan kimlik rehberi (directory) localStorage'a yazılmaz; yalnızca aktif oturum belleğinde (RAM) tutulur.
    const slim = {
      companies: obj.companies || [],
      doctor: obj.doctor || {},
      hazards: obj.hazards || {}
    };
    localStorage.setItem(BOOT_CACHE_KEY, JSON.stringify(slim));
  } catch (e) {}
}

function hydrateFromLocalCache() {
  try {
    const raw = localStorage.getItem(BOOT_CACHE_KEY);
    if (raw) {
      const c = JSON.parse(raw);
      if (Array.isArray(c.companies) && c.companies.length) {
        companies = c.companies;
        fillCompanySelects();
      }
      if (c.doctor) {
        $('doctorName').value = c.doctor.doctorName || '';
        $('doctorDiploma').value = c.doctor.diplomaInfo || '';
        $('doctorRegistry').value = c.doctor.diplomaRegistryInfo || '';
        $('doctorCert').value = c.doctor.workplaceCertInfo || '';
      }
      if (c.hazards) companyHazards = Object.assign(getLocalHazards(), c.hazards);
      if (c.directory) {
        delete c.directory;
        try { localStorage.setItem(BOOT_CACHE_KEY, JSON.stringify(c)); } catch (e2) {}
      }
    }
    const sugRaw = localStorage.getItem('ek2_sug_cache_v9');
    if (sugRaw) { sugDb = JSON.parse(sugRaw); sugApply(); }
  } catch (e) {}

  // Kaşe ve imzayı IndexedDB'den 0 ms'de yükle
  idbGet('stamps_v9').then(stRaw => {
    if (!stRaw) return;
    try {
      const st = JSON.parse(stRaw);
      if (st && (st.kase || st.imza)) { stampAssets = st; renderStampPanel(); }
    } catch (e) {}
  }).catch(() => {});
}

function loadBackgroundAssets() {
  // PDF şablon ve Türkçe fontu arka planda sessizce önbelleğe hazırla (ilk önizleme de anında açılsın)
  loadPdfAssets().catch(() => {});
  getCachedAsset('tpl_ek3', 'getEk3TemplateData').catch(() => {});
  // Kaşe/İmza ve Önerileri arayüzü kilitlemeden arka planda tazele
  callGas('getStampAssets').then(st => {
    if (!st) return;
    stampAssets = st;
    renderStampPanel();
    idbSet('stamps_v9', JSON.stringify({ kase: st.kase || null, imza: st.imza || null }));
  }).catch(() => {});

  callGas('getSuggestionLists').then(res => {
    if (res && res.lists) {
      sugDb = res.lists;
      sugApply();
      try { localStorage.setItem('ek2_sug_cache_v9', JSON.stringify(sugDb)); } catch (e) {}
    }
  }).catch(() => {});
}

/* ARANABİLİR İŞYERİ SEÇİCİ (100+ ŞİRKET İÇİN) */
function syncCompanySearchUi() {
  const inp = $('companySearch');
  if (!inp) return;
  const cid = val('company');
  const co = companies.find(c => String(c.id) === cid);
  inp.value = co ? co.name : '';
}

function initSearchableCompanyBox() {
  const inp = $('companySearch'), dd = $('companyDd');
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
          $('company').value = el.dataset.id;
          syncCompanySearchUi();
          dd.classList.remove('open');
          $('company').dispatchEvent(new Event('change', { bubbles: true }));
          updateStatus();
        };
      });
    }
    dd.classList.add('open');
  }

  inp.addEventListener('focus', () => { inp.select(); renderDd(''); });
  inp.addEventListener('input', () => {
    if (!inp.value.trim()) { $('company').value = ''; updateStatus(); }
    renderDd(inp.value);
  });
  inp.addEventListener('blur', () => {
    setTimeout(() => { dd.classList.remove('open'); syncCompanySearchUi(); }, 160);
  });
}

/* ANLIK T.C. VE AD-SOYAD REHBER ARAMASI (0 ms) */
function filterDirectory(qStr) {
  const q = String(qStr || '').trim().toLocaleLowerCase('tr');
  if (q.length < 2) return [];
  const tokens = q.split(/\s+/).filter(Boolean);
  const out = [];
  for (let i = 0; i < employeeDirectory.length; i++) {
    const p = employeeDirectory[i];
    const hay = (p.name + ' ' + p.tc).toLocaleLowerCase('tr');
    if (tokens.every(t => hay.indexOf(t) !== -1)) {
      out.push(p);
      if (out.length >= 12) break;
    }
  }
  return out;
}

function showTcDropdown(hits) {
  const dd = $('tcSearchDd');
  if (!dd) return;
  if (!hits.length) { dd.classList.remove('open'); return; }
  const compMap = {};
  companies.forEach(c => compMap[String(c.id)] = c.name);

  dd.innerHTML = hits.map((p, idx) =>
    '<div class="srch-opt" data-idx="' + idx + '"><b>' + escHtml(p.name) + (p.status === 'passive' ? ' <span class="q-badge passive">Pasif</span>' : '') + '</b>' +
    '<small>' + escHtml(p.tc) + ' · ' + escHtml(compMap[String(p.cid)] || 'Şirket') + (p.occ ? ' · ' + escHtml(p.occ) : '') + '</small></div>'
  ).join('');

  dd.querySelectorAll('.srch-opt').forEach(el => {
    el.onmousedown = e => {
      e.preventDefault();
      selectDirectoryPerson(hits[Number(el.dataset.idx)]);
    };
  });
  dd.classList.add('open');
}

function selectDirectoryPerson(p) {
  if (!p) return;
  $('tcSearchDd').classList.remove('open');
  $('company').value = p.cid;
  syncCompanySearchUi();
  $('tc').value = p.tc;
  quickFillLastTc = '';
  $('tc').dispatchEvent(new Event('input'));
  searchEmployee();
}

function initInstantPersonSearch() {
  const inp = $('tc'), dd = $('tcSearchDd');
  if (!inp || !dd || inp.dataset.dirReady) return;
  inp.dataset.dirReady = '1';

  inp.addEventListener('input', () => {
    const q = inp.value.trim();
    if (/^\d{11}$/.test(q) || q.length < 2) { dd.classList.remove('open'); return; }
    showTcDropdown(filterDirectory(q));
  });
  inp.addEventListener('blur', () => setTimeout(() => dd.classList.remove('open'), 160));
}

/* ÇOKLU ŞİRKET SEÇİM MODALI */
function openTcMultiPicker(matches) {
  const host = $('tcMultiBody');
  if (!host) return;
  window._tcMultiMatches = matches;
  host.innerHTML = '<p class="note" style="margin-top:0">Hangi işyeri kaydını açmak istiyorsunuz?</p>' +
    matches.map((m, idx) =>
      '<div class="dr-row" style="cursor:pointer" onclick="pickTcMultiMatch(' + idx + ')">' +
      '<div class="t">' + escHtml(m.companyName) + '</div>' +
      '<div class="s">' + escHtml([m.name, m.occupation, m.department].filter(Boolean).join(' · ')) + '</div></div>'
    ).join('');
  openModal('tcMultiModal');
}

function pickTcMultiMatch(idx) {
  const m = (window._tcMultiMatches || [])[idx];
  if (!m) return;
  closeAllOverlays();
  $('company').value = m.companyId;
  syncCompanySearchUi();
  loadedEmployeeTc = m.tc;
  fillEmployee(m);
  message('searchMessage', '"' + m.companyName + '" kaydı yüklendi.', 'success');
  updateEmployeeButton();
  updateStatus();
}



/* ===== v10: ÇALIŞAN ŞİRKET DEĞİŞTİRME / TRANSFER ===== */
function openTransferModal() {
  const cid = val('company'), tc = loadedEmployeeTc || val('tc'), name = val('eName');
  if (!cid || !/^\d{11}$/.test(tc)) {
    return message('employeeMessage', 'Önce kayıtlı bir çalışanı sorgulayınız.', 'error');
  }
  const curCo = companies.find(c => String(c.id) === cid);
  $('trSummary').innerHTML = '<b>' + escHtml(name || tc) + '</b> (' + escHtml(tc) + ')<br>' +
    '<span class="note">Mevcut İşyeri: <b>' + escHtml(curCo ? curCo.name : cid) + '</b></span>';

  const others = companies.filter(c => String(c.id) !== cid);
  $('trTargetCompany').innerHTML = '<option value="">Hedef işyeri seçiniz</option>' +
    others.map(c => '<option value="' + escHtml(c.id) + '">' + escHtml(c.name) + '</option>').join('');
  $('trNewStartDate').value = '';
  document.querySelectorAll('input[name="trMode"]').forEach(r => r.checked = (r.value === 'copy'));
  message('trMsg', '', '');
  openModal('transferModal');
}

async function executeEmployeeTransfer() {
  const fromCid = val('company');
  const toCid = val('trTargetCompany');
  const tc = loadedEmployeeTc || val('tc');
  const newStart = val('trNewStartDate');
  const modeEl = document.querySelector('input[name="trMode"]:checked');
  const mode = modeEl ? modeEl.value : 'copy';

  if (!toCid) return message('trMsg', 'Lütfen hedef işyerini seçiniz.', 'error');
  const btn = $('btnDoTransfer');
  btn.disabled = true;
  message('trMsg', 'Transfer işleniyor...', 'info');

  try {
    const r = await callGas('transferEmployeeCompany', tc, fromCid, toCid, mode, newStart);
    if (Array.isArray(r.directory)) {
      employeeDirectory = r.directory;
      saveBootCache({ companies, doctor: getDoctorInfo(), hazards: companyHazards, directory: employeeDirectory });
    }
    $('company').value = toCid;
    syncCompanySearchUi();
    if (newStart) $('eStart').value = newStart;
    loadedEmployeeTc = tc;
    updateEmployeeButton();
    updateStatus();

    const extraTip = mode === 'copy'
      ? ' Yeni işe giriş muayenesi için üstteki "⚡ Hızlı Doldur" ile eski anamnezini tek tıkla çekebilirsiniz.'
      : '';
    closeAllOverlays();
    message('searchMessage', r.message + extraTip, 'success');
    // Hızlı Doldur butonunu tetikle
    quickFillLastTc = '';
    $('tc').dispatchEvent(new Event('input'));
  } catch (err) {
    message('trMsg', 'Hata: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}



/* ===== v11: İŞE DÖNÜŞ AKILLI AI (KLİNİK ÖZET -> KISITLAMA + GÜVENLİ EK-3) ===== */
async function aiSuggestRetDecisionAndEk3() {
  const btn = $('btnAiRetAuto');
  const hist = val('rHistory'), phys = val('rPhysical'), tests = val('rTests'), diag = val('rDiagnosis'), treat = val('rTreatment');
  if (!hist && !phys && !diag && !treat) {
    showToast('Önce Öykü, Fizik Muayene, Tanı veya Tedavi alanlarından en az birini doldurunuz.');
    return;
  }

  let apiKey = getGeminiApiKey();
  if (!apiKey) {
    apiKey = await requestGeminiApiKeyModal();
    if (!apiKey) return;
  }

  const decEl = document.querySelector('input[name="rDecision"]:checked');
  const decMap = { no_objection: 'Sakınca yok', restricted: 'Kısıtlama/öneri ile uygun', further: 'İleri değerlendirme gerekli' };
  const payloadText = [
    'Görev: ' + (val('rJob') || 'Belirtilmemiş'),
    'Karar: ' + (decEl ? decMap[decEl.value] : 'Henüz seçilmedi'),
    'Öykü: ' + (hist || '—'),
    'Fizik Muayene: ' + (phys || '—'),
    'Tetkik: ' + (tests || '—'),
    'Tanı: ' + (diag || '—'),
    'Tedavi: ' + (treat || '—')
  ].join('\n');

  const prev = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = '✨ Öneriliyor...'; }

  try {
    const parsed = await callGeminiSafe({
      systemPrompt: 'Sen Türkiye\'deki işyeri hekimleri için çalışan İSG hukukuna hakim bir asistansın. Verilen işe dönüş muayene özetine göre YALNIZCA şu iki anahtara sahip geçerli bir JSON döndür:\n1) "restrictions": İşe dönüş formundaki 05. Kısıtlama / Öneri kutusu için 1-2 cümlelik kısa, net iş sağlığı kısıtlaması/önerisi.\n2) "ek3": İşverene verilecek EK-3 açıklaması için 1-2 cümlelik resmi metin. KESİN GİZLİLİK KURALI: "ek3" metninde HİÇBİR hastalık adı, tıbbi tanı, MR/tetkik sonucu veya ilaç adı YAZMA; sadece işe dönüş uygunluğu, varsa çalışma kısıtlaması ve kontrol önerisi yaz.\nMarkdown veya açıklama ekleme, sadece JSON döndür.',
      userText: payloadText,
      temperature: 0.2,
      responseJson: true,
      apiKey
    });
    if (parsed.restrictions) $('rRestrictions').value = String(parsed.restrictions).trim();
    if (parsed.ek3) {
      $('rEk3').checked = true;
      $('rEk3Box').style.display = 'block';
      $('rE3Expl').value = String(parsed.ek3).trim();
    }
    message('rMsg', 'Kısıtlama önerisi ve işverene güvenli EK-3 taslağı oluşturuldu.', 'success');
  } catch (err) {
    showToast('AI önerisi oluşturulamadı: ' + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = prev; }
  }
}
