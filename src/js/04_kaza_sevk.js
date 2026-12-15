/* ===== v17: AI DESTEKLİ İŞ KAZASI TUTANAĞI & HASTA SEVK / KONSÜLTASYON FORMU ===== */
let kazaCurrentId = '', sevkCurrentId = '';

function kazaFillCompanies() {
  if (!$('kCompany').value && $('company').value) $('kCompany').value = $('company').value;
  syncCompanySearchUi();
  if (!$('kDate').value) $('kDate').value = todayIsoLocal();
}
function sevkFillCompanies() {
  if (!$('sCompany').value && $('company').value) $('sCompany').value = $('company').value;
  syncCompanySearchUi();
  if (!$('sDate').value) $('sDate').value = todayIsoLocal();
}

function kazaClearAll() {
  ['kTc','kName','kJob','kBirth','kStart','kPhone','kPlace','kTask','kPpe','kBodyPart','kFirstAid','k112Time','kHospital','kNarrative','kMedical','kWit1','kWit2','kOpinion','kTime'].forEach(id => { if ($(id)) $(id).value = ''; });
  $('kDate').value = todayIsoLocal();
  $('kLimbLoss').value = 'Yok';
  ['kAttPhoto','kAttCam','kAttPpe','kAttEdu','kAttSketch'].forEach(id => $(id).checked = false);
  kazaCurrentId = '';
  $('kResult').innerHTML = ''; $('kPreview').innerHTML = '';
  message('kMsg', '', ''); message('kSearchMsg', '', '');
}

function sevkClearAll() {
  ['sTc','sName','sJob','sBirth','sGender','sPhone','sBranch','sHospital','sBpSys','sBpDia','sPulse','sTemp','sSpo2','sClinical','sQuestion'].forEach(id => { if ($(id)) $(id).value = ''; });
  $('sDate').value = todayIsoLocal();
  $('sUrgency').value = 'Rutin';
  $('sReason').value = 'İşe Giriş Muayenesi';
  sevkCurrentId = '';
  $('sResult').innerHTML = ''; $('sPreview').innerHTML = '';
  message('sMsg', '', ''); message('sSearchMsg', '', '');
}

async function kazaSearch() {
  kazaCurrentId = '';
  const tc = val('kTc').replace(/\D/g, ''), cid = val('kCompany');
  if (!cid || !/^\d{11}$/.test(tc)) return message('kSearchMsg', 'İşyeri ve 11 haneli T.C. giriniz.', 'error');
  $('kTc').value = tc;
  message('kSearchMsg', 'Sorgulanıyor...', 'info');
  try {
    const e = await callGas('searchEmployee', tc, cid);
    if (!e.found) return message('kSearchMsg', 'Kayıtlı değil; bilgileri elle doldurabilirsiniz.', 'info');
    $('kName').value = e.name || '';
    $('kJob').value = [e.occupation, e.department].filter(Boolean).join(' / ');
    $('kBirth').value = e.birthDate || '';
    $('kStart').value = e.startDate || '';
    $('kPhone').value = e.phone || '';
    message('kSearchMsg', 'Kazazede bilgileri getirildi.', 'success');
  } catch (err) { message('kSearchMsg', err.message, 'error'); }
}

async function sevkSearch() {
  sevkCurrentId = '';
  const tc = val('sTc').replace(/\D/g, ''), cid = val('sCompany');
  if (!cid || !/^\d{11}$/.test(tc)) return message('sSearchMsg', 'İşyeri ve 11 haneli T.C. giriniz.', 'error');
  $('sTc').value = tc;
  message('sSearchMsg', 'Sorgulanıyor...', 'info');
  try {
    const e = await callGas('searchEmployee', tc, cid);
    if (!e.found) return message('sSearchMsg', 'Kayıtlı değil; bilgileri elle doldurabilirsiniz.', 'info');
    $('sName').value = e.name || '';
    $('sJob').value = [e.occupation, e.department].filter(Boolean).join(' / ');
    $('sBirth').value = e.birthDate || '';
    $('sGender').value = e.gender || '';
    $('sPhone').value = e.phone || '';
    message('sSearchMsg', 'Çalışan bilgileri getirildi.', 'success');
  } catch (err) { message('sSearchMsg', err.message, 'error'); }
}

async function aiPolishKaza() {
  const btn = $('btnAiKazaAll');
  const rawNarr = val('kNarrative'), rawMed = val('kMedical');
  if (!rawNarr && !rawMed && !val('kPlace')) return showToast('Önce olay yeri veya olayın oluş şekli hakkında kısa notlarınızı yazınız.');

  let apiKey = getGeminiApiKey();
  if (!apiKey) {
    apiKey = await requestGeminiApiKeyModal();
    if (!apiKey) return;
  }

  const ctx = [
    'Tarih/Saat: ' + formatDateTr(val('kDate')) + ' ' + val('kTime'),
    'Olay Yeri/Makine: ' + val('kPlace'),
    'Yapılan İş: ' + val('kTask'),
    'KKD: ' + val('kPpe'),
    'Etkilenen Bölge: ' + val('kBodyPart') + ' (Uzuv kaybı: ' + val('kLimbLoss') + ')',
    'İlk Yardım: ' + val('kFirstAid') + ' | 112: ' + val('k112Time') + ' | Hastane: ' + val('kHospital'),
    'Ham Olay Notu: ' + rawNarr,
    'Ham Tıbbi Müdahale Notu: ' + rawMed
  ].join('\n');

  const prev = btn.textContent;
  btn.disabled = true; btn.textContent = '✨ Toparlanıyor...';
  try {
    const parsed = await callGeminiSafe({
      systemPrompt: 'Sen Türkiye\'deki işyeri hekimleri ve İSG uzmanları için çalışan hukuki tutanak asistanısın. Verilen ham iş kazası notlarından YALNIZCA şu iki anahtara sahip geçerli bir JSON döndür:\n1) "narrative": Olayın yer, tarih, saat, yapılan iş ve oluş şeklini kronolojik, tarafsız ve resmi tutanak dilinde anlatan 1 paragraf (3-4 cümle). KESİN KURAL: Kusur atfetme, varsayım yapma, verilmeyen bilgi ekleme.\n2) "medical": Etkilenen vücut bölgesi, görünür bulgular, yapılan ilk müdahale ve sevk sürecini özetleyen 1 kısa klinik paragraf (2-3 cümle).\nSadece JSON döndür.',
      userText: ctx,
      temperature: 0.2,
      responseJson: true,
      apiKey
    });
    if (parsed.narrative) $('kNarrative').value = String(parsed.narrative).trim();
    if (parsed.medical) $('kMedical').value = String(parsed.medical).trim();
    message('kMsg', 'AI ile resmi tutanak metni oluşturuldu (kimlik bilgileri otomatik maskelendi).', 'success');
  } catch (err) {
    showToast('AI tutanak oluşturulamadı: ' + err.message);
  } finally {
    btn.disabled = false; btn.textContent = prev;
  }
}

async function aiPolishSevk() {
  const btn = $('btnAiSevk');
  const rawC = val('sClinical'), rawQ = val('sQuestion');
  if (!rawC && !rawQ) return showToast('Önce klinik özet veya uzman hekime sorunuz hakkında kısa notlarınızı yazınız.');

  let apiKey = getGeminiApiKey();
  if (!apiKey) {
    apiKey = await requestGeminiApiKeyModal();
    if (!apiKey) return;
  }

  const ctx = [
    'Görev: ' + val('sJob'),
    'Sevk Branşı: ' + val('sBranch') + ' | Sevk Nedeni: ' + val('sReason') + ' | Öncelik: ' + val('sUrgency'),
    'Vitaller: TA ' + (val('sBpSys')||'-') + '/' + (val('sBpDia')||'-') + ', Nabız ' + (val('sPulse')||'-') + ', Ateş ' + (val('sTemp')||'-') + ', SpO2 ' + (val('sSpo2')||'-'),
    'Ham Klinik Not: ' + rawC,
    'Ham İstem/Soru: ' + rawQ
  ].join('\n');

  const prev = btn.textContent;
  btn.disabled = true; btn.textContent = '✨ Oluşturuluyor...';
  try {
    const parsed = await callGeminiSafe({
      systemPrompt: 'Sen Türkiye\'deki işyeri hekimleri için çalışan bir klinik konsültasyon asistanısın. Verilen kısa notları 2. basamak uzman hekime yönelik saygılı, öz ve net tıbbi konsültasyon diline çevir. YALNIZCA şu iki anahtara sahip geçerli bir JSON döndür:\n1) "clinical": Klinik özet, muayene bulguları ve çalışma koşulu bağlamı (2-3 cümle, bilgi uydurma).\n2) "question": Ön tanı, istenen değerlendirme ve işe uygunluk yönünden uzman hekimden beklenen görüş (1-2 cümle).\nSadece JSON döndür.',
      userText: ctx,
      temperature: 0.2,
      responseJson: true,
      apiKey
    });
    if (parsed.clinical) $('sClinical').value = String(parsed.clinical).trim();
    if (parsed.question) $('sQuestion').value = String(parsed.question).trim();
    message('sMsg', 'AI ile uzman sevk metni oluşturuldu (kimlik bilgileri otomatik maskelendi).', 'success');
  } catch (err) {
    showToast('AI sevk metni oluşturulamadı: ' + err.message);
  } finally {
    btn.disabled = false; btn.textContent = prev;
  }
}

/* ORTAK SIFIRDAN A4 PDF ÇİZİM YARDIMCILARI (ŞABLON PDF GEREKTİRMEZ) */
function drawPdfBox(page, x, yTop, w, h, H, fillRgb, borderRgb) {
  const opts = { x, y: H - yTop - h, width: w, height: h, borderWidth: 0.7, borderColor: borderRgb || PDFLib.rgb(0.75, 0.80, 0.86) };
  if (fillRgb) opts.color = fillRgb;
  page.drawRectangle(opts);
}

function drawPdfHeaderBar(page, font, H, title, subtitle) {
  drawPdfBox(page, 36, 32, 523, 46, H, PDFLib.rgb(0.06, 0.24, 0.39), PDFLib.rgb(0.06, 0.24, 0.39));
  page.drawText(sanitizeForFont(font, title), { x: 48, y: H - 54, size: 13, font, color: PDFLib.rgb(1, 1, 1) });
  if (subtitle) page.drawText(sanitizeForFont(font, subtitle), { x: 48, y: H - 69, size: 8.5, font, color: PDFLib.rgb(0.84, 0.90, 0.96) });
}

function drawPdfSecTitle(page, font, H, yTop, title) {
  drawPdfBox(page, 36, yTop, 523, 18, H, PDFLib.rgb(0.93, 0.95, 0.98), PDFLib.rgb(0.78, 0.83, 0.89));
  page.drawText(sanitizeForFont(font, title), { x: 44, y: H - yTop - 12.5, size: 9, font, color: PDFLib.rgb(0.06, 0.24, 0.39) });
  return yTop + 18;
}

function drawPdfKVRow(page, font, H, yTop, pairs) {
  const rowH = 20, totalW = 523, colW = totalW / pairs.length;
  pairs.forEach(([lbl, v], idx) => {
    const x = 36 + idx * colW;
    drawPdfBox(page, x, yTop, colW, rowH, H, null, PDFLib.rgb(0.82, 0.86, 0.90));
    page.drawText(sanitizeForFont(font, lbl + ':'), { x: x + 5, y: H - yTop - 8, size: 7, font, color: PDFLib.rgb(0.38, 0.44, 0.52) });
    const valStr = sanitizeForFont(font, v || '—');
    const fit = fitText(font, valStr, colW - 10, 8.5, 1);
    page.drawText(fit.lines[0] || '', { x: x + 5, y: H - yTop - 16.5, size: fit.size, font, color: PDFLib.rgb(0.08, 0.12, 0.18) });
  });
  return yTop + rowH;
}

function drawPdfTextBlock(page, font, H, yTop, h, text) {
  drawPdfBox(page, 36, yTop, 523, h, H, null, PDFLib.rgb(0.82, 0.86, 0.90));
  const clean = sanitizeForFont(font, text || '');
  if (clean) {
    const lines = wrapText(font, clean, 508, 8.8);
    const maxL = Math.max(1, Math.floor((h - 10) / 11.5));
    lines.slice(0, maxL).forEach((l, i) => {
      page.drawText(l, { x: 43, y: H - (yTop + 14 + i * 11.5), size: 8.8, font, color: PDFLib.rgb(0.08, 0.12, 0.18) });
    });
  }
  return yTop + h;
}

/* İŞ KAZASI TUTANAĞI PDF MOTORU */
function kazaCollect() {
  const co = companies.find(c => String(c.id) === val('kCompany')) || { id:'', name:'' };
  const atts = [];
  if ($('kAttPhoto').checked) atts.push('Olay yeri fotoğrafı');
  if ($('kAttCam').checked) atts.push('Kamera kaydı');
  if ($('kAttPpe').checked) atts.push('KKD zimmet formu');
  if ($('kAttEdu').checked) atts.push('İSG eğitim belgesi');
  if ($('kAttSketch').checked) atts.push('Kroki');
  return {
    id: kazaCurrentId, company: co,
    employee: { tc: val('kTc'), name: val('kName'), job: val('kJob'), birthDate: val('kBirth'), startDate: val('kStart'), phone: val('kPhone') },
    examDate: val('kDate'), eventTime: val('kTime'),
    place: val('kPlace'), task: val('kTask'), ppe: val('kPpe'),
    bodyPart: val('kBodyPart'), limbLoss: val('kLimbLoss'),
    firstAid: val('kFirstAid'), call112: val('k112Time'), hospital: val('kHospital'),
    narrative: val('kNarrative'), medical: val('kMedical'),
    wit1: val('kWit1'), wit2: val('kWit2'), opinion: val('kOpinion'),
    attachments: atts.join(', '), doctor: getDoctorInfo()
  };
}

async function buildKazaPdfBytes(rec, coDet) {
  if (!ek3FontB64) ek3FontB64 = pdfAssets ? pdfAssets.fontB64 : await getCachedAsset('font_tr', 'getPdfFontData');
  const pdfDoc = await PDFLib.PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const font = await pdfDoc.embedFont(b64ToBytes(ek3FontB64), { subset: true });
  const page = pdfDoc.addPage([595.28, 841.89]);
  const H = page.getHeight();

  drawPdfHeaderBar(page, font, H, 'İŞ KAZASI TESPİT TUTANAĞI VE İLK MÜDAHALE FORMU', '6331 Sayılı İSG Kanunu m.14 & 5510 Sayılı Kanun m.13 Kapsamında Düzenlenmiştir');
  let y = 86;
  y = drawPdfSecTitle(page, font, H, y, '1. İŞYERİ VE OLAY ZAMANI BİLGİLERİ');
  y = drawPdfKVRow(page, font, H, y, [['İşyeri Unvanı', (coDet && coDet.name) || rec.company.name], ['SGK Sicil No', (coDet && coDet.sgk) || '']]);
  y = drawPdfKVRow(page, font, H, y, [['Olay Tarihi / Saati', [formatDateTr(rec.examDate), rec.eventTime].filter(Boolean).join(' — ')], ['Olay Yeri / Makine', rec.place]]);

  y += 6;
  y = drawPdfSecTitle(page, font, H, y, '2. KAZAZEDE ÇALIŞAN BİLGİLERİ');
  y = drawPdfKVRow(page, font, H, y, [['Adı Soyadı', rec.employee.name], ['T.C. Kimlik No', rec.employee.tc], ['Doğum Tarihi', formatDateTr(rec.employee.birthDate)]]);
  y = drawPdfKVRow(page, font, H, y, [['Görevi / Bölümü', rec.employee.job], ['İşe Başlama', formatDateTr(rec.employee.startDate)], ['Telefon', rec.employee.phone]]);
  y = drawPdfKVRow(page, font, H, y, [['Olay Anı Yapılan İş', rec.task], ['KKD Kullanım Durumu', rec.ppe]]);

  y += 6;
  y = drawPdfSecTitle(page, font, H, y, '3. OLAYIN OLUŞ ŞEKLİ');
  y = drawPdfTextBlock(page, font, H, y, 108, rec.narrative);

  y += 6;
  y = drawPdfSecTitle(page, font, H, y, '4. YARALANMA, İLK MÜDAHALE VE SEVK BİLGİLERİ');
  y = drawPdfKVRow(page, font, H, y, [['Etkilenen Bölge', rec.bodyPart], ['Uzuv Kaybı', rec.limbLoss], ['112 Çağrı Saati', rec.call112 || '—']]);
  y = drawPdfKVRow(page, font, H, y, [['İlk Yardım / Saat', rec.firstAid], ['Sevk Edilen Hastane', rec.hospital]]);
  y = drawPdfTextBlock(page, font, H, y, 72, rec.medical);

  y += 6;
  y = drawPdfSecTitle(page, font, H, y, '5. TANIKLAR, HEKİM / İSG GÖRÜŞÜ VE EKLER');
  y = drawPdfKVRow(page, font, H, y, [['1. Tanık', rec.wit1 || '—'], ['2. Tanık', rec.wit2 || '—']]);
  y = drawPdfTextBlock(page, font, H, y, 48, [rec.opinion, rec.attachments ? ('Ekler: ' + rec.attachments) : ''].filter(Boolean).join(' | '));

  y += 10;
  y = drawPdfSecTitle(page, font, H, y, '6. TUTANAK İMZALARI (Düzenleme Tarihi: ' + formatDateTr(todayIsoLocal()) + ')');
  const sigW = 523 / 4;
  ['Kazazede / Yakını', 'Tanık', 'Birim Amiri / İşveren V.', 'İşyeri Hekimi (Kaşe/İmza)'].forEach((lbl, idx) => {
    const sx = 36 + idx * sigW;
    drawPdfBox(page, sx, y, sigW, 74, H, null, PDFLib.rgb(0.80, 0.84, 0.88));
    page.drawText(sanitizeForFont(font, lbl), { x: sx + 5, y: H - y - 11, size: 7.5, font, color: PDFLib.rgb(0.06, 0.24, 0.39) });
    if (idx === 0 && rec.employee.name) page.drawText(sanitizeForFont(font, rec.employee.name), { x: sx + 5, y: H - y - 66, size: 7, font, color: PDFLib.rgb(0.35, 0.40, 0.48) });
    if (idx === 3 && rec.doctor.doctorName) page.drawText(sanitizeForFont(font, rec.doctor.doctorName), { x: sx + 5, y: H - y - 66, size: 7, font, color: PDFLib.rgb(0.35, 0.40, 0.48) });
  });

  await drawStampAndSignature(pdfDoc, page, H, { checkId: 'kStamp', stamp: { x: 36 + sigW * 3 + 12, top: y + 16, w: 96, h: 38 }, sign: { x: 36 + sigW * 3 + 32, top: y + 18, w: 58, h: 40 } });
  return { bytes: await pdfDoc.save() };
}

async function kazaPreview() {
  const rec = kazaCollect();
  if (!rec.company.id || !rec.employee.name || !rec.narrative) return message('kMsg', 'İşyeri, Kazazede Ad Soyad ve Olayın Oluş Şekli zorunludur.', 'error');
  const win = openPreviewTab();
  message('kMsg', 'Tutanak PDF hazırlanıyor...', 'info');
  try {
    const coDet = await getCompanyDetailsCached(rec.company.id);
    const r = await buildKazaPdfBytes(rec, coDet);
    await renderPdfPreview(r.bytes, 'kPreview', win);
    message('kMsg', 'Önizleme yeni sekmede açıldı.', 'success');
  } catch (err) { if (win && !win.closed) win.close(); message('kMsg', err.message, 'error'); }
}

async function kazaSave() {
  const rec = kazaCollect();
  if (!rec.company.id || !rec.employee.name || !rec.narrative) return message('kMsg', 'İşyeri, Kazazede Ad Soyad ve Olayın Oluş Şekli zorunludur.', 'error');
  message('kMsg', 'Kaydediliyor ve yerel arşive ekleniyor...', 'info');
  try {
    const coDet = await getCompanyDetailsCached(rec.company.id);
    const r = await buildKazaPdfBytes(rec, coDet);
    const s = await callGas('saveAndArchiveKaza', { record: rec, pdfBase64: bytesToB64(r.bytes) });
    callGas('clearArchiveCache').catch(() => {});
    kazaCurrentId = s.id;
    autoLogPoliklinikFromKaza(rec, s.id);
    $('kResult').innerHTML = '<div class="pdf-result"><b>✓ İş Kazası Tutanağı Arşivlendi</b><br><a class="pdf-link" href="' + escHtml(s.url) + '" target="_blank">PDF\'i Aç</a></div>';
    message('kMsg', s.message, 'success');
    await renderPdfPreview(r.bytes, 'kPreview');
  } catch (err) { message('kMsg', err.message, 'error'); }
}

/* HASTA SEVK / KONSÜLTASYON FORMU PDF MOTORU */
function sevkCollect() {
  const co = companies.find(c => String(c.id) === val('sCompany')) || { id:'', name:'' };
  return {
    id: sevkCurrentId, company: co,
    employee: { tc: val('sTc'), name: val('sName'), job: val('sJob'), birthDate: val('sBirth'), gender: val('sGender'), phone: val('sPhone') },
    examDate: val('sDate'), urgency: val('sUrgency'), branch: val('sBranch'), reason: val('sReason'), hospital: val('sHospital'),
    bpSys: val('sBpSys'), bpDia: val('sBpDia'), pulse: val('sPulse'), temp: val('sTemp'), spo2: val('sSpo2'),
    clinical: val('sClinical'), question: val('sQuestion'), doctor: getDoctorInfo()
  };
}

async function buildSevkPdfBytes(rec, coDet) {
  if (!ek3FontB64) ek3FontB64 = pdfAssets ? pdfAssets.fontB64 : await getCachedAsset('font_tr', 'getPdfFontData');
  const pdfDoc = await PDFLib.PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const font = await pdfDoc.embedFont(b64ToBytes(ek3FontB64), { subset: true });
  const page = pdfDoc.addPage([595.28, 841.89]);
  const H = page.getHeight();

  drawPdfHeaderBar(page, font, H, 'İŞYERİ HEKİMLİĞİ HASTA SEVK VE KONSÜLTASYON FORMU', 'Öncelik: ' + rec.urgency + '  |  Tarih: ' + formatDateTr(rec.examDate));
  let y = 86;
  y = drawPdfSecTitle(page, font, H, y, 'I. İŞYERİ HEKİMİ SEVK VE KONSÜLTASYON İSTEMİ');
  y = drawPdfKVRow(page, font, H, y, [['İşyeri', (coDet && coDet.name) || rec.company.name], ['Sevk Edilen Branş', rec.branch], ['Sevk Nedeni', rec.reason]]);
  y = drawPdfKVRow(page, font, H, y, [['Çalışan Adı Soyadı', rec.employee.name], ['T.C. Kimlik No', rec.employee.tc], ['Doğum Tarihi / Cinsiyet', [formatDateTr(rec.employee.birthDate), rec.employee.gender].filter(Boolean).join(' / ')]]);
  y = drawPdfKVRow(page, font, H, y, [['Görevi / Bölümü', rec.employee.job], ['Telefon', rec.employee.phone], ['Kurum / Hastane', rec.hospital || 'İlgili Sağlık Kuruluşu']]);
  const vitStr = 'TA: ' + (rec.bpSys||'—') + '/' + (rec.bpDia||'—') + ' mmHg   |   Nabız: ' + (rec.pulse||'—') + '/dk   |   Ateş: ' + (rec.temp||'—') + ' °C   |   SpO2: %' + (rec.spo2||'—');
  y = drawPdfKVRow(page, font, H, y, [['Vital Bulgular', vitStr]]);

  y += 4;
  y = drawPdfSecTitle(page, font, H, y, 'KLİNİK ÖZET VE MUAYENE BULGULARI');
  y = drawPdfTextBlock(page, font, H, y, 82, rec.clinical);

  y += 4;
  y = drawPdfSecTitle(page, font, H, y, 'ÖN TANI VE UZMAN HEKİMDEN İSTENEN DEĞERLENDİRME');
  y = drawPdfTextBlock(page, font, H, y, 58, rec.question);

  y += 4;
  drawPdfBox(page, 36, y, 523, 56, H, null, PDFLib.rgb(0.80, 0.84, 0.88));
  page.drawText(sanitizeForFont(font, 'Sevk Eden İşyeri Hekimi: ' + (rec.doctor.doctorName || '')), { x: 44, y: H - y - 16, size: 8.5, font, color: PDFLib.rgb(0.06, 0.24, 0.39) });
  page.drawText(sanitizeForFont(font, 'Diploma / İH Belge: ' + [rec.doctor.diplomaInfo, rec.doctor.workplaceCertInfo].filter(Boolean).join('  |  ')), { x: 44, y: H - y - 30, size: 7.8, font, color: PDFLib.rgb(0.35, 0.40, 0.48) });
  page.drawText(sanitizeForFont(font, 'Tarih: ' + formatDateTr(rec.examDate)), { x: 44, y: H - y - 44, size: 8, font, color: PDFLib.rgb(0.35, 0.40, 0.48) });
  await drawStampAndSignature(pdfDoc, page, H, { checkId: 'sStamp', stamp: { x: 420, top: y + 8, w: 105, h: 40 }, sign: { x: 446, top: y + 10, w: 62, h: 42 } });

  // ALT YARI: UZMAN HEKİM YANIT BÖLÜMÜ
  y += 68;
  y = drawPdfSecTitle(page, font, H, y, 'II. UZMAN HEKİM DEĞERLENDİRME VE KONSÜLTASYON YANITI (Hastane Tarafından Doldurulacaktır)');
  y = drawPdfKVRow(page, font, H, y, [['Değerlendirme Tarihi', ''], ['Sağlık Kuruluşu / Poliklinik', '']]);
  y = drawPdfTextBlock(page, font, H, y, 58, 'Kesin / Ön Tanı ve Tetkik Sonuçları:');
  y = drawPdfTextBlock(page, font, H, y, 58, 'Önerilen Tedavi, Kontrol Sıklığı ve Çalışma Koşulları Yönünden Kanaat:');
  drawPdfBox(page, 36, y, 523, 62, H, null, PDFLib.rgb(0.80, 0.84, 0.88));
  page.drawText(sanitizeForFont(font, 'Uzman Hekim Adı Soyadı / Diploma No:'), { x: 44, y: H - y - 16, size: 8, font, color: PDFLib.rgb(0.35, 0.40, 0.48) });
  page.drawText(sanitizeForFont(font, 'Kaşe ve İmza:'), { x: 380, y: H - y - 16, size: 8, font, color: PDFLib.rgb(0.35, 0.40, 0.48) });

  return { bytes: await pdfDoc.save() };
}

async function sevkPreview() {
  const rec = sevkCollect();
  if (!rec.company.id || !rec.employee.name || !rec.branch || !rec.clinical) return message('sMsg', 'İşyeri, Ad Soyad, Sevk Branşı ve Klinik Özet zorunludur.', 'error');
  const win = openPreviewTab();
  message('sMsg', 'Sevk formu PDF hazırlanıyor...', 'info');
  try {
    const coDet = await getCompanyDetailsCached(rec.company.id);
    const r = await buildSevkPdfBytes(rec, coDet);
    await renderPdfPreview(r.bytes, 'sPreview', win);
    message('sMsg', 'Önizleme yeni sekmede açıldı.', 'success');
  } catch (err) { if (win && !win.closed) win.close(); message('sMsg', err.message, 'error'); }
}

async function sevkSave() {
  const rec = sevkCollect();
  if (!rec.company.id || !rec.employee.name || !rec.branch || !rec.clinical) return message('sMsg', 'İşyeri, Ad Soyad, Sevk Branşı ve Klinik Özet zorunludur.', 'error');
  message('sMsg', 'Kaydediliyor ve yerel arşive ekleniyor...', 'info');
  try {
    const coDet = await getCompanyDetailsCached(rec.company.id);
    const r = await buildSevkPdfBytes(rec, coDet);
    const s = await callGas('saveAndArchiveSevk', { record: rec, pdfBase64: bytesToB64(r.bytes) });
    callGas('clearArchiveCache').catch(() => {});
    sevkCurrentId = s.id;
    autoLogPoliklinikFromSevk(rec, s.id);
    $('sResult').innerHTML = '<div class="pdf-result"><b>✓ Sevk Formu Arşivlendi</b><br><a class="pdf-link" href="' + escHtml(s.url) + '" target="_blank">PDF\'i Aç</a></div>';
    message('sMsg', s.message, 'success');
    await renderPdfPreview(r.bytes, 'sPreview');
  } catch (err) { message('sMsg', err.message, 'error'); }
}

window.addEventListener('DOMContentLoaded', () => {
  bindInstantPersonSearchTo('kTc', 'kTcDd', 'kCompany', kazaSearch);
  bindInstantPersonSearchTo('sTc', 'sTcDd', 'sCompany', sevkSearch);
});


