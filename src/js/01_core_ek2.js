/* ===== TEMEL YARDIMCILAR ===== */
const $ = id => document.getElementById(id);
const val = id => ($(id) ? String($(id).value || '').trim() : '');
const escHtml = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad2 = n => String(n).padStart(2, '0');
const todayIsoLocal = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth()+1) + '-' + pad2(d.getDate()); };
const formatDateTr = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3]+'.'+m[2]+'.'+m[1] : String(iso || ''); };

function message(id, text, type) {
  const el = $(id); if (!el) return;
  el.textContent = text || '';
  el.className = text ? ('message ' + type) : 'message';
}

function callGas(name) {
  const args = Array.prototype.slice.call(arguments, 1);
  if (!(window.google && google.script && google.script.run)) {
    return fetch('/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-EK2-Token': getLocalCsrfToken() },
      body: JSON.stringify({ fn: name, args: args })
    }).then(async r => {
      const data = await r.json().catch(() => ({}));
      if (r.status === 401 && data && data.locked) {
        showPinLockScreen(data.error || 'Oturum kilitli.');
        throw new Error(data.error || 'Oturum kilitli.');
      }
      if (r.status === 402 && data && data.licenseRequired) {
        if (typeof showLicenseLockScreen === 'function') showLicenseLockScreen(data.error || 'Lisans aktivasyonu gerekli.');
        throw new Error(data.error || 'Lisans aktivasyonu gerekli.');
      }
      if (!r.ok || !data || !data.ok) throw new Error((data && data.error) || 'Yerel sunucu hatası.');
      return data.result;
    });
  }
  return new Promise((resolve, reject) => {
    const runner = google.script.run.withSuccessHandler(resolve).withFailureHandler(err => reject(new Error(err && err.message ? err.message : String(err))));
    if (typeof runner.runApi === 'function') {
      runner.runApi(name, args);
      return;
    }
    if (typeof runner[name] !== 'function') return reject(new Error('Sunucuda "' + name + '" bulunamadı. Yeni sürüm dağıtın.'));
    runner[name].apply(runner, args);
  });
}

function confirmAction(btn, fn) {
  if (btn.dataset.arm === '1') {
    btn.dataset.arm = ''; btn.classList.remove('armed'); btn.textContent = btn.dataset.lbl;
    fn(); return;
  }
  btn.dataset.lbl = btn.textContent; btn.dataset.arm = '1'; btn.classList.add('armed'); btn.textContent = 'Emin misiniz?';
  setTimeout(() => { if (btn.dataset.arm === '1') { btn.dataset.arm = ''; btn.classList.remove('armed'); btn.textContent = btn.dataset.lbl; } }, 3000);
}

/* ===== NAVİGASYON & MODLAR ===== */
function setMode(mode) {
  document.querySelectorAll('.mode-view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.sb-mode-btn').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
  $('sbNavEk2').style.display = mode === 'ek2' ? 'block' : 'none';
  if (mode === 'dash') { $('viewDash').classList.add('active'); loadDashboardSummary(false); }
  if (mode === 'ek2') $('viewEk2').classList.add('active');
  if (mode === 'ek3') { $('viewEk3').classList.add('active'); e3FillCompanies(); }
  if (mode === 'ret') { $('viewRet').classList.add('active'); retFillCompanies(); }
  if (mode === 'fl') { $('viewFl').classList.add('active'); flFillCompanies(); }
  if (mode === 'kaza') { $('viewKaza').classList.add('active'); kazaFillCompanies(); }
  if (mode === 'sevk') { $('viewSevk').classList.add('active'); sevkFillCompanies(); }
  if (mode === 'polk') { $('viewPolk').classList.add('active'); polkFillCompanies(); }
  if (mode === 'emp') { $('viewEmp').classList.add('active'); empFillCompanies(); }
  $('sidebar').classList.remove('open');
  document.body.classList.remove('mob-menu-open');
  window.scrollTo(0, 0);
}

function toggleSidebar() {
  const sb = $('sidebar');
  const isOpen = sb.classList.toggle('open');
  if (window.innerWidth <= 900) {
    document.body.classList.toggle('mob-menu-open', isOpen);
    if ($('overlay')) $('overlay').classList.toggle('open', isOpen);
  }
}
function toggleCard(id) { $(id).classList.toggle('collapsed'); }
function jumpSec(id) {
  const el = $(id); if (!el) return;
  el.classList.remove('collapsed');
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if ($('excelMapModal')) $('excelMapModal').classList.remove('open');
  $('sidebar').classList.remove('open');
  document.body.classList.remove('mob-menu-open');
  if ($('overlay')) $('overlay').classList.remove('open');
}

function openDrawer(tab) {
  closeAllOverlays();
  $('overlay').classList.add('open');
  $('archiveDrawer').classList.add('open');
  drTab(tab || 'archive');
}

function openModal(id) {
  closeAllOverlays();
  $('overlay').classList.add('open');
  $(id).classList.add('open');
}

function closeAllOverlays() {
  $('overlay').classList.remove('open');
  $('archiveDrawer').classList.remove('open');
  $('companyModal').classList.remove('open');
  $('settingsModal').classList.remove('open');
  $('tcMultiModal').classList.remove('open');
  $('transferModal').classList.remove('open');
  if ($('pwaGuideModal')) $('pwaGuideModal').classList.remove('open');
  if ($('feedbackModal')) $('feedbackModal').classList.remove('open');
  if ($('handoverModal')) $('handoverModal').classList.remove('open');
  if ($('aiKeyModal')) { $('aiKeyModal').classList.remove('open'); if (typeof _aiKeyModalResolver === 'function') { const _r = _aiKeyModalResolver; _aiKeyModalResolver = null; _r(''); } }
  if ($('excelMapModal')) $('excelMapModal').classList.remove('open');
  $('sidebar').classList.remove('open');
  document.body.classList.remove('mob-menu-open');
}

function stTab(tab) {
  ['doc','stamp','excel','sec'].forEach(t => {
    const p = $('stPane' + t[0].toUpperCase() + t.slice(1));
    const b = $('stTab' + t[0].toUpperCase() + t.slice(1));
    if (p) p.style.display = t === tab ? 'block' : 'none';
    if (b) b.classList.toggle('on', t === tab);
  });
  if (tab === 'sec') { checkLocalAuthStatus(); }
}

document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAllOverlays(); });

/* ===== DURUM VE VERİ DEĞİŞKENLERİ ===== */
let companies = [];
let loadedEmployeeTc = '';
let quickFillData = null;
let quickFillLastTc = '';
let lastSavedEK2ReportId = '';
let lastSavedSignature = '';
let lastAutoJob = '';
let stampAssets = { kase: null, imza: null };
let pdfAssets = null;
let sugDb = {};

/* ===== SABİT LİSTELER ===== */
const EXAM_SYSTEM_FIELDS = [
  ['examEye','a) Duyu organları – Göz'], ['examEnt','a) Duyu organları – KBB'], ['examSkin','a) Duyu organları – Deri'],
  ['examCardio','b) Kardiyovasküler sistem'], ['examResp','c) Solunum sistemi'], ['examDigestive','d) Sindirim sistemi'],
  ['examUrogenital','e) Ürogenital sistem'], ['examMsk','f) Kas-iskelet sistemi'], ['examNeuro','g) Nörolojik muayene'],
  ['examPsych','Ğ) Psikiyatrik muayene'], ['examOther','h) Diğer']
];

const EXAM_LAB_FIELDS = [
  ['labBlood','a) Biyolojik – Kan'], ['labUrine','a) Biyolojik – İdrar'], ['labRadiology','b) Radyolojik analizler'],
  ['labAudiometry','c) Fizyolojik – Odyometre'], ['labSft','c) Fizyolojik – SFT'], ['labPsychTests','d) Psikolojik testler'], ['labOther','e) Diğer']
];

const EXAM_EXTRA_BUTTONS = {
  labOther: [
    ['EKG', 'EKG: NORMAL'],
    ['Göz', 'GÖZ: REFRAKSİYON KUSURU YOK/ RENK KÖRLÜĞÜ YOK']
  ]
};

const EXAM_NORMAL_TEXT = {
  examEye:'Göz hareketleri doğal, pupiller izokorik, ışık refleksi +/+',
  examEnt:'Kulak zarları doğal, nazal pasaj açık, orofarenks doğal',
  examSkin:'Deri doğal, lezyon veya döküntü yok',
  examCardio:'S1 S2 doğal, ritmik, ek ses ve üfürüm yok',
  examResp:'Solunum sesleri doğal, ral ve ronküs yok',
  examDigestive:'Batın rahat, hassasiyet ve defans yok, organomegali yok',
  examUrogenital:'Doğal, kostovertebral açı hassasiyeti (-/-)',
  examMsk:'Eklem hareketleri serbest ve ağrısız, deformite yok',
  examNeuro:'Bilinç açık, oryante, kooperasyon tam, patolojik refleks yok',
  examPsych:'Oryantasyon ve kooperasyon tam, duygudurum ve düşünce içeriği doğal',
  examOther:'Patolojik bulgu saptanmadı',
  labBlood:'HEMOGRAM: NORMAL ; AKŞ: NORMAL; KCFT: NORMAL; BFT: NORMAL',
  labUrine:'TİT: NORMAL',
  labRadiology:'PAAG: NORMAL ; PNÖMOKONYOZ: NORMAL',
  labAudiometry:'NORMAL', labSft:'NORMAL', labPsychTests:'-',
  labOther:'EKG: NORMAL; GÖZ: REFRAKSİYON KUSURU YOK/ RENK KÖRLÜĞÜ YOK'
};

const FAMILY_OK = 'SAĞ- SAĞLIKLI';
const CHRONIC_TEMPLATE = 'KRONİK HASTALIK YOK . BİLİNEN ALLERJİ YOK. KULLANDIĞI İLAÇ YOK. AİLEDE KARDİYAK ÖYKÜ YOK';

const CONCLUSION_OTHER = 'Diğer';
const CONCLUSION_TYPES = [
  ['1', '1 – İşinde bedenen ve ruhen çalışmaya elverişlidir'],
  ['2', '2 – Şartı ile çalışmaya elverişlidir']
];
const CONCLUSION_CONDITIONS = [
  'KKD kullanması', 'Sorumlu personel nezareti', 'İlaçlarını düzenli kullanması',
  'Yıllık uzman hekim kontrolü', 'Gözlük/lens kullanması', 'Ağır yük kaldırmaması'
];
const CONCLUSION_EXTRAS = [
  'Gece çalışabilir', 'Vardiyalı çalışabilir', 'Yüksekte çalışabilir',
  'Fazla mesai yapabilir', 'Tehlikeli ve çok tehlikeli işlerde çalışabilir'
];
const COND_LINE1 = { width: 258, size: 8.5 };
const COND_LINE2 = { width: 495, size: 6.5 };

const anamnezGroups = [
  { id: 'complaints', title: '1. Yakınmalar', items: ['Balgamlı öksürük','Nefes darlığı','Göğüs ağrısı','Çarpıntı','Sırt ağrısı','İshal veya kabızlık','Eklemlerde ağrı'] },
  { id: 'diseases', title: '2. Geçirilen Hastalıklar', items: ['Kalp hastalığı','Şeker hastalığı','Böbrek rahatsızlığı','Sarılık','Mide veya on iki parmak ülseri','İşitme kaybı','Görme bozukluğu','Sinir sistemi hastalığı','Deri hastalığı','Besin zehirlenmesi'] }
];

const anamnezQuestions = [
  { id:'hospital', q:'3. Hastanede yattınız mı?', ph:'Yatış tanısı ve açıklama' },
  { id:'surgery', q:'4. Ameliyat geçirdiniz mi?', ph:'Ameliyat türü ve tarihi' },
  { id:'accident', q:'5. İş kazası geçirdiniz mi?', ph:'Kaza tarihi ve açıklaması' },
  { id:'occupational', q:'6. Meslek hastalığı şüphesiyle tetkik/muayene?', ph:'Sonuç' },
  { id:'disability', q:'7. Maluliyet aldınız mı?', ph:'Neden ve oranı' },
  { id:'treatment', q:'8. Şu anda tedavi görüyor musunuz?', ph:'Tedavi ve ilaçlar' }
];

const anamnezAnswers = {};
let anamListMode = false;

/* ===== AÇILIŞ YÜKLEMESİ ===== */
async function initApp() {
  $('examDate').value = todayIsoLocal();
  $('e3Date').value = todayIsoLocal();
  $('e3BulkDate').value = todayIsoLocal();
  $('rDate').value = todayIsoLocal();
  $('flDate').value = todayIsoLocal();
  $('flBulkDate').value = todayIsoLocal();

  const y = new Date().getFullYear(), d = new Date();
  const tr = pad2(d.getDate())+'.'+pad2(d.getMonth()+1)+'.'+y;
  let to = '<option value="">Seç</option><option value="'+tr+'">Bugün</option>';
  for (let i=0;i<5;i++) to += '<option>'+(y-i)+'</option>';
  to += '<option>Yok</option><option>Bilinmiyor</option>';
  $('tetQuick').innerHTML = to;

  buildExamRows('examSystems', EXAM_SYSTEM_FIELDS);
  buildExamRows('examLabs', EXAM_LAB_FIELDS);
  buildChips('conclusionTypeChips', CONCLUSION_TYPES);
  buildChips('conclusionConditionsChips', CONCLUSION_CONDITIONS.concat([CONCLUSION_OTHER]));
  buildChips('conclusionExtrasChips', CONCLUSION_EXTRAS);
  initAnamnezState();
  renderAnamnez();
  initEk3Ui();
  initRetUi();
  initFlUi();
  sugApply();

  // 1. ANINDA AÇILIŞ (0 ms): Tarayıcı önbelleğinden şirketler, hekim, rehber ve kaşe yüklenir
  hydrateFromLocalCache();
  initSearchableCompanyBox();
  initInstantPersonSearch();

  // 2. ARKA PLAN SENKRONİZASYONU (~0.4 sn): Hafif ana veriyi güncelle
  try {
    let data;
    try {
      data = await callGas('getInitialData');
    } catch (e) {
      const [cRes, dRes] = await Promise.all([callGas('getCompanies'), callGas('getDoctorSettings')]);
      data = { companies: cRes || [], doctor: (dRes && dRes.settings) || {}, hazards: {}, directory: [] };
    }

    companies = data.companies || [];
    fillCompanySelects();

    const doc = data.doctor || {};
    $('doctorName').value = doc.doctorName || '';
    $('doctorDiploma').value = doc.diplomaInfo || '';
    $('doctorRegistry').value = doc.diplomaRegistryInfo || '';
    $('doctorCert').value = doc.workplaceCertInfo || '';

    companyHazards = Object.assign(getLocalHazards(), data.hazards || {});
    if (Array.isArray(data.directory)) employeeDirectory = data.directory;

    if (data && data.aiModel) { window._remoteAiModel = String(data.aiModel).trim(); }
    if (data && data.templateStatus && typeof renderTemplateStatusNotice === 'function') {
      renderTemplateStatusNotice(data.templateStatus);
    }
    saveBootCache({ companies, doctor: doc, hazards: companyHazards, directory: employeeDirectory });

    // 3. AĞIR VERİLER (Kaşe/İmza ve Öneriler): Açılışı bekletmeden sessizce arka planda yükle
    loadBackgroundAssets();
  } catch (err) {
    if (!companies.length) message('searchMessage', 'Başlangıç verileri yüklenemedi: ' + err.message, 'error');
  }
  updateStatus();
}

function fillCompanySelects() {
  const opts = '<option value="">Şirket seçiniz</option>' + companies.map(c => '<option value="'+escHtml(c.id)+'">'+escHtml(c.name)+'</option>').join('');
  ['company','e3Company','rCompany','flCompany','kCompany','sCompany','pCompany','empCompany'].forEach(id => {
    const el = $(id); if (!el) return;
    const prev = el.value;
    el.innerHTML = opts;
    if (prev) el.value = prev;
  });
  syncCompanySearchUi();
  if (typeof syncDashCompanySelect === 'function') syncDashCompanySelect();
}

/* ===== ŞİRKET & ÇALIŞAN ===== */
async function saveCompany() {
  const editId = val('cEditId');
  const hz = val('cHazard') || 'tehlikeli';
  const company = { id: editId, name: val('cName'), sgk: val('cSgk'), phone: val('cPhone'), email: val('cEmail'), address: val('cAddress'), hazardClass: hz };
  if (!company.name) return message('companyMessage', 'Şirket ünvanı zorunludur.', 'error');
  try {
    const r = editId ? await callGas('updateCompany', company) : await callGas('addCompany', company);
    const cid = r.companyId || editId;
    delete companyDetailsCache[cid];
    invalidateDashboardCache();
    message('companyMessage', r.message, 'success');
    companies = await callGas('getCompanies');
    fillCompanySelects();
    saveCompanyHazard(cid, hz);
    $('company').value = cid;
    if ($('viewEmp') && $('viewEmp').classList.contains('active') && $('empCompany')) $('empCompany').value = cid;
    syncCompanySearchUi();
    saveBootCache({ companies, doctor: getDoctorInfo(), hazards: companyHazards });
    setTimeout(() => {
      closeAllOverlays();
      if ($('viewDash') && $('viewDash').classList.contains('active')) loadDashboardSummary(true);
    }, 650);
    updateStatus();
  } catch (err) { message('companyMessage', err.message, 'error'); }
}


function resetEk2ClinicalForNewPerson_() {
  ['birthPlace','maritalStatus','childrenCount','bloodGroup','jobDescription','department',
   'previous1Sector','previous1Job','previous1Dates','previous2Sector','previous2Job','previous2Dates',
   'previous3Sector','previous3Job','previous3Dates','personalHistory','chronicDiseases',
   'vaccineTetanus','vaccineHepatitis','vaccineOther','familyMother','familyFather','familySibling','familyChildren',
   'examBpSys','examBpDia','examPulse','examHeight','examWeight','examBmi','conclusionText','conclusionOther','conclusionNote'
  ].forEach(id => { if ($(id)) $(id).value = ''; });
  if ($('prevRow2')) $('prevRow2').style.display = 'none';
  if ($('prevRow3')) $('prevRow3').style.display = 'none';
  updatePrevBtn();
  EXAM_SYSTEM_FIELDS.concat(EXAM_LAB_FIELDS).forEach(([id]) => { if ($(id)) $(id).value = ''; });
  setCheckedChips('conclusionTypeChips', []);
  setCheckedChips('conclusionConditionsChips', []);
  setCheckedChips('conclusionExtrasChips', []);
  Object.keys(anamnezAnswers).forEach(k => delete anamnezAnswers[k]);
  initAnamnezState(); renderAnamnez();
  if ($('anamDeclOk')) $('anamDeclOk').checked = false;
  $('examDate').value = todayIsoLocal();
  $('examType').value = '';
  lastSavedEK2ReportId = ''; lastSavedSignature = ''; lastAutoJob = ''; formIsDirty = false;
  $('pdfResult').innerHTML = ''; $('pdfPreview').innerHTML = '';
  updateBmi(); updateConclusionUI();
}

async function searchEmployee() {
  const raw = val('tc'), companyId = val('company');
  const tc = raw.replace(/\D/g, '');

  // Ad-Soyad yazıp Sorgula'ya basıldıysa anlık rehberden bul
  if (!/^\d{11}$/.test(tc)) {
    const hits = filterDirectory(raw);
    if (hits.length === 1) {
      selectDirectoryPerson(hits[0]);
      return;
    } else if (hits.length > 1) {
      showTcDropdown(hits);
      return message('searchMessage', hits.length + ' kişi eşleşti; listeden seçiniz.', 'info');
    }
    return message('searchMessage', '11 haneli T.C. veya kayıtlı bir Ad Soyad giriniz.', 'error');
  }

  $('tc').value = tc;
  $('tcSearchDd').classList.remove('open');
  if (loadedEmployeeTc && loadedEmployeeTc !== tc) {
    resetEk2ClinicalForNewPerson_();
  }
  message('searchMessage', 'Sorgulanıyor...', 'info');

  try {
    // 1. İşyeri seçiliyse önce o işyerinde ara
    if (companyId) {
      const r = await callGas('searchEmployee', tc, companyId);
      if (r.found) {
        loadedEmployeeTc = tc;
        fillEmployee(r);
        message('searchMessage', 'Çalışan kaydı bulundu ve dolduruldu.', 'success');
        updateEmployeeButton(); updateStatus();
        return;
      }
    }

    // 2. İşyeri seçili değilse veya o işyerinde yoksa TÜM şirketlerde global T.C. ara
    let g;
    try {
      g = await callGas('searchEmployeeByTcGlobal', tc);
    } catch (e) {
      if (!companyId) return message('searchMessage', 'Önce işyeri seçiniz (veya Code.gs v9 güncellemesini yapınız).', 'error');
      g = { found: false, matches: [] };
    }

    if (g && g.found && g.matches && g.matches.length === 1) {
      const m = g.matches[0];
      $('company').value = m.companyId;
      syncCompanySearchUi();
      loadedEmployeeTc = tc;
      fillEmployee(m);
      message('searchMessage', 'Çalışan "' + m.companyName + '" işyerinde bulundu ve dolduruldu.', 'success');
    } else if (g && g.found && g.matches && g.matches.length > 1) {
      openTcMultiPicker(g.matches);
      message('searchMessage', 'Bu T.C. ' + g.matches.length + ' farklı işyerinde kayıtlı; lütfen işyeri seçiniz.', 'info');
    } else {
      loadedEmployeeTc = '';
      clearEmployee();
      message('searchMessage', 'Kayıt bulunamadı. Yeni çalışan bilgilerini girebilirsiniz.', 'info');
    }
    updateEmployeeButton();
    updateStatus();
  } catch (err) { message('searchMessage', err.message, 'error'); }
}

function fillEmployee(d) {
  $('eName').value = d.name || '';
  $('eBirth').value = d.birthDate || '';
  $('eGender').value = d.gender || '';
  $('ePhone').value = d.phone || '';
  $('eAddress').value = d.address || '';
  $('eEducation').value = d.education || '';
  $('eOccupation').value = d.occupation || '';
  $('eStart').value = d.startDate || '';
  ['birthPlace','maritalStatus','childrenCount','department'].forEach(id => { if (d[id]) $(id).value = d[id]; });
  if (d.firstAid !== undefined) $('eFirstAid').value = d.firstAid || '';
  if (d.firstAidValidUntil !== undefined) $('eFirstAidDate').value = d.firstAidValidUntil || '';
  if ($('eCustomNextDate') && d.customNextDate !== undefined) $('eCustomNextDate').value = d.customNextDate || '';
  if ($('eRiskNote') && d.riskNote !== undefined) $('eRiskNote').value = d.riskNote || '';
  loadedEmployeeStatus = (d.status || 'active').toLowerCase();
  loadedEmployeeLeftDate = d.leftDate || '';
  loadedEmployeeLeftNote = d.leftNote || '';
  renderEmployeeStatusUi();
  syncConclusionJob();
}

function clearEmployee() {
  ['eName','eBirth','eGender','ePhone','eAddress','eEducation','eOccupation','eStart','eFirstAid','eFirstAidDate','eCustomNextDate','eRiskNote'].forEach(id => { if ($(id)) $(id).value = ''; });
  loadedEmployeeStatus = 'active'; loadedEmployeeLeftDate = ''; loadedEmployeeLeftNote = '';
  renderEmployeeStatusUi();
}

function updateEmployeeButton() {
  $('btnSaveEmp').textContent = loadedEmployeeTc ? 'Çalışanı Güncelle' : 'Çalışanı Kaydet';
  $('tcFixWrap').style.display = loadedEmployeeTc ? 'block' : 'none';
  if ($('btnTransferEmp')) $('btnTransferEmp').style.display = loadedEmployeeTc ? 'inline-flex' : 'none';
  renderEmployeeStatusUi();
}

async function saveEmployee() {
  const tc = val('tc');
  if (loadedEmployeeTc && tc !== loadedEmployeeTc) {
    return message('employeeMessage', 'T.C. değiştirilmiş. Başka kişi için Sorgula yapın veya T.C. düzelt kullanın.', 'error');
  }
  const emp = {
    tc, companyId: val('company'), name: val('eName'), birthDate: $('eBirth').value, gender: $('eGender').value,
    phone: val('ePhone'), address: val('eAddress'), education: val('eEducation'), occupation: val('eOccupation'),
    startDate: $('eStart').value, birthPlace: val('birthPlace'), maritalStatus: $('maritalStatus').value,
    childrenCount: val('childrenCount'), department: val('department'), firstAid: $('eFirstAid').value, firstAidValidUntil: $('eFirstAidDate').value,
    customNextDate: val('eCustomNextDate'), riskNote: val('eRiskNote')
  };
  try {
    const r = await callGas('saveEmployee', emp);
    loadedEmployeeTc = tc;
    updateEmployeeButton();
    invalidateDashboardCache();
    message('employeeMessage', r.message, 'success');
    updateStatus();
  } catch (err) { message('employeeMessage', err.message, 'error'); }
}

async function fixEmployeeTc() {
  const n = val('tcFixNew'), cid = val('company');
  if (!/^\d{11}$/.test(n)) return message('employeeMessage', 'Yeni T.C. 11 rakam olmalıdır.', 'error');
  try {
    const r = await callGas('changeEmployeeTc', cid, loadedEmployeeTc, n);
    loadedEmployeeTc = n; $('tc').value = n; $('tcFixNew').value = '';
    message('employeeMessage', r.message, 'success');
  } catch (err) { message('employeeMessage', err.message, 'error'); }
}

/* ===== HIZLI DOLDUR ===== */
$('tc').addEventListener('input', () => {
  const tc = val('tc');
  $('btnQuickFill').classList.remove('show');
  quickFillData = null;
  if (!/^\d{11}$/.test(tc)) { quickFillLastTc = ''; return; }
  if (tc === quickFillLastTc) return;
  quickFillLastTc = tc;
  window._prevExamVitalRef = null;
  if (typeof renderPrevVitalStrip === 'function') renderPrevVitalStrip();
  callGas('findLatestRecordByTc', tc).then(r => {
    if (val('tc') !== tc || !r || !r.found) return;
    quickFillData = r;
    const exPrev = (r.record && r.record.examination) || {};
    window._prevExamVitalRef = {
      examDate: r.examDate || exPrev.examDate || '',
      bpSys: exPrev.bpSys || '', bpDia: exPrev.bpDia || '',
      pulse: exPrev.pulse || '', weight: exPrev.weight || '',
      height: exPrev.height || '', bmi: exPrev.bmi || ''
    };
    if (typeof renderPrevVitalStrip === 'function') renderPrevVitalStrip();
    $('btnQuickFill').classList.add('show');
    $('btnQuickFill').title = 'Son muayene: ' + (r.examDate || '—');
  }).catch(() => {});
});

function applyQuickFill() {
  if (!quickFillData) return;
  const rec = quickFillData.record;
  if (rec.company && rec.company.id) { $('company').value = rec.company.id; syncCompanySearchUi(); }
  fillEmployee(rec.employee || {});
  const hist = rec.personalAndWorkHistory || {};
  Object.keys(hist).forEach(id => { if ($(id)) $(id).value = hist[id]; });
  [2,3].forEach(n => {
    const has = ['Sector','Job','Dates'].some(p => hist['previous'+n+p]);
    $('prevRow'+n).style.display = has ? 'block' : 'none';
  });
  updatePrevBtn();
  Object.keys(anamnezAnswers).forEach(k => delete anamnezAnswers[k]);
  Object.assign(anamnezAnswers, JSON.parse(JSON.stringify(rec.anamnesis || {})));
  initAnamnezState();
  renderAnamnez();

  const ex = rec.examination || {};
  // K5: Eski tansiyon, nabız, kilo ve laboratuvar sonuçları yeni muayeneye taşınmaz (sadece boy korunur)
  ['examBpSys','examBpDia','examPulse','examWeight','examBmi'].forEach(id => { if ($(id)) $(id).value = ''; });
  if ($('examHeight')) $('examHeight').value = ex.height || '';
  EXAM_SYSTEM_FIELDS.concat(EXAM_LAB_FIELDS).forEach(([id]) => { if ($(id)) $(id).value = ''; });
  updateBmi();
  setConclusionData({});
  $('examDate').value = todayIsoLocal();
  $('examType').value = '';
  $('btnQuickFill').classList.remove('show');
  message('searchMessage', 'Kimlik, özgeçmiş ve anamnez aktarıldı. Yeni muayene için vital, fizik muayene, laboratuvar ve kanaat alanlarını doldurunuz.', 'success');
  updateStatus();
}

/* ===== ÖZGEÇMİŞ & ÖNCEKİ İŞYERLERİ ===== */
function famText(n) { const k = parseInt(n, 10); return k > 0 ? k + ' ' + FAMILY_OK : FAMILY_OK; }
function fillFamilyAll() {
  $('familyMother').value = FAMILY_OK;
  $('familyFather').value = FAMILY_OK;
  $('familySibling').value = FAMILY_OK;
  $('familyChildren').value = famText(val('childrenCount'));
  updateStatus();
}
function applyHistoryTemplate() {
  if (!val('personalHistory')) $('personalHistory').value = 'Özellik yok';
  $('chronicDiseases').value = CHRONIC_TEMPLATE;
  fillFamilyAll();
}
function updatePrevBtn() {
  $('addPrevBtn').disabled = ![1,2,3].find(i => $('prevRow'+i).style.display === 'none');
}
function addPreviousWorkplace() {
  const n = [1,2,3].find(i => $('prevRow'+i).style.display === 'none');
  if (n) $('prevRow'+n).style.display = 'block';
  updatePrevBtn();
}
function removePreviousWorkplace(n) {
  ['Sector','Job','Dates'].forEach(p => { $('previous'+n+p).value = ''; });
  if (n > 1) $('prevRow'+n).style.display = 'none';
  updatePrevBtn();
}

/* ===== ANAMNEZ ===== */
function initAnamnezState() {
  anamnezGroups.forEach(g => {
    if (!anamnezAnswers[g.id]) anamnezAnswers[g.id] = {};
    g.items.forEach((_, i) => { if (!anamnezAnswers[g.id]['item_'+i]) anamnezAnswers[g.id]['item_'+i] = { answer: 'Hayır', explanation: '' }; });
  });
  anamnezQuestions.forEach(q => { if (!anamnezAnswers[q.id]) anamnezAnswers[q.id] = { answer: 'Hayır', explanation: '' }; });
  ['smoking','alcohol'].forEach(k => { if (!anamnezAnswers[k]) anamnezAnswers[k] = { status: 'Hayır', years: '', yearsAgo: '', amount: '', frequency: '' }; });
}

function toggleAnamMode() {
  anamListMode = !anamListMode;
  $('anamChipArea').style.display = anamListMode ? 'none' : 'block';
  $('anamListArea').style.display = anamListMode ? 'block' : 'none';
  $('btnAnamMode').textContent = anamListMode ? 'Çip Görünümü' : 'Liste Görünümü';
  renderAnamnez();
}

function resetAnamAllNo() {
  anamnezGroups.forEach(g => g.items.forEach((_, i) => { anamnezAnswers[g.id]['item_'+i] = { answer: 'Hayır', explanation: '' }; }));
  renderAnamnez();
  updateStatus();
}

function renderAnamnez() {
  const chipHost = $('anamChipArea');
  chipHost.innerHTML = '';
  const yesItems = [];

  anamnezGroups.forEach(g => {
    const lbl = document.createElement('div');
    lbl.className = 'note'; lbl.style.cssText = 'font-weight:700;margin-top:8px';
    lbl.textContent = g.title;
    chipHost.appendChild(lbl);

    const wrap = document.createElement('div');
    wrap.className = 'chip-wrap';
    g.items.forEach((it, i) => {
      const st = anamnezAnswers[g.id]['item_'+i];
      if (st.answer === 'Evet') yesItems.push([it, st]);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip red' + (st.answer === 'Evet' ? ' on' : '');
      b.textContent = it;
      b.onclick = () => {
        st.answer = st.answer === 'Evet' ? 'Hayır' : 'Evet';
        if (st.answer !== 'Evet') st.explanation = '';
        renderAnamnez(); updateStatus();
      };
      wrap.appendChild(b);
    });
    chipHost.appendChild(wrap);
  });

  if (yesItems.length) {
    const box = document.createElement('div');
    box.className = 'an-expl';
    box.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;flex-wrap:wrap"><span class="note" style="font-weight:700">Evet işaretlenenler için açıklama (isteğe bağlı):</span><button type="button" class="ai-btn" id="btnAiAnamYes" onclick="aiPolishAnamnezBatch(\'yes\', \'btnAiAnamYes\')">✨ Açıklamaları Toparla</button></div>';
    yesItems.forEach(([label, st]) => {
      const r = document.createElement('div');
      r.className = 'an-expl-row';
      r.innerHTML = '<span style="font-size:12.5px;font-weight:600">'+escHtml(label)+'</span>';
      const inp = document.createElement('input');
      inp.value = st.explanation || ''; inp.placeholder = 'Açıklama';
      inp.oninput = () => { st.explanation = inp.value; };
      r.appendChild(inp);
      box.appendChild(r);
    });
    chipHost.appendChild(box);
  }

  if (anamListMode) {
    const lh = $('anamListArea'); lh.innerHTML = '';
    anamnezGroups.forEach(g => {
      const h = document.createElement('div'); h.style.cssText = 'font-weight:700;margin:8px 0 4px;color:var(--primary)'; h.textContent = g.title; lh.appendChild(h);
      g.items.forEach((it, i) => {
        const st = anamnezAnswers[g.id]['item_'+i];
        const row = document.createElement('div');
        row.style.cssText = 'display:grid;grid-template-columns:190px 100px 1fr;gap:8px;align-items:center;padding:4px 0;border-bottom:1px solid #eef2f6';
        row.innerHTML = '<span>'+escHtml(it)+'</span>';
        const sel = document.createElement('select');
        sel.innerHTML = '<option>Hayır</option><option>Evet</option>'; sel.value = st.answer;
        sel.onchange = () => { st.answer = sel.value; if (st.answer !== 'Evet') st.explanation = ''; renderAnamnez(); updateStatus(); };
        const inp = document.createElement('input');
        inp.value = st.explanation || ''; inp.disabled = st.answer !== 'Evet'; inp.placeholder = st.answer === 'Evet' ? 'Açıklama' : '';
        inp.oninput = () => { st.explanation = inp.value; };
        row.appendChild(sel); row.appendChild(inp); lh.appendChild(row);
      });
    });
  }

  const eh = $('anamExtraArea'); eh.innerHTML = '';
  anamnezQuestions.forEach(q => {
    const st = anamnezAnswers[q.id];
    const row = document.createElement('div');
    row.style.cssText = 'display:grid;grid-template-columns:250px 100px 1fr;gap:8px;align-items:center;padding:5px 0;border-bottom:1px solid #eef2f6';
    row.innerHTML = '<span style="font-size:12.5px;font-weight:600">'+escHtml(q.q)+'</span>';
    const sel = document.createElement('select');
    sel.innerHTML = '<option>Hayır</option><option>Evet</option>'; sel.value = st.answer;
    sel.onchange = () => { st.answer = sel.value; renderAnamnez(); updateStatus(); };
    const inp = document.createElement('input');
    inp.value = st.explanation || ''; inp.disabled = st.answer !== 'Evet'; inp.placeholder = st.answer === 'Evet' ? q.ph : '';
    inp.oninput = () => { st.explanation = inp.value; };
    row.appendChild(sel); row.appendChild(inp); eh.appendChild(row);
  });

  [['smoking','9. Sigara','amount','Günlük adet'],['alcohol','10. Alkol','frequency','Sıklık']].forEach(([id, title, k2, l2]) => {
    const st = anamnezAnswers[id];
    const row = document.createElement('div'); row.className = 'subrow';
    row.innerHTML = '<b style="width:90px;color:var(--primary)">'+title+'</b>';
    const sel = document.createElement('select');
    sel.innerHTML = '<option>Hayır</option><option>Bırakmış</option><option>Evet</option>'; sel.value = st.status;
    sel.onchange = () => { st.status = sel.value; renderAnamnez(); updateStatus(); };
    row.appendChild(sel);
    const mkIn = (ph, key) => { const i = document.createElement('input'); i.placeholder = ph; i.value = st[key] || ''; i.oninput = () => { st[key] = i.value; }; row.appendChild(i); };
    if (st.status === 'Evet') { mkIn('Kaç yıldır', 'years'); mkIn(l2, k2); }
    if (st.status === 'Bırakmış') { mkIn('Kaç yıl önce', 'yearsAgo'); mkIn('Kaç yıl içti', 'years'); mkIn(l2, k2); }
    eh.appendChild(row);
  });
}

/* ===== VİTAL, MUAYENE, LABORATUVAR ===== */
function buildExamRows(hostId, fields) {
  const host = $(hostId); host.innerHTML = '';
  fields.forEach(([id, label]) => {
    const row = document.createElement('div'); row.className = 'exam-row';
    const l = document.createElement('label'); l.setAttribute('for', id); l.textContent = label;
    const inp = document.createElement('input'); inp.id = id;
    const btns = document.createElement('div'); btns.className = 'ex-btns';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'secondary'; b.textContent = 'Normal';
    b.onclick = () => { inp.value = EXAM_NORMAL_TEXT[id] || 'Normal'; updateStatus(); };
    btns.appendChild(b);
    (EXAM_EXTRA_BUTTONS[id] || []).forEach(([t, txt]) => {
      const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'secondary'; b2.textContent = t;
      b2.onclick = () => {
        const cur = inp.value.trim();
        if (cur.indexOf(txt) === -1) inp.value = cur ? cur.replace(/[;\s]+$/, '') + '; ' + txt : txt;
        updateStatus();
      };
      btns.appendChild(b2);
    });
    row.appendChild(l); row.appendChild(inp); row.appendChild(btns);
    host.appendChild(row);
  });
}

function updateBmi() {
  const h = parseFloat($('examHeight').value), w = parseFloat($('examWeight').value);
  const out = $('examBmi'), pill = $('bmiClass');
  if (h > 0 && w > 0) {
    const v = w / Math.pow(h / 100, 2);
    out.value = v.toFixed(1);
    let t, c;
    if (v < 18.5) { t = 'Zayıf'; c = 'lo'; }
    else if (v < 25) { t = 'İdeal Kiloda'; c = 'ok'; }
    else if (v < 30) { t = 'Fazla Kilolu'; c = 'hi'; }
    else if (v < 40) { t = 'Obez'; c = 'ob'; }
    else { t = 'Morbid Obez'; c = 'mo'; }
    pill.className = 'bmi-pill ' + c;
    pill.textContent = 'BKİ ' + v.toFixed(1).replace('.', ',') + ' · ' + t;
    pill.style.display = 'inline-block';
  } else {
    out.value = ''; pill.style.display = 'none';
  }
}

function fillAllNormal() {
  EXAM_SYSTEM_FIELDS.forEach(([id]) => { if (!val(id)) $(id).value = EXAM_NORMAL_TEXT[id] || 'Normal'; });
  updateStatus();
}
function fillLabsNormal() {
  EXAM_LAB_FIELDS.forEach(([id]) => { if (!val(id)) $(id).value = EXAM_NORMAL_TEXT[id] || 'NORMAL'; });
  updateStatus();
}
function fillStandardExam() {
  fillAllNormal(); fillLabsNormal();
  if (!val('personalHistory')) $('personalHistory').value = 'Özellik yok';
  if (!val('chronicDiseases')) $('chronicDiseases').value = CHRONIC_TEMPLATE;
  ['familyMother','familyFather','familySibling','familyChildren'].forEach(id => {
    if (!val(id)) $(id).value = id === 'familyChildren' ? famText(val('childrenCount')) : FAMILY_OK;
  });
  syncConclusionJob(true);
  updateStatus();
  message('saveMessage', 'Boş alanlar normal ile dolduruldu. TA, nabız, boy ve kiloyu girmeyi unutmayın.', 'info');
}

/* ===== KANAAT ===== */
function buildChips(hostId, items) {
  const box = $(hostId); box.innerHTML = '';
  items.forEach(it => {
    const v = Array.isArray(it) ? it[0] : it, t = Array.isArray(it) ? it[1] : it;
    const lbl = document.createElement('label'); lbl.className = 'chip';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.value = v;
    cb.onchange = () => { updateConclusionUI(); updateStatus(); };
    lbl.appendChild(cb); lbl.appendChild(document.createTextNode(t));
    box.appendChild(lbl);
  });
}
const getCheckedChips = id => Array.from(document.querySelectorAll('#'+id+' input:checked')).map(c => c.value);
const setCheckedChips = (id, vals) => { const l = Array.isArray(vals) ? vals : []; document.querySelectorAll('#'+id+' input').forEach(c => c.checked = l.includes(c.value)); };

function measureWidthPt(text, sizePt) {
  if (!measureWidthPt.ctx) measureWidthPt.ctx = document.createElement('canvas').getContext('2d');
  measureWidthPt.ctx.font = '100px Arial, Helvetica, sans-serif';
  return measureWidthPt.ctx.measureText(text).width * sizePt / 100;
}

function layoutConditionsWith(items, measure) {
  const line1 = []; let i = 0;
  while (i < items.length) {
    const test = line1.concat([items[i]]).join(', ');
    if (line1.length === 0 || measure(test, COND_LINE1.size) <= COND_LINE1.width) { line1.push(items[i]); i++; }
    else break;
  }
  const t1 = line1.join(', '), rest = items.slice(i).join(', ');
  const overflow = measure(t1, COND_LINE1.size) > COND_LINE1.width || (rest !== '' && measure(rest, COND_LINE2.size) > COND_LINE2.width);
  return { line1: t1 + (rest ? ',' : ''), line2: rest, overflow };
}

function getConclusionData() {
  const checked = getCheckedChips('conclusionConditionsChips');
  return {
    conclusionConditions: checked.filter(v => v !== CONCLUSION_OTHER),
    conclusionOther: checked.includes(CONCLUSION_OTHER) ? val('conclusionOther') : '',
    conclusionExtras: getCheckedChips('conclusionExtrasChips')
  };
}
const getAllConditionTexts = () => { const d = getConclusionData(); return d.conclusionConditions.concat(d.conclusionOther ? [d.conclusionOther] : []); };

function setConclusionData(ex) {
  const types = String(ex.conclusionType || '').split('+').filter(Boolean);
  const conds = Array.isArray(ex.conclusionConditions) ? ex.conclusionConditions.slice() : [];
  let other = ex.conclusionOther || '';
  if (types.length === 1 && types[0] === '2' && !conds.length && !other && ex.conclusionText) { other = ex.conclusionText; $('conclusionText').value = ''; }
  if (other) conds.push(CONCLUSION_OTHER);
  setCheckedChips('conclusionTypeChips', types);
  setCheckedChips('conclusionConditionsChips', conds);
  $('conclusionOther').value = other;
  setCheckedChips('conclusionExtrasChips', ex.conclusionExtras);
  updateConclusionUI();
}

function syncConclusionJob(force) {
  const occ = val('eOccupation');
  if (!occ) return;
  const jobEl = $('conclusionText');
  if (force || !jobEl.value.trim() || jobEl.value === lastAutoJob) {
    jobEl.value = occ; lastAutoJob = occ;
  }
  const boxes = Array.from(document.querySelectorAll('#conclusionTypeChips input'));
  if (boxes.length && !boxes.some(b => b.checked)) {
    const one = boxes.find(b => b.value === '1');
    if (one) { one.checked = true; updateConclusionUI(); }
  }
}

function updateConclusionUI() {
  const types = getCheckedChips('conclusionTypeChips');
  $('conclusionType').value = types.join('+');
  $('conclusionJobBox').style.display = types.includes('1') ? 'grid' : 'none';
  $('conclusionConditionsBox').style.display = types.includes('2') ? 'block' : 'none';
  document.querySelectorAll('#secConcl .chip').forEach(l => l.classList.toggle('on', l.querySelector('input').checked));
  $('conclusionOtherBox').style.display = getCheckedChips('conclusionConditionsChips').includes(CONCLUSION_OTHER) ? 'grid' : 'none';
  const texts = getAllConditionTexts();
  $('conclusionFitWarning').style.display = (types.includes('2') && texts.length && layoutConditionsWith(texts, measureWidthPt).overflow) ? 'block' : 'none';

  const lines = [];
  if (types.includes('1')) lines.push('1- ' + (val('conclusionText') || '…') + ' işinde bedenen ve ruhen çalışmaya elverişlidir.');
  if (types.includes('2')) lines.push('2- ' + (texts.length ? texts.join(', ') : '…') + ' şartı ile çalışmaya elverişlidir.');
  const ex = getCheckedChips('conclusionExtrasChips');
  if (ex.length) lines.push('Ek hususlar: ' + ex.join(', '));
  const _coObj = companies.find(c => String(c.id) === val('company'));
  const _ctxHdr = val('eName') ? ('<b>✓ PDF Son Kontrol:</b> ' + escHtml(val('eName')) + (_coObj ? ' · ' + escHtml(_coObj.name) : '') + (val('examDate') ? ' · ' + escHtml(formatDateTr(val('examDate'))) : '') + (val('examType') ? ' (' + escHtml(val('examType')) + ')' : '') + '<br>') : '';
  $('conclPreview').innerHTML = _ctxHdr + lines.map(escHtml).join('<br>');
  $('conclPreview').style.display = lines.length ? 'block' : 'none';
}

/* ===== OLAY TABANLI DURUM GÜNCELLEME ===== */
let statusTimer = 0;
function queueStatus() { if (!statusTimer) statusTimer = setTimeout(() => { statusTimer = 0; updateStatus(); }, 180); }

document.addEventListener('input', e => {
  if (e.target.classList.contains('invalid')) {
    e.target.classList.remove('invalid');
    const nx = e.target.nextElementSibling;
    if (nx && nx.classList.contains('field-error')) nx.remove();
  }
  if (e.target.id === 'examHeight' || e.target.id === 'examWeight') updateBmi();
  if (['examBpSys','examBpDia','examPulse','examHeight','examWeight'].includes(e.target.id) && typeof renderPrevVitalStrip === 'function') renderPrevVitalStrip();
  if (e.target.id === 'eOccupation') syncConclusionJob();
  if (e.target.id === 'conclusionOther' || e.target.id === 'conclusionText') updateConclusionUI();
  queueStatus();
});
document.addEventListener('change', queueStatus);

function setSecState(dotId, sumId, text, state) {
  const dot = $(dotId), sum = $(sumId);
  if (dot) dot.parentElement.className = 'sb-step ' + (state || '');
  if (sum) { sum.textContent = text; sum.className = 'sec-sum ' + (state || ''); }
}

function updateStatus() {
  const nm = val('eName'), occ = val('eOccupation'), b = $('eBirth').value;
  const age = b ? Math.floor((Date.now() - new Date(b).getTime()) / 31557600000) : '';
  $('ctxBadge').innerHTML = nm
    ? '<b>' + escHtml(nm) + '</b>' + (age && age > 0 && age < 120 ? ' · ' + age + ' yaş' : '') + (occ ? ' · ' + escHtml(occ) : '')
    : 'Çalışan seçilmedi';

  const ok1 = !!(val('company') && /^\d{11}$/.test(val('tc')) && nm && val('examDate') && val('examType'));
  setSecState('dotEmp', 'sumEmp', nm ? (nm + (occ ? ' · ' + occ : '')) : 'Boş', ok1 ? 'ok' : (nm ? 'warn' : ''));

  const fams = ['familyMother','familyFather','familySibling','familyChildren'].filter(id => val(id)).length;
  const hasH = !!(val('chronicDiseases') || val('vaccineTetanus') || fams);
  setSecState('dotHist', 'sumHist', fams === 4 && val('chronicDiseases') ? '✓ Hazır' : (hasH ? 'Kısmen dolu' : 'Boş'), (fams === 4 && val('chronicDiseases')) ? 'ok' : (hasH ? 'warn' : ''));

  let yesC = 0;
  anamnezGroups.forEach(g => g.items.forEach((_, i) => { if (anamnezAnswers[g.id]['item_'+i].answer === 'Evet') yesC++; }));
  anamnezQuestions.forEach(q => { if (anamnezAnswers[q.id].answer === 'Evet') yesC++; });
  if (anamnezAnswers.smoking.status !== 'Hayır') yesC++;
  if (anamnezAnswers.alcohol.status !== 'Hayır') yesC++;
  setSecState('dotAnam', 'sumAnam', yesC ? (yesC + ' Evet işaretli') : '✓ Tümü Hayır', yesC ? 'warn' : 'ok');

  const vitN = ['examBpSys','examBpDia','examPulse','examHeight','examWeight'].filter(id => val(id)).length;
  const sysN = EXAM_SYSTEM_FIELDS.filter(([id]) => val(id)).length;
  const vTxt = (vitN ? 'TA '+(val('examBpSys')||'–')+'/'+(val('examBpDia')||'–')+' · ' : '') + sysN + '/' + EXAM_SYSTEM_FIELDS.length + ' sistem';
  setSecState('dotVital', 'sumVital', vTxt, (vitN === 5 && sysN === EXAM_SYSTEM_FIELDS.length) ? 'ok' : ((vitN || sysN) ? 'warn' : ''));

  const labN = EXAM_LAB_FIELDS.filter(([id]) => val(id)).length;
  setSecState('dotLab', 'sumLab', labN ? (labN + '/' + EXAM_LAB_FIELDS.length + ' dolu') : 'Boş', labN === EXAM_LAB_FIELDS.length ? 'ok' : (labN ? 'warn' : ''));

  const types = val('conclusionType').split('+').filter(Boolean);
  const okC = types.length > 0 && (!types.includes('1') || val('conclusionText')) && (!types.includes('2') || getAllConditionTexts().length > 0);
  setSecState('dotConcl', 'sumConcl', okC ? '✓ Hazır' : (types.length ? 'Eksik var' : 'Seçilmedi'), okC ? 'ok' : (types.length ? 'warn' : ''));
  updateClinicalAlerts();
}

/* ENTER İLE HIZLI GEÇİŞ */
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey) return;
  const t = e.target;
  if (!t || !/^(INPUT|SELECT)$/.test(t.tagName) || /^(checkbox|radio|file|button)$/.test(t.type)) return;
  if (t.id === 'tc') { e.preventDefault(); searchEmployee(); return; }
  if (t.id === 'e3Tc') { e.preventDefault(); e3Search(); return; }
  if (t.id === 'rTc') { e.preventDefault(); retSearch(); return; }
  if (t.id === 'flTc') { e.preventDefault(); flSearch(); return; }
  if (t.id === 'kTc') { e.preventDefault(); kazaSearch(); return; }
  if (t.id === 'sTc') { e.preventDefault(); sevkSearch(); return; }
  if (t.id === 'pTc') { e.preventDefault(); polkSearch(); return; }
  const scope = t.closest('.mode-view.active'); if (!scope) return;
  const list = Array.from(scope.querySelectorAll('input, select')).filter(el => el.offsetParent !== null && !el.disabled && !el.readOnly && !/^(hidden|checkbox|radio|file|button)$/.test(el.type));
  const i = list.indexOf(t);
  if (i > -1 && i < list.length - 1) { e.preventDefault(); list[i+1].focus(); }
});

/* ===== VERİ TOPLAMA & DOĞRULAMA ===== */
function getDoctorInfo() {
  return { doctorName: val('doctorName'), diplomaInfo: val('doctorDiploma'), diplomaRegistryInfo: val('doctorRegistry'), workplaceCertInfo: val('doctorCert') };
}

function collectEK2MedicalRecord() {
  const cid = val('company');
  const co = companies.find(c => c.id === cid) || { id: '', name: '' };
  const addIds = ['birthPlace','maritalStatus','childrenCount','bloodGroup','jobDescription','department',
    'previous1Sector','previous1Job','previous1Dates','previous2Sector','previous2Job','previous2Dates',
    'previous3Sector','previous3Job','previous3Dates','personalHistory','chronicDiseases',
    'vaccineTetanus','vaccineHepatitis','vaccineOther','familyMother','familyFather','familySibling','familyChildren'];
  const hist = {}; addIds.forEach(id => hist[id] = val(id));

  const exam = {
    examDate: val('examDate'), examType: val('examType'), bpSys: val('examBpSys'), bpDia: val('examBpDia'),
    pulse: val('examPulse'), height: val('examHeight'), weight: val('examWeight'), bmi: val('examBmi'),
    conclusionType: val('conclusionType'), conclusionText: val('conclusionText'), conclusionNote: val('conclusionNote')
  };
  EXAM_SYSTEM_FIELDS.concat(EXAM_LAB_FIELDS).forEach(([id]) => exam[id] = val(id));
  Object.assign(exam, getConclusionData());

  return {
    schemaVersion: 2,
    collectedAt: new Date().toISOString(),
    company: { id: co.id, name: co.name },
    employee: {
      tc: val('tc'), name: val('eName'), birthDate: $('eBirth').value, gender: $('eGender').value,
      phone: val('ePhone'), address: val('eAddress'), education: val('eEducation'),
      occupation: val('eOccupation'), startDate: $('eStart').value
    },
    personalAndWorkHistory: hist,
    anamnesis: JSON.parse(JSON.stringify(anamnezAnswers)),
    examination: exam,
    reportMetadata: { examDate: exam.examDate, examType: exam.examType, doctor: getDoctorInfo() }
  };
}

function validateBeforeSave() {
  document.querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));
  document.querySelectorAll('.field-error:not(#conclusionFitWarning)').forEach(el => el.remove());

  const probs = [];
  if (!val('company')) probs.push(['company', 'İşyeri seçiniz.']);
  if (!/^\d{11}$/.test(val('tc'))) probs.push(['tc', 'T.C. 11 hane olmalıdır.']);
  if (!val('eName')) probs.push(['eName', 'Ad soyad zorunludur.']);
  if (!val('examDate')) probs.push(['examDate', 'Muayene tarihi zorunludur.']);
  if (!val('examType')) probs.push(['examType', 'Muayene türü seçiniz.']);
  const types = getCheckedChips('conclusionTypeChips');
  if (!types.length) probs.push(['conclusionTypeChips', 'Kanaat seçiniz.']);
  if (types.includes('1') && !val('conclusionText')) probs.push(['conclusionText', 'İş adını yazınız.']);
  if (types.includes('2')) {
    const t = getAllConditionTexts();
    if (!t.length) probs.push(['conclusionConditionsChips', 'En az bir şart seçiniz.']);
    else if (layoutConditionsWith(t, measureWidthPt).overflow) probs.push(['conclusionConditionsChips', 'Şartlar PDF\'e sığmıyor.']);
  }
  if (!val('doctorName')) {
    message('saveMessage', 'Hekim adı soyadı eksik! Sol alttaki "Ayarlar" bölümünden giriniz.', 'error');
    openModal('settingsModal'); stTab('doc');
    return false;
  }

  if (probs.length) {
    let first = null;
    probs.forEach(([id, msg]) => {
      const el = $(id); if (!el) return;
      el.classList.add('invalid');
      const card = el.closest('.card'); if (card) card.classList.remove('collapsed');
      const d = document.createElement('div'); d.className = 'field-error'; d.textContent = msg;
      el.insertAdjacentElement('afterend', d);
      if (!first) first = el;
    });
    if (first) {
      first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      try { first.focus(); } catch (e) {}
    }
    const msgEl = $('saveMessage');
    if (msgEl) {
      msgEl.className = 'message error';
      msgEl.innerHTML = '';
      const hdr = document.createElement('b');
      hdr.textContent = probs.length + ' alan eksik/hatalı';
      msgEl.appendChild(hdr);
      msgEl.appendChild(document.createTextNode(' (gitmek için tıklayın): '));
      probs.forEach(([id, m]) => {
        const a = document.createElement('a');
        a.href = '#';
        a.style.cssText = 'color:#991b1b;text-decoration:underline;margin-right:8px';
        a.textContent = m;
        a.addEventListener('click', ev => {
          ev.preventDefault();
          const tgt = $(id);
          if (!tgt) return;
          const card = tgt.closest('.card');
          if (card) card.classList.remove('collapsed');
          tgt.scrollIntoView({ behavior: 'smooth', block: 'center' });
          try { tgt.focus(); } catch (e) {}
        });
        msgEl.appendChild(a);
      });
    }
    return false;
  }
  return true;
}

function clearAllForNewPerson() {
  $('tc').value = ''; loadedEmployeeTc = ''; quickFillData = null; quickFillLastTc = '';
  $('btnQuickFill').classList.remove('show');
  clearEmployee();
  ['birthPlace','maritalStatus','childrenCount','bloodGroup','jobDescription','department',
   'previous1Sector','previous1Job','previous1Dates','previous2Sector','previous2Job','previous2Dates',
   'previous3Sector','previous3Job','previous3Dates','personalHistory','chronicDiseases',
   'vaccineTetanus','vaccineHepatitis','vaccineOther','familyMother','familyFather','familySibling','familyChildren',
   'examBpSys','examBpDia','examPulse','examHeight','examWeight','examBmi','conclusionText','conclusionOther','conclusionNote'
  ].forEach(id => { if ($(id)) $(id).value = ''; });
  $('prevRow2').style.display = 'none'; $('prevRow3').style.display = 'none'; updatePrevBtn();
  EXAM_SYSTEM_FIELDS.concat(EXAM_LAB_FIELDS).forEach(([id]) => $(id).value = '');
  setCheckedChips('conclusionTypeChips', []); setCheckedChips('conclusionConditionsChips', []); setCheckedChips('conclusionExtrasChips', []);
  Object.keys(anamnezAnswers).forEach(k => delete anamnezAnswers[k]);
  initAnamnezState(); renderAnamnez();
  if ($('anamDeclOk')) $('anamDeclOk').checked = false;
  $('examDate').value = todayIsoLocal(); $('examType').value = '';
  lastSavedEK2ReportId = ''; lastAutoJob = ''; formIsDirty = false;
  $('pdfResult').innerHTML = ''; $('pdfPreview').innerHTML = '';
  message('searchMessage', '', ''); message('saveMessage', '', '');
  updateBmi(); updateConclusionUI(); updateEmployeeButton(); updateStatus();
  if (PAT_TABS && PAT_TABS.list.length <= 1) clearEk2AutoDraft(); else scheduleEk2AutoDraft();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ===== EK-2 PDF MOTORU ===== */
const EK2_PDF_MAP = {"pageHeight":841.92,"text":[{"id":"company.name","page":0,"x":138,"top":85,"bottom":100,"w":292,"size":9,"lines":1,"label":"İşyeri unvanı"},{"id":"company.sgk","page":0,"x":138,"top":100,"bottom":114,"w":292,"size":9,"lines":1,"label":"SGK sicil no"},{"id":"company.address","page":0,"x":138,"top":114,"bottom":129,"w":292,"size":9,"lines":1,"label":"İşyeri adresi"},{"id":"company.phone","page":0,"x":138,"top":129,"bottom":144,"w":292,"size":9,"lines":1,"label":"İşyeri telefonu"},{"id":"company.email","page":0,"x":138,"top":144,"bottom":159,"w":292,"size":9,"lines":1,"label":"İşyeri e-postası"},{"id":"employee.name","page":0,"x":202,"top":256,"bottom":270,"w":230,"size":9,"lines":1,"label":"Ad soyad"},{"id":"employee.tc","page":0,"x":202,"top":270,"bottom":285,"w":230,"size":9,"lines":1,"label":"T.C. kimlik no"},{"id":"employee.birth","page":0,"x":202,"top":285,"bottom":300,"w":350,"size":9,"lines":1,"label":"Doğum yeri ve tarihi"},{"id":"employee.gender","page":0,"x":202,"top":300,"bottom":315,"w":350,"size":9,"lines":1,"label":"Cinsiyet"},{"id":"employee.education","page":0,"x":202,"top":315,"bottom":329,"w":350,"size":9,"lines":1,"label":"Eğitim durumu"},{"id":"employee.marital","page":0,"x":202,"top":329,"bottom":344,"w":36,"size":8,"lines":1,"label":"Medeni durum"},{"id":"employee.children","page":0,"x":308,"top":329,"bottom":344,"w":100,"size":9,"lines":1,"label":"Çocuk sayısı"},{"id":"employee.address","page":0,"x":202,"top":344,"bottom":359,"w":349,"size":9,"lines":1,"label":"Ev adresi"},{"id":"employee.phone","page":0,"x":202,"top":359,"bottom":373,"w":349,"size":9,"lines":1,"label":"Telefon"},{"id":"employee.occupation","page":0,"x":202,"top":373,"bottom":388,"w":349,"size":9,"lines":1,"label":"Meslek"},{"id":"employee.jobDescription","page":0,"x":202,"top":388,"bottom":403,"w":349,"size":9,"lines":1,"label":"Yaptığı iş"},{"id":"employee.department","page":0,"x":202,"top":403,"bottom":417,"w":349,"size":9,"lines":1,"label":"Çalıştığı bölüm"},{"id":"prev1Sector","page":0,"x":158,"top":440,"bottom":453,"w":74,"size":8,"lines":1,"label":"Önceki işyeri 1"},{"id":"prev1Job","page":0,"x":238,"top":440,"bottom":453,"w":170,"size":8,"lines":1,"label":"Önceki işyeri 1"},{"id":"prev1Dates","page":0,"x":416,"top":440,"bottom":453,"w":135,"size":8,"lines":1,"label":"Önceki işyeri 1"},{"id":"prev2Sector","page":0,"x":158,"top":453,"bottom":465,"w":74,"size":8,"lines":1,"label":"Önceki işyeri 2"},{"id":"prev2Job","page":0,"x":238,"top":453,"bottom":465,"w":170,"size":8,"lines":1,"label":"Önceki işyeri 2"},{"id":"prev2Dates","page":0,"x":416,"top":453,"bottom":465,"w":135,"size":8,"lines":1,"label":"Önceki işyeri 2"},{"id":"prev3Sector","page":0,"x":158,"top":465,"bottom":478,"w":74,"size":8,"lines":1,"label":"Önceki işyeri 3"},{"id":"prev3Job","page":0,"x":238,"top":465,"bottom":478,"w":170,"size":8,"lines":1,"label":"Önceki işyeri 3"},{"id":"prev3Dates","page":0,"x":416,"top":465,"bottom":478,"w":135,"size":8,"lines":1,"label":"Önceki işyeri 3"},{"id":"personalHistory","page":0,"x":158,"top":478,"bottom":493,"w":393,"size":9,"lines":1,"label":"Özgeçmiş"},{"id":"bloodGroup","page":0,"x":158,"top":493,"bottom":507,"w":393,"size":9,"lines":1,"label":"Kan grubu"},{"id":"chronicDiseases","page":0,"x":158,"top":507,"bottom":522,"w":393,"size":9,"lines":1,"label":"Kronik hastalık"},{"id":"vaccineTetanus","page":0,"x":138,"top":537,"bottom":550,"w":413,"size":9,"lines":1,"label":"Tetanoz"},{"id":"vaccineHepatitis","page":0,"x":138,"top":550,"bottom":562,"w":413,"size":9,"lines":1,"label":"Hepatit"},{"id":"vaccineOther","page":0,"x":138,"top":562,"bottom":575,"w":413,"size":9,"lines":1,"label":"Diğer aşılar"},{"id":"familyMother","page":0,"x":41,"top":605,"bottom":619,"w":116,"size":8,"lines":1,"label":"Anne"},{"id":"familyFather","page":0,"x":162,"top":605,"bottom":619,"w":124,"size":8,"lines":1,"label":"Baba"},{"id":"familySibling","page":0,"x":293,"top":605,"bottom":619,"w":114,"size":8,"lines":1,"label":"Kardeş"},{"id":"familyChildren","page":0,"x":413,"top":605,"bottom":619,"w":138,"size":8,"lines":1,"label":"Çocuk"},{"id":"expl.hospital","page":1,"x":415,"top":119,"bottom":142,"w":136,"size":8,"lines":2,"label":"Hastane"},{"id":"expl.surgery","page":1,"x":415,"top":142,"bottom":165,"w":136,"size":8,"lines":2,"label":"Ameliyat"},{"id":"expl.accident","page":1,"x":415,"top":165,"bottom":187,"w":136,"size":8,"lines":2,"label":"İş kazası"},{"id":"expl.occupational","page":1,"x":415,"top":187,"bottom":210,"w":136,"size":8,"lines":2,"label":"Meslek hastalığı"},{"id":"expl.disability","page":1,"x":415,"top":210,"bottom":233,"w":136,"size":8,"lines":2,"label":"Maluliyet"},{"id":"expl.treatment","page":1,"x":415,"top":233,"bottom":256,"w":136,"size":8,"lines":2,"label":"Tedavi"},{"id":"smoking.yearsAgo","page":1,"x":226,"baseline":274.2,"w":23,"size":8.5,"lines":1},{"id":"smoking.yearsB","page":1,"x":311,"baseline":274.2,"w":31,"size":8.5,"lines":1},{"id":"smoking.amountB","page":1,"x":418,"baseline":274.2,"w":26,"size":8.5,"lines":1},{"id":"smoking.yearsE","page":1,"x":226,"baseline":286.2,"w":23,"size":8.5,"lines":1},{"id":"smoking.amountE","page":1,"x":311,"baseline":286.2,"w":33,"size":8.5,"lines":1},{"id":"alcohol.yearsAgo","page":1,"x":226,"baseline":308.2,"w":31,"size":8.5,"lines":1},{"id":"alcohol.yearsB","page":1,"x":311,"baseline":308.2,"w":31,"size":8.5,"lines":1},{"id":"alcohol.frequencyB","page":1,"x":418,"baseline":308.2,"w":36,"size":8.5,"lines":1},{"id":"alcohol.yearsE","page":1,"x":226,"baseline":320.2,"w":23,"size":8.5,"lines":1},{"id":"alcohol.frequencyE","page":1,"x":311,"baseline":320.2,"w":33,"size":8.5,"lines":1},{"id":"examEye","page":1,"x":205,"top":350,"bottom":361,"w":346,"size":9,"lines":1,"label":"Göz"},{"id":"examEnt","page":1,"x":205,"top":361,"bottom":373,"w":346,"size":9,"lines":1,"label":"KBB"},{"id":"examSkin","page":1,"x":205,"top":373,"bottom":384,"w":346,"size":9,"lines":1,"label":"Deri"},{"id":"examCardio","page":1,"x":205,"top":384,"bottom":395,"w":346,"size":9,"lines":1,"label":"KVS"},{"id":"examResp","page":1,"x":205,"top":395,"bottom":407,"w":346,"size":9,"lines":1,"label":"Solunum"},{"id":"examDigestive","page":1,"x":205,"top":407,"bottom":418,"w":346,"size":9,"lines":1,"label":"Sindirim"},{"id":"examUrogenital","page":1,"x":205,"top":418,"bottom":430,"w":346,"size":9,"lines":1,"label":"Ürogenital"},{"id":"examMsk","page":1,"x":205,"top":430,"bottom":441,"w":346,"size":9,"lines":1,"label":"Kas-iskelet"},{"id":"examNeuro","page":1,"x":205,"top":441,"bottom":453,"w":346,"size":9,"lines":1,"label":"Nöroloji"},{"id":"examPsych","page":1,"x":205,"top":453,"bottom":464,"w":346,"size":9,"lines":1,"label":"Psikiyatri"},{"id":"examOther","page":1,"x":205,"top":464,"bottom":475,"w":346,"size":9,"lines":1,"label":"Diğer"},{"id":"bpSys","page":1,"x":80,"baseline":484.5,"w":48,"size":9,"lines":1},{"id":"bpDia","page":1,"x":140,"baseline":484.5,"w":58,"size":9,"lines":1},{"id":"pulse","page":1,"x":80,"baseline":495.5,"w":48,"size":9,"lines":1},{"id":"height","page":1,"x":76,"baseline":507,"w":68,"size":9,"lines":1},{"id":"weight","page":1,"x":172,"baseline":507,"w":78,"size":9,"lines":1},{"id":"bmi","page":1,"x":337,"baseline":507,"w":60,"size":9,"lines":1},{"id":"labBlood","page":1,"x":205,"top":536,"bottom":548,"w":346,"size":9,"lines":1,"label":"Kan"},{"id":"labUrine","page":1,"x":205,"top":548,"bottom":560,"w":346,"size":9,"lines":1,"label":"İdrar"},{"id":"labRadiology","page":1,"x":205,"top":560,"bottom":572,"w":346,"size":9,"lines":1,"label":"Radyoloji"},{"id":"labAudiometry","page":1,"x":205,"top":584,"bottom":596,"w":346,"size":9,"lines":1,"label":"Odyometre"},{"id":"labSft","page":1,"x":205,"top":596,"bottom":607,"w":346,"size":9,"lines":1,"label":"SFT"},{"id":"labPsychTests","page":1,"x":205,"top":607,"bottom":619,"w":346,"size":9,"lines":1,"label":"Psikolojik"},{"id":"labOther","page":1,"x":205,"top":619,"bottom":631,"w":346,"size":9,"lines":1,"label":"Diğer lab"},{"id":"conclusion1","page":1,"x":54,"baseline":658.7,"w":296,"size":8.5,"lines":1,"label":"Kanaat 1"},{"id":"conclusion2","page":1,"x":54,"baseline":677.2,"w":258,"size":8.5,"lines":1,"label":"Kanaat 2"},{"id":"conclusion2b","page":1,"x":54,"baseline":687.6,"w":495,"size":6.5,"lines":1,"label":"Kanaat 2 devam"},{"id":"conclusionNote","page":1,"x":158,"baseline":643.5,"w":393,"size":7,"lines":1,"label":"Ek hususlar"},{"id":"dateDay","page":1,"x":437,"baseline":725.2,"w":18,"size":8.5,"lines":1},{"id":"dateMonth","page":1,"x":462,"baseline":725.2,"w":17,"size":8.5,"lines":1},{"id":"dateYear","page":1,"x":499,"baseline":725.2,"w":16,"size":8.5,"lines":1},{"id":"doctorName","page":1,"x":102,"baseline":749,"w":230,"size":8.5,"lines":1},{"id":"doctorDiploma","page":1,"x":130,"baseline":758.5,"w":230,"size":8.5,"lines":1},{"id":"doctorRegistry","page":1,"x":155,"baseline":769,"w":230,"size":8.5,"lines":1},{"id":"doctorCert","page":1,"x":183,"baseline":779.5,"w":230,"size":8.5,"lines":1}],"marks":{"yesNoCols":{"no":409.5,"yes":504.0},"complaintsRows":[649,661,674,687,700,712,725,738],"diseasesRowsP1":[753,765,778,791,804],"diseasesRowsP2":[43,56,68,81,94,107,119],"qNoBoxX":312.5,"qRows":{"hospital":[119,142],"surgery":[142,165],"accident":[165,187],"occupational":[187,210],"disability":[210,233],"treatment":[233,256]},"substanceBoxX":211.0,"smokingRows":{"no":[256,267],"quit":[267,278],"yes":[278,290]},"alcoholRows":{"no":[290,301],"quit":[301,312],"yes":[312,324]}}};

const b64ToBytes = b64 => { const bin = atob(b64), out = new Uint8Array(bin.length); for (let i=0;i<bin.length;i++) out[i]=bin.charCodeAt(i); return out; };
const bytesToB64 = bytes => { let bin = ''; for (let i=0;i<bytes.length;i+=0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i+0x8000)); return btoa(bin); };
const pdfSignature = rec => JSON.stringify(Object.assign({}, rec, { collectedAt: '' }));

/* ===== FAZ 1: INDEXEDDB PDF ŞABLON & FONT ÖNBELLEĞİ ===== */
const IDB_NAME = 'EK2_PANEL_CACHE_V6';
function idbOpen() {
  return new Promise((res, rej) => {
    if (!window.indexedDB) return res(null);
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('assets')) req.result.createObjectStore('assets'); };
    req.onsuccess = () => res(req.result);
    req.onerror = () => res(null);
  });
}
async function idbGet(key) {
  try {
    const db = await idbOpen(); if (!db) return null;
    return await new Promise(res => {
      const tx = db.transaction('assets', 'readonly');
      const r = tx.objectStore('assets').get(key);
      r.onsuccess = () => res(r.result || null);
      r.onerror = () => res(null);
    });
  } catch (e) { return null; }
}
async function idbSet(key, valStr) {
  try {
    const db = await idbOpen(); if (!db) return;
    await new Promise(res => {
      const tx = db.transaction('assets', 'readwrite');
      tx.objectStore('assets').put(valStr, key);
      tx.oncomplete = () => res();
      tx.onerror = () => res();
    });
  } catch (e) {}
}
async function clearPdfAssetCache() {
  pdfAssets = null; ek3TemplateB64 = ''; ek3FontB64 = ''; iseTemplateB64 = ''; flTemplateB64 = '';
  try {
    const db = await idbOpen();
    if (db) {
      await new Promise(res => {
        const tx = db.transaction('assets', 'readwrite');
        tx.objectStore('assets').clear();
        tx.oncomplete = () => res(); tx.onerror = () => res();
      });
    }
  } catch (e) {}
  callGas('clearArchiveCache').catch(() => {});
  message('doctorMessage', 'PDF şablon/font ve arşiv önbelleği temizlendi.', 'success');
}

async function getCachedAsset(cacheKey, gasFnName) {
  const cached = await idbGet(cacheKey);
  if (cached) return cached;
  const r = await callGas(gasFnName);
  if (r && r.base64) { idbSet(cacheKey, r.base64); return r.base64; }
  throw new Error(gasFnName + ' verisi alınamadı.');
}

async function loadPdfAssets() {
  if (pdfAssets) return pdfAssets;
  const [templateB64, fontB64] = await Promise.all([
    getCachedAsset('tpl_ek2', 'getPdfTemplateData'),
    getCachedAsset('font_tr', 'getPdfFontData')
  ]);
  pdfAssets = { templateB64, fontB64 };
  return pdfAssets;
}

const sanitizeCache = {};
function sanitizeForFont(font, text) {
  const s = String(text == null ? '' : text).replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  let out = '';
  for (const ch of s) {
    if (sanitizeCache[ch] === undefined) { try { font.widthOfTextAtSize(ch, 10); sanitizeCache[ch] = true; } catch (e) { sanitizeCache[ch] = false; } }
    out += sanitizeCache[ch] ? ch : '?';
  }
  return out;
}

function wrapText(font, text, w, size) {
  const lines = []; let cur = '';
  text.split(' ').forEach(wd => {
    const t = cur ? cur + ' ' + wd : wd;
    if (!cur || font.widthOfTextAtSize(t, size) <= w) cur = t;
    else { lines.push(cur); cur = wd; }
  });
  lines.push(cur); return lines;
}

function ellipsize(font, line, w, size) {
  let l = line;
  while (l && font.widthOfTextAtSize(l + '…', size) > w) l = l.slice(0, -1);
  return l + '…';
}

function fitText(font, text, w, size, maxLines) {
  let s = size;
  while (s >= 5.5) {
    const ls = wrapText(font, text, w, s);
    if (ls.length <= maxLines && ls.every(l => font.widthOfTextAtSize(l, s) <= w)) return { size: s, lines: ls, truncated: false };
    s -= 0.25;
  }
  const all = wrapText(font, text, w, 5.5), ls = all.slice(0, maxLines);
  let trunc = all.length > maxLines;
  for (let i=0;i<ls.length;i++) if (font.widthOfTextAtSize(ls[i], 5.5) > w || (trunc && i === ls.length-1)) { ls[i] = ellipsize(font, ls[i], w, 5.5); trunc = true; }
  return { size: 5.5, lines: ls, truncated: trunc };
}

function drawField(page, font, H, f, rawText, warnings) {
  const text = sanitizeForFont(font, rawText); if (!text) return;
  const r = fitText(font, text, f.w, f.size, f.lines || 1);
  if (r.truncated) warnings.push(f.label || f.id);
  const s = r.size;
  let bases = f.baseline !== undefined ? [f.baseline] : (() => {
    const mid = (f.top + f.bottom) / 2;
    if (r.lines.length === 1) return [mid + s * 0.34];
    const gap = s * 1.05, start = mid - (r.lines.length - 1) * gap / 2 + s * 0.34;
    return r.lines.map((_, i) => start + i * gap);
  })();
  (f.bold ? [0, 0.35] : [0]).forEach(dx => r.lines.forEach((line, i) => page.drawText(line, { x: f.x + dx, y: H - bases[i], size: s, font, color: PDFLib.rgb(0,0,0) })));
}

function drawX(page, font, H, cx, top, bottom) {
  const s = 9, w = font.widthOfTextAtSize('X', s);
  page.drawText('X', { x: cx - w/2, y: H - ((top+bottom)/2 + s*0.34), size: s, font, color: PDFLib.rgb(0,0,0) });
}

function buildPdfValues(record, company, measure) {
  const e = record.employee || {}, h = record.personalAndWorkHistory || {}, x = record.examination || {}, a = record.anamnesis || {}, doc = (record.reportMetadata && record.reportMetadata.doctor) || {}, co = company || {}, v = {};
  v['company.name'] = co.name || (record.company && record.company.name) || '';
  v['company.sgk'] = co.sgk; v['company.address'] = co.address; v['company.phone'] = co.phone; v['company.email'] = co.email;
  v['employee.name'] = e.name; v['employee.tc'] = e.tc; v['employee.birth'] = [h.birthPlace, formatDateTr(e.birthDate)].filter(Boolean).join(', ');
  v['employee.gender'] = e.gender; v['employee.education'] = e.education; v['employee.marital'] = h.maritalStatus; v['employee.children'] = h.childrenCount;
  v['employee.address'] = e.address; v['employee.phone'] = e.phone; v['employee.occupation'] = e.occupation; v['employee.jobDescription'] = h.jobDescription; v['employee.department'] = h.department;
  [1,2,3].forEach(n => { v['prev'+n+'Sector'] = h['previous'+n+'Sector']; v['prev'+n+'Job'] = h['previous'+n+'Job']; v['prev'+n+'Dates'] = h['previous'+n+'Dates']; });
  ['personalHistory','bloodGroup','chronicDiseases','vaccineTetanus','vaccineHepatitis','vaccineOther','familyMother','familyFather','familySibling','familyChildren'].forEach(k => v[k] = h[k]);
  ['hospital','surgery','accident','occupational','disability','treatment'].forEach(k => { const q = a[k] || {}; if (q.answer === 'Evet') v['expl.'+k] = String(q.explanation || '').trim() || 'Evet'; });
  const sm = a.smoking || {}, al = a.alcohol || {};
  if (sm.status === 'Bırakmış') { v['smoking.yearsAgo'] = sm.yearsAgo; v['smoking.yearsB'] = sm.years; v['smoking.amountB'] = sm.amount; }
  else if (sm.status === 'Evet') { v['smoking.yearsE'] = sm.years; v['smoking.amountE'] = sm.amount; }
  if (al.status === 'Bırakmış') { v['alcohol.yearsAgo'] = al.yearsAgo; v['alcohol.yearsB'] = al.years; v['alcohol.frequencyB'] = al.frequency; }
  else if (al.status === 'Evet') { v['alcohol.yearsE'] = al.years; v['alcohol.frequencyE'] = al.frequency; }
  Object.keys(x).forEach(k => { if (typeof x[k] === 'string') v[k] = x[k]; });
  const types = String(x.conclusionType || '').split('+');
  if (types.includes('1')) v.conclusion1 = x.conclusionText;
  if (types.includes('2')) {
    let items = (x.conclusionConditions || []).concat(x.conclusionOther ? [x.conclusionOther] : []);
    if (!items.length && types.length === 1 && x.conclusionText) items = [x.conclusionText];
    const lay = layoutConditionsWith(items, measure);
    v.conclusion2 = lay.line1; v.conclusion2b = lay.line2;
  }
  v.conclusionNote = [(x.conclusionExtras || []).join(', '), x.conclusionNote].filter(Boolean).join('; ');
  const dm = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(x.examDate || ''));
  if (dm) { v.dateDay = dm[3]; v.dateMonth = dm[2]; v.dateYear = dm[1].slice(2); }
  v.doctorName = doc.doctorName; v.doctorDiploma = doc.diplomaInfo; v.doctorRegistry = doc.diplomaRegistryInfo; v.doctorCert = doc.workplaceCertInfo;
  return v;
}

function drawAnamnesisMarks(pages, font, H, record) {
  const mk = EK2_PDF_MAP.marks, a = record.anamnesis || {}, cols = mk.yesNoCols;
  const drawYes = (page, expl, top, bot) => {
    const e = sanitizeForFont(font, expl || ''), text = e ? 'X ('+e+')' : 'X', avail = 92;
    let s = 9; while (s > 5.5 && font.widthOfTextAtSize(text, s) > avail) s -= 0.25;
    const w = font.widthOfTextAtSize(text, s), x = w <= avail ? (455+553)/2 - w/2 : 458;
    page.drawText(text, { x, y: H - ((top+bot)/2 + s*0.34), size: s, font, color: PDFLib.rgb(0,0,0) });
  };
  const yn = (p, it, t, b) => it.answer === 'Evet' ? drawYes(p, it.explanation, t, b) : drawX(p, font, H, cols.no, t, b);
  const ans = (g, k) => (a[g] || {})[k] || {};
  for (let i=0;i<mk.complaintsRows.length-1;i++) yn(pages[0], ans('complaints','item_'+i), mk.complaintsRows[i], mk.complaintsRows[i+1]);
  for (let i=0;i<mk.diseasesRowsP1.length-1;i++) yn(pages[0], ans('diseases','item_'+i), mk.diseasesRowsP1[i], mk.diseasesRowsP1[i+1]);
  for (let i=0;i<mk.diseasesRowsP2.length-1;i++) yn(pages[1], ans('diseases','item_'+(i+4)), mk.diseasesRowsP2[i], mk.diseasesRowsP2[i+1]);
  Object.keys(mk.qRows).forEach(k => { if (((a[k]||{}).answer) !== 'Evet') drawX(pages[1], font, H, mk.qNoBoxX, mk.qRows[k][0], mk.qRows[k][1]); });
  [['smoking', mk.smokingRows], ['alcohol', mk.alcoholRows]].forEach(([k, rows]) => {
    const map = { 'Hayır':'no', 'Bırakmış':'quit', 'Evet':'yes' }[(a[k]||{}).status];
    if (map) drawX(pages[1], font, H, mk.substanceBoxX, rows[map][0], rows[map][1]);
  });
}

const EK2_STAMP_BOX = { x: 424, top: 758, w: 104, h: 42 };
const EK2_SIGN_BOX  = { x: 452, top: 760, w: 62,  h: 46 };

async function drawStampAndSignature(pdfDoc, page, H, boxes) {
  const cb = $((boxes && boxes.checkId) || 'stampInclude');
  if (!cb || !cb.checked) return;
  for (const [kind, b] of [['kase', (boxes && boxes.stamp) || EK2_STAMP_BOX], ['imza', (boxes && boxes.sign) || EK2_SIGN_BOX]]) {
    const b64 = stampAssets[kind]; if (!b64) continue;
    const img = await pdfDoc.embedPng(b64ToBytes(b64));
    const k = Math.min(b.w / img.width, b.h / img.height), w = img.width * k, h = img.height * k;
    const opts = { x: b.x + (b.w - w)/2, y: H - b.top - h - (b.h - h)/2, width: w, height: h, opacity: 0.93 };
    if (PDFLib.BlendMode) opts.blendMode = PDFLib.BlendMode.Multiply;
    page.drawImage(img, opts);
  }
}

async function buildPdfBytes(record, company) {
  const assets = await loadPdfAssets();
  const pdfDoc = await PDFLib.PDFDocument.load(b64ToBytes(assets.templateB64));
  pdfDoc.registerFontkit(fontkit);
  const font = await pdfDoc.embedFont(b64ToBytes(assets.fontB64), { subset: true });
  const pages = pdfDoc.getPages(), H = pages[0].getHeight(), warnings = [];
  const values = buildPdfValues(record, company, (t, s) => font.widthOfTextAtSize(t, s));
  EK2_PDF_MAP.text.forEach(f => drawField(pages[f.page], font, H, f, values[f.id], warnings));
  drawAnamnesisMarks(pages, font, H, record);
  await drawStampAndSignature(pdfDoc, pages[1], H);
  return { bytes: await pdfDoc.save(), warnings: [...new Set(warnings)] };
}

const companyDetailsCache = {};
async function getCompanyDetailsCached(companyId) {
  const k = String(companyId || '');
  if (!k) throw new Error('Şirket seçilmedi.');
  if (companyDetailsCache[k]) return companyDetailsCache[k];
  const co = await callGas('getCompanyDetails', k);
  companyDetailsCache[k] = co;
  return co;
}

const lastPreviewBlobUrls = {};
function openPreviewTab() {
  try {
    const w = window.open('', '_blank');
    if (w && w.document) {
      w.document.title = 'PDF Önizleme Hazırlanıyor...';
      w.document.body.innerHTML = '<div style="font-family:Inter,Segoe UI,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;color:#0f3d63;font-size:16px;font-weight:600">📄 PDF önizleme hazırlanıyor...</div>';
    }
    return w;
  } catch (e) {
    return null;
  }
}

function showPdfInTab(bytes, hostId, preWin) {
  const key = hostId || 'pdfPreview';
  if (lastPreviewBlobUrls[key]) {
    try { URL.revokeObjectURL(lastPreviewBlobUrls[key]); } catch (e) {}
  }
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  lastPreviewBlobUrls[key] = url;

  let opened = false;
  if (preWin && !preWin.closed) {
    try { preWin.location.replace(url); opened = true; } catch (e) {}
  } else if (preWin === undefined) {
    // Kaydet sonrası otomatik çağrıda sekme açma, sadece hızlı açma linki ver
  } else {
    try {
      const w = window.open(url, '_blank');
      if (w) opened = true;
    } catch (e) {}
  }

  const box = $(key);
  if (box) {
    box.innerHTML =
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 12px;background:#f8fafc;border:1px solid var(--border);border-radius:8px">' +
      '<a class="pdf-link" style="margin:0" href="' + url + '" target="_blank">👁 PDF\'i Yeni Sekmede Aç</a>' +
      '<a class="secondary" style="padding:7px 12px;border-radius:6px;text-decoration:none;font-size:13px;font-weight:600" href="' + url + '" download="onizleme.pdf">⬇ İndir</a>' +
      '<span class="note">' + (opened ? 'Yeni sekmede açıldı.' : 'Tarayıcı yeni sekmeyi engellediyse yukarıdaki butona tıklayın.') + '</span>' +
      '</div>';
  }
  return opened;
}

async function renderPdfPreview(bytes, hostId, preWin) {
  // v13: Yavaş pdf.js canvas çizimi yerine anında tarayıcı PDF motoru + yeni sekme
  showPdfInTab(bytes, hostId, preWin);
}

async function saveCurrentEK2MedicalRecord() {
  if (!validateBeforeSave()) return;
  const record = collectEK2MedicalRecord();
  message('saveMessage', 'Kaydediliyor...', 'info');
  try {
    const r = await callGas('saveEK2MedicalRecord', record);
    lastSavedEK2ReportId = r.reportId; lastSavedSignature = pdfSignature(record); formIsDirty = false;
    autoLogPoliklinikFromEk2(record, r.reportId); invalidateDashboardCache(); clearEk2AutoDraft();
    message('saveMessage', r.message, 'success');
  } catch (err) { message('saveMessage', 'Hata: ' + err.message, 'error'); }
}

async function previewPdfOnly() {
  if (!validateBeforeSave()) return;
  $('pdfResult').innerHTML = ''; $('pdfPreview').innerHTML = '';
  const win = openPreviewTab();
  message('saveMessage', 'PDF önizleme hazırlanıyor...', 'info');
  try {
    const rec = collectEK2MedicalRecord(), co = await getCompanyDetailsCached(rec.company.id);
    const res = await buildPdfBytes(rec, co);
    await renderPdfPreview(res.bytes, 'pdfPreview', win);
    message('saveMessage', 'Önizleme yeni sekmede açıldı (kayıt yapılmadı).' + pdfWarnSuffix(res.warnings), (res.warnings && res.warnings.length) ? 'info' : 'success');
  } catch (err) {
    if (win && !win.closed) win.close();
    message('saveMessage', 'Hata: ' + err.message, 'error');
  }
}

async function saveAndGeneratePdf() {
  if (!validateBeforeSave()) return;
  $('pdfResult').innerHTML = ''; $('pdfPreview').innerHTML = '';
  let reportId = '';
  try {
    const rec = collectEK2MedicalRecord(), sig = pdfSignature(rec);
    if (lastSavedEK2ReportId && sig === lastSavedSignature) reportId = lastSavedEK2ReportId;
    else {
      message('saveMessage', '1/3 Muayene kaydediliyor...', 'info');
      const s = await callGas('saveEK2MedicalRecord', rec);
      reportId = s.reportId; lastSavedEK2ReportId = reportId; lastSavedSignature = sig; formIsDirty = false;
      autoLogPoliklinikFromEk2(rec, reportId);
    }
    message('saveMessage', '2/3 PDF hazırlanıyor...', 'info');
    const co = await getCompanyDetailsCached(rec.company.id);
    const res = await buildPdfBytes(rec, co);
    message('saveMessage', '3/3 Yerel arşive kaydediliyor...', 'info');
    const arc = await callGas('archiveEK2Report', reportId, bytesToB64(res.bytes));
    callGas('clearArchiveCache').catch(() => {});
    $('pdfResult').innerHTML = '<div class="pdf-result"><b>✓ Kayıt tamamlandı, PDF arşive eklendi</b><br>' +
      '<a class="pdf-link" href="'+escHtml(arc.url)+'" target="_blank">PDF\'i Aç</a>' +
      '<div class="note">Dosya: '+escHtml(arc.folder)+' / '+escHtml(arc.fileName)+'</div></div>';
    invalidateDashboardCache(); clearEk2AutoDraft();
    message('saveMessage', 'Muayene kaydedildi ve PDF arşive eklendi.' + pdfWarnSuffix(res.warnings), 'success');
    try { await renderPdfPreview(res.bytes, 'pdfPreview'); } catch (e) {}
  } catch (err) { message('saveMessage', 'Hata: ' + err.message, 'error'); }
}

/* ===== AYARLAR: HEKİM, KAŞE/İMZA, EXCEL ===== */
async function saveDoctorInfo() {
  const info = getDoctorInfo();
  if (!info.doctorName) return message('doctorMessage', 'Hekim adı soyadı zorunludur.', 'error');
  try {
    const r = await callGas('saveDoctorSettings', info);
    message('doctorMessage', r.message, 'success');
  } catch (err) { message('doctorMessage', err.message, 'error'); }
}

function renderStampPanel() {
  ['kase','imza'].forEach(k => {
    const img = $('stampImg_'+k), emp = $('stampEmpty_'+k), b64 = stampAssets[k];
    if (b64) { img.src = 'data:image/png;base64,' + b64; img.style.display = 'block'; emp.style.display = 'none'; }
    else { img.removeAttribute('src'); img.style.display = 'none'; emp.style.display = 'inline'; }
  });
}

const STAMP_STUDIO = { kind: '', img: null, rot: 0, b64: '' };

function openStampStudio(kind, input) {
  const file = input.files && input.files[0]; if (!file) return;
  message('stampMessage', 'Fotoğraf okunuyor...', 'info');
  const fr = new FileReader();
  fr.onerror = () => { message('stampMessage', 'Dosya okunamadı.', 'error'); input.value = ''; };
  fr.onload = () => {
    const img = new Image();
    img.onerror = () => { message('stampMessage', 'Görüntü okunamadı.', 'error'); input.value = ''; };
    img.onload = () => {
      STAMP_STUDIO.kind = kind;
      STAMP_STUDIO.img = img;
      STAMP_STUDIO.rot = 0;
      STAMP_STUDIO.b64 = '';
      $('stampStudioTitle').textContent = (kind === 'kase' ? 'Kaşe' : 'İmza') + ' — Akıllı Temizleme & Kırpma Önizlemesi';
      $('stampThreshold').value = '55';
      $('stampInkMode').value = kind === 'kase' ? 'blue' : 'orig';
      $('stampAutoCrop').checked = true;
      $('stampStudio').classList.add('open');
      processStampStudio();
      message('stampMessage', '', '');
      input.value = '';
    };
    img.src = fr.result;
  };
  fr.readAsDataURL(file);
}

function rotateStampStudio() {
  if (!STAMP_STUDIO.img) return;
  STAMP_STUDIO.rot = (STAMP_STUDIO.rot + 90) % 360;
  processStampStudio();
}

function closeStampStudio() {
  $('stampStudio').classList.remove('open');
  STAMP_STUDIO.img = null;
  STAMP_STUDIO.b64 = '';
}

function processStampStudio() {
  const img = STAMP_STUDIO.img;
  if (!img) return;
  const sens = parseInt($('stampThreshold').value, 10) || 55;
  $('stampThresholdVal').textContent = String(sens);
  const inkMode = $('stampInkMode').value || 'orig';
  const doCrop = $('stampAutoCrop').checked;

  // 1. Ölçekle ve gerekiyorsa döndür
  const maxDim = 600;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const sw = Math.max(1, Math.round(img.width * scale));
  const sh = Math.max(1, Math.round(img.height * scale));
  const swap = (STAMP_STUDIO.rot === 90 || STAMP_STUDIO.rot === 270);
  const cw = swap ? sh : sw, ch = swap ? sw : sh;

  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.save();
  ctx.translate(cw / 2, ch / 2);
  ctx.rotate(STAMP_STUDIO.rot * Math.PI / 180);
  ctx.drawImage(img, -sw / 2, -sh / 2, sw, sh);
  ctx.restore();

  const imgData = ctx.getImageData(0, 0, cw, ch);
  const d = imgData.data;

  // Zaten şeffaf PNG ise arka planı bozmadan sadece isteğe bağlı renk/kırpma uygula
  let transparentPx = 0;
  const totalPx = cw * ch;
  for (let i = 3; i < d.length; i += 16) { if (d[i] < 220) transparentPx++; }
  const alreadyTransparent = (transparentPx / (totalPx / 4)) > 0.15;

  if (!alreadyTransparent) {
    // 2. Uyarlanabilir kâğıt parlaklığı tahmini (85. yüzdelik dilim -> gölgeli telefon fotoğraflarına dayanıklı)
    const hist = new Uint32Array(256);
    for (let i = 0; i < d.length; i += 4) {
      const lum = (d[i] * 77 + d[i+1] * 150 + d[i+2] * 29) >> 8;
      hist[lum]++;
    }
    let acc = 0, paperLum = 235;
    const target = totalPx * 0.85;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= target) { paperLum = Math.max(130, v); break; }
    }

    // Hassasiyet (15..90) -> kâğıttan ne kadar koyu olan piksellerin mürekkep sayılacağını belirler
    const cutoff = Math.max(35, paperLum - (105 - sens));
    const softBand = 38;

    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i+1], b = d[i+2];
      // Renkli mürekkep (mavi/kırmızı kaşe) beyaz kâğıttan satürasyonla da ayrılır
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      const effLum = lum - chroma * 0.45;

      if (effLum >= cutoff) {
        d[i+3] = 0;
      } else {
        const strength = Math.min(1, (cutoff - effLum) / softBand);
        const alpha = Math.round(Math.pow(strength, 0.8) * 255);
        d[i+3] = alpha;
        if (inkMode === 'blue') {
          d[i] = 18; d[i+1] = 60; d[i+2] = 138;
        } else if (inkMode === 'black') {
          d[i] = 15; d[i+1] = 23; d[i+2] = 42;
        } else {
          // Orijinal rengi hafifçe keskinleştir ve koyulaştır
          d[i]   = Math.max(0, Math.round(r * 0.86));
          d[i+1] = Math.max(0, Math.round(g * 0.86));
          d[i+2] = Math.max(0, Math.round(b * 0.86));
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } else if (inkMode === 'blue' || inkMode === 'black') {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i+3] > 20) {
        if (inkMode === 'blue') { d[i] = 18; d[i+1] = 60; d[i+2] = 138; }
        else { d[i] = 15; d[i+1] = 23; d[i+2] = 42; }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  // 3. Otomatik kırpma (Auto-Crop)
  let outCanvas = c;
  if (doCrop) {
    let minX = cw, minY = ch, maxX = -1, maxY = -1;
    for (let y = 0; y < ch; y++) {
      const rowOff = y * cw * 4;
      for (let x = 0; x < cw; x++) {
        if (d[rowOff + x * 4 + 3] > 35) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX > minX && maxY > minY) {
      const pad = 8;
      const sx = Math.max(0, minX - pad), sy = Math.max(0, minY - pad);
      const ex = Math.min(cw, maxX + 1 + pad), ey = Math.min(ch, maxY + 1 + pad);
      const rw = ex - sx, rh = ey - sy;
      const cropped = document.createElement('canvas');
      cropped.width = rw; cropped.height = rh;
      cropped.getContext('2d').drawImage(c, sx, sy, rw, rh, 0, 0, rw, rh);
      outCanvas = cropped;
    }
  }

  const dataUrl = outCanvas.toDataURL('image/png');
  STAMP_STUDIO.b64 = dataUrl.split(',')[1];
  $('stampStudioImg').src = dataUrl;
  $('stampStudioInfo').textContent = outCanvas.width + ' × ' + outCanvas.height + ' px · Şeffaf PNG';
}

async function saveStampFromStudio() {
  if (!STAMP_STUDIO.kind || !STAMP_STUDIO.b64) return;
  const btn = $('stampSaveBtn');
  btn.disabled = true;
  message('stampMessage', 'Yerel kaşe klasörüne kaydediliyor...', 'info');
  try {
    const r = await callGas('saveStampAsset', STAMP_STUDIO.kind, STAMP_STUDIO.b64);
    stampAssets[STAMP_STUDIO.kind] = STAMP_STUDIO.b64;
    idbSet('stamps_v9', JSON.stringify({ kase: stampAssets.kase || null, imza: stampAssets.imza || null }));
    renderStampPanel();
    closeStampStudio();
    message('stampMessage', r.message, 'success');
  } catch (err) {
    message('stampMessage', err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

async function removeStamp(kind) {
  try {
    const r = await callGas('deleteStampAsset', kind);
    stampAssets[kind] = null;
    idbSet('stamps_v9', JSON.stringify({ kase: stampAssets.kase || null, imza: stampAssets.imza || null }));
    renderStampPanel();
    message('stampMessage', r.message, 'success');
  } catch (err) { message('stampMessage', err.message, 'error'); }
}

/* ===== ORTAK EXCEL OKUYUCU, SÜTUN EŞLEŞTİRME & ŞABLON İNDİRİCİ ===== */
const normKey = s => String(s||'').toLowerCase().replace(/ç/g,'c').replace(/ğ/g,'g').replace(/ı/g,'i').replace(/ö/g,'o').replace(/ş/g,'s').replace(/ü/g,'u').replace(/[^a-z0-9]/g,'');

function toIsoDate(v) {
  if (!v && v !== 0) return '';
  if (v instanceof Date) { const d = new Date(v.getTime()+43200000); return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate()); }
  if (typeof v === 'number') { if (v < 1 || v > 80000) return ''; const d = new Date(Math.round((v-25569)*86400000)); return d.getUTCFullYear()+'-'+pad2(d.getUTCMonth()+1)+'-'+pad2(d.getUTCDate()); }
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/); if (m) return m[3]+'-'+pad2(m[2])+'-'+pad2(m[1]);
  m = s.match(/^(\d{4})[.\/-](\d{1,2})[.\/-](\d{1,2})/); if (m) return m[1]+'-'+pad2(m[2])+'-'+pad2(m[3]);
  return '';
}

function normGender(v) {
  const s = normKey(v);
  if (['e','erkek','bay','male','m'].includes(s)) return 'Erkek';
  if (['k','kadin','bayan','female','f'].includes(s)) return 'Kadın';
  return String(v || '').trim();
}

function normYesNo(v) {
  const s = normKey(v);
  if (['var','evet','e','x','1','true','mevcut'].includes(s)) return 'Var';
  if (['yok','hayir','h','0','false'].includes(s)) return 'Yok';
  return '';
}

function normChoice(v) {
  const s = normKey(v);
  if (!s) return '';
  if (s.includes('calisamaz') || s === 'uygundegil' || s === 'hayir') return 'Çalışamaz';
  if (s.includes('sevk')) return 'Sevk';
  if (s.includes('calisabilir') || s === 'uygun' || s === 'ok' || s === 'evet') return 'Çalışabilir';
  return '';
}

function normReason(v) {
  const s = normKey(v);
  if (!s) return '';
  if (s.includes('giris')) return 'İşe Giriş';
  if (s.includes('periyodik')) return 'Periyodik';
  if (s.includes('donus')) return 'İşe Dönüş';
  if (s.includes('poliklinik')) return 'Poliklinik';
  return '';
}

function normBlood(v) {
  const s = String(v || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!s) return '';
  const map = {
    'ARH+':'A Rh+','A+':'A Rh+','APOZITIF':'A Rh+','A(+)':'A Rh+',
    'ARH-':'A Rh-','A-':'A Rh-','ANEGATIF':'A Rh-','A(-)':'A Rh-',
    'BRH+':'B Rh+','B+':'B Rh+','BPOZITIF':'B Rh+','B(+)':'B Rh+',
    'BRH-':'B Rh-','B-':'B Rh-','BNEGATIF':'B Rh-','B(-)':'B Rh-',
    'ABRH+':'AB Rh+','AB+':'AB Rh+','ABPOZITIF':'AB Rh+','AB(+)':'AB Rh+',
    'ABRH-':'AB Rh-','AB-':'AB Rh-','ABNEGATIF':'AB Rh-','AB(-)':'AB Rh-',
    '0RH+':'0 Rh+','0+':'0 Rh+','ORH+':'0 Rh+','O+':'0 Rh+','0POZITIF':'0 Rh+','0(+)':'0 Rh+',
    '0RH-':'0 Rh-','0-':'0 Rh-','ORH-':'0 Rh-','O-':'0 Rh-','0NEGATIF':'0 Rh-','0(-)':'0 Rh-'
  };
  return map[s] || String(v || '').trim();
}

const MAP_FIELDS = [
  // Zorunlu
  { key:'tc', group:'req', req:true, label:'T.C. Kimlik No', aliases:['tc','tckimlikno','tckimlik','kimlikno','tcno','tckn','vatandaslikno','sigortasicilno','calisantc','sigortalitc'] },
  { key:'name', group:'req', req:true, label:'Ad Soyad (Tek Sütun)', aliases:['adsoyad','adisoyadi','adsoyadi','isimsoyisim','personel','calisan','calisanadisoyadi','iscininadisoyadi','calisanadsoyad','sigortaliadsoyad'] },
  { key:'firstName', group:'req', label:'Adı (Ayrı Sütunsa)', aliases:['ad','adi','isim','ismi','personeladi'] },
  { key:'lastName', group:'req', label:'Soyadı (Ayrı Sütunsa)', aliases:['soyad','soyadi','soyisim','soyismi'] },

  // Çalışan Bilgileri
  { key:'occupation', group:'emp', label:'Meslek / Görevi', aliases:['meslek','meslegi','gorev','gorevi','unvan','unvani','pozisyon','pozisyonu','yaptigiis','is','calistigiis'] },
  { key:'department', group:'emp', label:'Bölüm / Departman', aliases:['bolum','bolumu','departman','departmani','birim','birimi','kisim','calistigibolum','servis'] },
  { key:'birthDate', group:'emp', label:'Doğum Tarihi', aliases:['dogumtarihi','dogum','dtarihi','dogtar'] },
  { key:'gender', group:'emp', label:'Cinsiyet', aliases:['cinsiyet','cinsiyeti'] },
  { key:'phone', group:'emp', label:'Telefon / GSM', aliases:['telefon','tel','gsm','cep','telno','telefonno','ceptel','irtibat','iletisim'] },
  { key:'startDate', group:'emp', label:'İşe Başlama Tarihi', aliases:['isebaslamatarihi','baslamatarihi','isebaslama','giristarihi','isegiristarihi','isegiris','sgkgiris'] },
  { key:'education', group:'emp', label:'Eğitim Durumu', aliases:['egitimdurumu','egitim','ogrenim','ogrenimdurumu','mezuniyet'] },
  { key:'address', group:'emp', label:'Ev Adresi', aliases:['adres','evadresi','ikametgah','ikamet'] },
  { key:'birthPlace', group:'emp', label:'Doğum Yeri', aliases:['dogumyeri','dyeri'] },
  { key:'maritalStatus', group:'emp', label:'Medeni Durum', aliases:['medenidurum','medenihal','medenihali','medeni'] },
  { key:'childrenCount', group:'emp', label:'Çocuk Sayısı', aliases:['cocuksayisi','cocuk'] },
  { key:'firstAid', group:'emp', label:'İlkyardımcı Sert.', aliases:['ilkyardimcisertifikasi','ilkyardimcisertifika','ilkyardimci','ilkyardim'] },
  { key:'firstAidDate', group:'emp', label:'İlkyardım Geçerlilik', aliases:['ilkyardimcigecerliliktarihi','ilkyardimcigecerlilik','sertifikagecerlilik','sertifikagecerliliktarihi'] },
  { key:'status', group:'emp', label:'Durum (Aktif/Pasif)', aliases:['durum','calismadurumu','statu','aktifpasif'] },
  { key:'leftDate', group:'emp', label:'Ayrılış Tarihi', aliases:['ayrilistarihi','cikistarihi','istencikis','istencikistarihi'] },
  { key:'leftNote', group:'emp', label:'Ayrılış Notu', aliases:['ayrilisnotu','cikisnedeni','ayrilisnedeni'] },
  { key:'customNextDate', group:'emp', label:'Özel Kontrol Tarihi', aliases:['ozelkontroltarihi','ozelkontrol','erkenkontrol','kontroltarihi'] },
  { key:'riskNote', group:'emp', label:'Risk / Takip Notu', aliases:['risktakipnotu','risknotu','takipnotu','ozelnot'] },

  // EK-3 Alanları
  { key:'bloodGroup', group:'ek3', label:'Kan Grubu', aliases:['kangrubu','kan','kangrup'] },
  { key:'tetanus', group:'ek3', label:'Tetanoz Aşısı', aliases:['tetanoz','tetanozasisi','tetanozdurumu','asi'] },
  { key:'tetanusYear', group:'ek3', label:'Tetanoz Yılı', aliases:['tetanozyili','tetanoztarihi'] },
  { key:'examDate', group:'ek3', label:'Muayene Tarihi', aliases:['muayenetarihi','tarih','raportarihi'] },
  { key:'reason', group:'ek3', label:'Muayene Sebebi', aliases:['muayenesebebi','sebep','muayeneturu','tur'] },
  { key:'res_general', group:'ek3', label:'Görevde Çalışma', aliases:['sonuc','gorevde','calisma','elverislilik'] },
  { key:'res_night', group:'ek3', label:'Gece Çalışması', aliases:['gece','gececalismasi'] },
  { key:'res_height', group:'ek3', label:'Yüksekte Çalışma', aliases:['yuksekte','yuksektecalisma'] },
  { key:'res_confined', group:'ek3', label:'Kapalı Alan', aliases:['kapalialan','sinirlialan','kapalialandacalisma'] },
  { key:'res_noise', group:'ek3', label:'Gürültülü Ortam', aliases:['gurultu','gurultuluortam','gurultuluortamdacalisma'] },
  { key:'glasses', group:'ek3', label:'Gözlük', aliases:['gozluk'] },
  { key:'ear', group:'ek3', label:'Kulak Koruyucu', aliases:['kulakkoruyucu','kulaklik','kulak'] },
  { key:'expl', group:'ek3', label:'Açıklama', aliases:['aciklama','not','kanaat'] },
  { key:'fatherName', group:'emp', label:'Baba Adı', aliases:['babaadi','baba','babaad'] },
  { key:'reportNo', group:'ek3', label:'Rapor No', aliases:['raporno','belgeno','no','sayino'] },
  { key:'organization', group:'ek3', label:'Düzenleyen Kuruluş', aliases:['kurulus','duzenleyenkurulus','saglikkurulusu','osgb'] },
  { key:'restrictionCodes', group:'ek3', label:'Kısıtlama Kodu', aliases:['kisitlamakondu','kisitlamakodu','kisitlamakodlari','kod','gozlukkodu'] }
];

const EXCEL_MAP_STATE = {
  wb: null,
  grid: [],
  headers: [],
  headerRow: 0,
  targetMode: 'ek3', // 'ek3' | 'settings'
  fileName: '',
  mapping: {}
};

function getSavedColMemory() {
  try { return JSON.parse(localStorage.getItem('ek2_excel_col_memory') || '{}'); } catch (e) { return {}; }
}
function saveColMemory(mapping, headers) {
  try {
    const mem = getSavedColMemory();
    Object.keys(mapping).forEach(fieldKey => {
      const colIdx = mapping[fieldKey];
      if (colIdx !== '' && colIdx !== undefined && headers[colIdx]) {
        const hk = normKey(headers[colIdx]);
        if (hk) mem[hk] = fieldKey;
      }
    });
    localStorage.setItem('ek2_excel_col_memory', JSON.stringify(mem));
  } catch (e) {}
}

function detectBestHeaderRow(grid) {
  let bestRow = 0, bestScore = -1;
  const maxCheck = Math.min(grid.length, 6);
  const allAliases = new Set();
  MAP_FIELDS.forEach(f => f.aliases.forEach(a => allAliases.add(a)));
  const mem = getSavedColMemory();

  for (let r = 0; r < maxCheck; r++) {
    const row = grid[r] || [];
    let score = 0;
    row.forEach(cell => {
      const k = normKey(cell);
      if (k && (allAliases.has(k) || mem[k])) score += 3;
      else if (k && k.length > 1 && !/^\d+$/.test(k)) score += 0.2;
    });
    if (score > bestScore) { bestScore = score; bestRow = r; }
  }
  return bestRow;
}

async function openExcelMapper(file, targetMode) {
  if (!window.XLSX) throw new Error('Excel kütüphanesi henüz yüklenmedi, lütfen birkaç saniye sonra tekrar deneyin.');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellDates: true });
  if (!wb.SheetNames.length) throw new Error('Excel dosyasında sayfa bulunamadı.');

  EXCEL_MAP_STATE.wb = wb;
  EXCEL_MAP_STATE.targetMode = targetMode;
  EXCEL_MAP_STATE.fileName = file.name;

  const sheetSel = $('mapSheetSel');
  sheetSel.innerHTML = wb.SheetNames.map(n => '<option value="'+escHtml(n)+'">'+escHtml(n)+'</option>').join('');
  $('mapSheetWrap').style.display = wb.SheetNames.length > 1 ? 'flex' : 'none';
  $('mapDefaultsBox').style.display = targetMode === 'ek3' ? 'block' : 'none';
  $('mapGroupEk3Wrap').style.display = targetMode === 'ek3' ? 'block' : 'none';
  $('mapDefDate').value = val('e3BulkDate') || todayIsoLocal();

  loadExcelSheetGrid(wb.SheetNames[0], true);
  openModal('excelMapModal');
}

function onMapSheetChange() {
  loadExcelSheetGrid($('mapSheetSel').value, true);
}

function onMapHeaderRowChange() {
  EXCEL_MAP_STATE.headerRow = parseInt($('mapHeaderRow').value, 10) || 0;
  extractHeadersFromGrid();
  autoMapExcelColumns(false);
}

function loadExcelSheetGrid(sheetName, autoHeader) {
  const ws = EXCEL_MAP_STATE.wb.Sheets[sheetName];
  const grid = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
  EXCEL_MAP_STATE.grid = grid;
  const hRow = autoHeader ? detectBestHeaderRow(grid) : EXCEL_MAP_STATE.headerRow;
  EXCEL_MAP_STATE.headerRow = Math.min(hRow, Math.max(0, grid.length - 1));
  $('mapHeaderRow').value = String(Math.min(EXCEL_MAP_STATE.headerRow, 4));
  extractHeadersFromGrid();
  autoMapExcelColumns(false);
}

function extractHeadersFromGrid() {
  const row = EXCEL_MAP_STATE.grid[EXCEL_MAP_STATE.headerRow] || [];
  const maxCols = Math.max(row.length, ...EXCEL_MAP_STATE.grid.slice(EXCEL_MAP_STATE.headerRow + 1, EXCEL_MAP_STATE.headerRow + 6).map(r => (r || []).length));
  const headers = [];
  for (let i = 0; i < maxCols; i++) {
    const raw = String(row[i] == null ? '' : row[i]).trim();
    headers.push(raw || ('Sütun ' + (i + 1)));
  }
  EXCEL_MAP_STATE.headers = headers;
  const dataCount = Math.max(0, EXCEL_MAP_STATE.grid.length - EXCEL_MAP_STATE.headerRow - 1);
  $('mapFileInfo').textContent = EXCEL_MAP_STATE.fileName + ' · ' + headers.length + ' sütun · ~' + dataCount + ' satır';
}

function getSampleForCol(colIdx) {
  if (colIdx === '' || colIdx === undefined) return '';
  const start = EXCEL_MAP_STATE.headerRow + 1;
  const end = Math.min(EXCEL_MAP_STATE.grid.length, start + 15);
  for (let r = start; r < end; r++) {
    const v = (EXCEL_MAP_STATE.grid[r] || [])[colIdx];
    if (v !== '' && v !== null && v !== undefined) {
      if (v instanceof Date) return formatDateTr(toIsoDate(v));
      return String(v).trim();
    }
  }
  return '';
}

function autoMapExcelColumns(showMsg) {
  const headers = EXCEL_MAP_STATE.headers;
  const mem = getSavedColMemory();
  const mapping = {};
  const usedCols = new Set();

  // 1. Tam alias ve kayıtlı hafıza eşleşmesi
  headers.forEach((h, i) => {
    const k = normKey(h);
    if (!k) return;
    if (mem[k] && mapping[mem[k]] === undefined) {
      mapping[mem[k]] = i; usedCols.add(i); return;
    }
    for (const f of MAP_FIELDS) {
      if (mapping[f.key] === undefined && f.aliases.includes(k)) {
        mapping[f.key] = i; usedCols.add(i); break;
      }
    }
  });

  // 2. Kısmi kelime eşleşmesi (henüz eşleşmeyen alanlar için)
  headers.forEach((h, i) => {
    if (usedCols.has(i)) return;
    const k = normKey(h);
    if (!k || k.length < 3) return;
    for (const f of MAP_FIELDS) {
      if (mapping[f.key] !== undefined) continue;
      if (f.aliases.some(a => a.length >= 4 && (k.includes(a) || a.includes(k)))) {
        mapping[f.key] = i; usedCols.add(i); break;
      }
    }
  });

  // 3. T.C. sütunu başlıkta bulunamadıysa içerikten 11 haneli sayı ara
  if (mapping.tc === undefined) {
    for (let i = 0; i < headers.length; i++) {
      if (usedCols.has(i)) continue;
      const sample = getSampleForCol(i).replace(/\D/g, '');
      if (/^[1-9]\d{10}$/.test(sample)) { mapping.tc = i; usedCols.add(i); break; }
    }
  }

  // Adı ve Soyadı ayrı eşleştiyse tek sütun Ad Soyad'ı çakıştırma
  if (mapping.firstName !== undefined && mapping.lastName !== undefined && mapping.name === mapping.firstName) {
    delete mapping.name;
  }

  EXCEL_MAP_STATE.mapping = mapping;
  renderExcelMapUI();
  if (showMsg) message('mapErrorMsg', 'Sütunlar otomatik eşleştirildi.', 'info');
  else message('mapErrorMsg', '', '');
}

function renderExcelMapUI() {
  const headers = EXCEL_MAP_STATE.headers;
  const optHtml = '<option value="">— (Yok / Boş Bırak) —</option>' +
    headers.map((h, i) => '<option value="'+i+'">'+escHtml(h)+' (Sütun '+(i+1)+')</option>').join('');

  const hosts = { req: $('mapGroupRequired'), emp: $('mapGroupEmp'), ek3: $('mapGroupEk3') };
  Object.values(hosts).forEach(h => h.innerHTML = '');

  let ek3MatchCount = 0;
  MAP_FIELDS.forEach(f => {
    const curVal = EXCEL_MAP_STATE.mapping[f.key] !== undefined ? String(EXCEL_MAP_STATE.mapping[f.key]) : '';
    if (f.group === 'ek3' && curVal !== '') ek3MatchCount++;
    const sample = curVal !== '' ? getSampleForCol(Number(curVal)) : '';

    const item = document.createElement('div');
    item.className = 'map-item';
    item.innerHTML = '<label>' + escHtml(f.label) + (f.req ? ' <span class="req">*</span>' : '') + '</label>' +
      '<div><select id="msel_'+f.key+'" onchange="onMapFieldChange(\''+f.key+'\', this.value)">'+optHtml+'</select>' +
      '<div id="msmp_'+f.key+'" class="map-sample'+(sample?' ok':'')+'">'+(sample ? 'Örnek: ' + escHtml(sample) : 'Eşleştirilmedi')+'</div></div>';
    hosts[f.group].appendChild(item);
    $('msel_'+f.key).value = curVal;
  });

  if (ek3MatchCount > 0) $('mapGroupEk3Wrap').open = true;
  renderMapSamplePreview();
}

function onMapFieldChange(key, valStr) {
  if (valStr === '') delete EXCEL_MAP_STATE.mapping[key];
  else EXCEL_MAP_STATE.mapping[key] = Number(valStr);
  const sample = valStr !== '' ? getSampleForCol(Number(valStr)) : '';
  const el = $('msmp_'+key);
  if (el) {
    el.textContent = sample ? 'Örnek: ' + sample : 'Eşleştirilmedi';
    el.className = 'map-sample' + (sample ? ' ok' : '');
  }
  renderMapSamplePreview();
}

function buildRowsFromMapping() {
  const m = EXCEL_MAP_STATE.mapping;
  const grid = EXCEL_MAP_STATE.grid;
  const start = EXCEL_MAP_STATE.headerRow + 1;

  const defDate = val('mapDefDate') || todayIsoLocal();
  const defReason = val('mapDefReason');
  const defFa = val('mapDefFirstAid');
  const defTet = val('mapDefTetanus');
  const defAllOk = EXCEL_MAP_STATE.targetMode === 'ek3' && $('mapDefAllOk').checked;

  const rows = [];
  const skipped = [];
  const skippedDetails = [];
  const seenTc = new Set();

  for (let r = start; r < grid.length; r++) {
    const row = grid[r];
    if (!row || row.every(c => String(c == null ? '' : c).trim() === '')) continue;

    const g = key => (m[key] === undefined ? '' : row[m[key]]);
    const rawTc = String(g('tc') || '').trim();
    const tc = rawTc.replace(/\D/g, '');
    let fullName = String(g('name') || '').trim();
    if (!fullName) {
      fullName = [String(g('firstName') || '').trim(), String(g('lastName') || '').trim()].filter(Boolean).join(' ');
    }

    if (!/^\d{11}$/.test(tc) || !fullName) {
      const reason = !/^\d{11}$/.test(tc) ? 'Geçersiz T.C. (11 rakam değil)' : 'Ad Soyad eksik';
      skipped.push(r + 1);
      skippedDetails.push({ rowNum: r + 1, tc: rawTc, name: fullName, reason });
      continue;
    }
    if (seenTc.has(tc)) {
      skipped.push(r + 1);
      skippedDetails.push({ rowNum: r + 1, tc, name: fullName, reason: 'Dosyada mükerrer T.C.' });
      continue;
    }
    seenTc.add(tc);

    let phone = String(g('phone') || '').trim();
    if (/^\d{10}$/.test(phone)) phone = '0' + phone;

    const tetRaw = String(g('tetanus') || '').trim();
    const tetYearRaw = String(g('tetanusYear') || '').trim();
    const tetParsed = ek3ParseTetanus(tetRaw);
    const tetanus = normYesNo(tetRaw) || tetParsed.tetanus || defTet;
    const tetYear = tetYearRaw || tetParsed.year;

    const faRaw = String(g('firstAid') || '').trim();
    const firstAid = normYesNo(faRaw) || faRaw || defFa;

    const resGeneral = normChoice(g('res_general')) || (defAllOk ? 'Çalışabilir' : '');
    const resNight = normChoice(g('res_night')) || (defAllOk ? 'Çalışabilir' : '');
    const resHeight = normChoice(g('res_height')) || (defAllOk ? 'Çalışabilir' : '');
    const resConfined = normChoice(g('res_confined')) || (defAllOk ? 'Çalışabilir' : '');
    const resNoise = normChoice(g('res_noise')) || (defAllOk ? 'Çalışabilir' : '');

    rows.push({
      tc,
      name: fullName,
      birthDate: toIsoDate(g('birthDate')),
      gender: normGender(g('gender')),
      phone,
      address: String(g('address') || '').trim(),
      education: String(g('education') || '').trim(),
      occupation: String(g('occupation') || '').trim(),
      startDate: toIsoDate(g('startDate')),
      birthPlace: String(g('birthPlace') || '').trim(),
      maritalStatus: String(g('maritalStatus') || '').trim(),
      childrenCount: String(g('childrenCount') || '').trim(),
      department: String(g('department') || '').trim(),
      firstAid,
      firstAidValidUntil: toIsoDate(g('firstAidDate')),
      status: (/pasif|passive/i.test(String(g('status') || ''))) ? 'passive' : 'active',
      leftDate: toIsoDate(g('leftDate')),
      leftNote: String(g('leftNote') || '').trim(),
      customNextDate: toIsoDate(g('customNextDate')),
      riskNote: String(g('riskNote') || '').trim(),
      bloodGroup: normBlood(g('bloodGroup')),
      tetanus,
      tetYear,
      examDate: toIsoDate(g('examDate')) || defDate,
      reason: normReason(g('reason')) || defReason,
      results: {
        general: resGeneral,
        night: resNight,
        height: resHeight,
        confined: resConfined,
        noise: resNoise
      },
      glasses: normYesNo(g('glasses')) === 'Var',
      ear: normYesNo(g('ear')) === 'Var',
      expl: String(g('expl') || '').trim(),
      fatherName: String(g('fatherName') || '').trim(),
      reportNo: String(g('reportNo') || '').trim(),
      organization: String(g('organization') || '').trim(),
      restrictionCodes: String(g('restrictionCodes') || '').trim()
    });
  }

  EXCEL_MAP_STATE.lastSkippedDetails = skippedDetails;
  return { rows, skipped, skippedDetails };
}

function renderMapSamplePreview() {
  const m = EXCEL_MAP_STATE.mapping;
  const hasName = m.name !== undefined || (m.firstName !== undefined && m.lastName !== undefined);
  const hasTc = m.tc !== undefined;

  if (!hasTc || !hasName) {
    $('mapPreviewStats').textContent = 'Devam etmek için T.C. Kimlik No ve Ad Soyad (veya Adı + Soyadı) sütunlarını seçin.';
    $('mapPreviewTable').innerHTML = '';
    $('mapConfirmBtn').disabled = true;
    return;
  }

  const { rows, skipped, skippedDetails } = buildRowsFromMapping();
  $('mapConfirmBtn').disabled = rows.length === 0;
  $('mapPreviewStats').innerHTML = '<b>' + rows.length + '</b> geçerli personel bulundu' +
    (skipped.length ? ' · <span style="color:var(--warn)">' + skipped.length + ' satır atlanacak (Satır: ' + skipped.slice(0, 8).join(', ') + (skipped.length > 8 ? '...' : '') + ')</span>' : '') + '.';
  if ($('btnDlSkippedExcel')) $('btnDlSkippedExcel').style.display = (skippedDetails && skippedDetails.length) ? 'inline-block' : 'none';

  const isEk3 = EXCEL_MAP_STATE.targetMode === 'ek3';
  const cols = isEk3
    ? ['T.C.', 'Ad Soyad', 'Görev', 'Bölüm', 'Kan', 'Tetanoz', 'Tarih', 'Sebep', 'Koşullar']
    : ['T.C.', 'Ad Soyad', 'Doğum', 'Cinsiyet', 'Telefon', 'Görev', 'Bölüm'];

  let html = '<table class="e3-table"><thead><tr>' + cols.map(c => '<th>'+c+'</th>').join('') + '</tr></thead><tbody>';
  rows.slice(0, 3).forEach(r => {
    const vals = isEk3
      ? [r.tc, r.name, r.occupation||'—', r.department||'—', r.bloodGroup||'—', r.tetanus||'—', formatDateTr(r.examDate), r.reason||'—', r.results.general||'—']
      : [r.tc, r.name, formatDateTr(r.birthDate)||'—', r.gender||'—', r.phone||'—', r.occupation||'—', r.department||'—'];
    html += '<tr>' + vals.map(v => '<td>'+escHtml(v)+'</td>').join('') + '</tr>';
  });
  $('mapPreviewTable').innerHTML = rows.length ? (html + '</tbody></table>') : '';
}

async function confirmExcelMapping() {
  const { rows } = buildRowsFromMapping();
  if (!rows.length) return message('mapErrorMsg', 'Aktarılacak geçerli satır bulunamadı.', 'error');

  saveColMemory(EXCEL_MAP_STATE.mapping, EXCEL_MAP_STATE.headers);

  if (EXCEL_MAP_STATE.targetMode === 'ek3') {
    const cid = val('e3Company');
    closeAllOverlays();
    message('e3BulkMsg', 'Veritabanındaki kayıtlar kontrol ediliyor ve eksik bilgiler tamamlanıyor...', 'info');
    try {
      let dbMap = {};
      try {
        const res = await callGas('getEmployeesByTcsForBulk', cid, rows.map(x => x.tc));
        dbMap = (res && res.map) || {};
      } catch (e) {
        const chk = await callGas('checkExistingTcs', cid, rows.map(x => x.tc));
        (chk.exists || []).forEach(tc => dbMap[tc] = { exists: true });
      }
      let enrichedCount = 0;
      const merged = rows.map(r => {
        const db = dbMap[r.tc];
        if (!db) return r;
        let touched = false;
        const fill = (cur, fb) => { if (!cur && fb) { touched = true; return fb; } return cur; };
        const tetDb = ek3ParseTetanus(db.tetanusText || '');
        const out = {
          ...r,
          birthDate: fill(r.birthDate, db.birthDate),
          gender: fill(r.gender, db.gender),
          phone: fill(r.phone, db.phone),
          occupation: fill(r.occupation, db.occupation),
          department: fill(r.department, db.department),
          firstAid: fill(r.firstAid, db.firstAid),
          firstAidValidUntil: fill(r.firstAidValidUntil, db.firstAidValidUntil),
          bloodGroup: fill(r.bloodGroup, db.bloodGroup),
          tetanus: fill(r.tetanus, tetDb.tetanus),
          tetYear: fill(r.tetYear, tetDb.year)
        };
        if (touched) enrichedCount++;
        return out;
      });
      loadRowsIntoE3Table(merged, new Set(Object.keys(dbMap)));
      message('e3BulkMsg', merged.length + ' personel aktarıldı' + (enrichedCount ? ' (' + enrichedCount + ' kişinin eksik alanları veritabanından otomatik tamamlandı).' : '.'), 'success');
    } catch (err) {
      message('e3BulkMsg', 'Hata: ' + err.message, 'error');
    }
  } else if (EXCEL_MAP_STATE.targetMode === 'fl') {
    const cid = val('flCompany');
    closeAllOverlays();
    message('flBulkMsg', 'Veritabanındaki kayıtlar kontrol ediliyor ve eksik bilgiler tamamlanıyor...', 'info');
    try {
      let dbMap = {};
      try {
        const res = await callGas('getEmployeesByTcsForBulk', cid, rows.map(x => x.tc));
        dbMap = (res && res.map) || {};
      } catch (e) {
        const chk = await callGas('checkExistingTcs', cid, rows.map(x => x.tc));
        (chk.exists || []).forEach(tc => dbMap[tc] = { exists: true });
      }
      const merged = rows.map(r => {
        const db = dbMap[r.tc] || {};
        return {
          ...r,
          birthDate: r.birthDate || db.birthDate || '',
          bloodGroup: r.bloodGroup || db.bloodGroup || '',
          occupation: r.occupation || db.occupation || 'Forklift Operatörü',
          isExisting: !!db.exists
        };
      });
      loadRowsIntoFlTable(merged);
      message('flBulkMsg', merged.length + ' personel Forklift (EK-1) tablosuna aktarıldı.', 'success');
    } catch (err) {
      message('flBulkMsg', 'Hata: ' + err.message, 'error');
    }
  } else if (EXCEL_MAP_STATE.targetMode === 'emp') {
    const cid = val('empCompany');
    closeAllOverlays();
    setMode('emp');
    message('empImportMsg', 'Kayıtlı personel kontrol ediliyor...', 'info');
    try {
      const chk = await callGas('checkExistingTcs', cid, rows.map(x => x.tc));
      const have = new Set(chk.exists || []);
      empImportRows = rows.map(r => ({ ...r, isExisting: have.has(r.tc) }));
      renderEmpImportPreview();
      const newC = empImportRows.filter(x => !x.isExisting).length;
      message('empImportMsg', empImportRows.length + ' personel hazır (' + newC + ' yeni eklenecek, ' + have.size + ' kayıtlı güncellenecek).', 'success');
    } catch (err) {
      message('empImportMsg', 'Hata: ' + err.message, 'error');
    }
  } else {
    const cid = val('company');
    closeAllOverlays();
    openModal('settingsModal'); stTab('excel');
    message('importMessage', 'Kayıtlı personel kontrol ediliyor...', 'info');
    try {
      const chk = await callGas('checkExistingTcs', cid, rows.map(x => x.tc));
      const have = new Set(chk.exists || []);
      importRows = rows;
      const newC = rows.filter(x => !have.has(x.tc)).length;
      $('importPreview').innerHTML = '<p><b>'+rows.length+'</b> personel eşleştirildi ('+newC+' yeni, '+have.size+' kayıtlı).</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<button type="button" class="success-btn" onclick="confirmImport()">Personeli Veritabanına Kaydet</button>' +
        '<button type="button" class="secondary" onclick="transferImportToEk3()">EK-3 Toplu Tabloya Aktar →</button></div>';
      message('importMessage', 'Önizleme hazır.', 'success');
    } catch (err) {
      message('importMessage', 'Hata: ' + err.message, 'error');
    }
  }
}

function downloadE3ExcelTemplate() {
  if (!window.XLSX) return;
  const headers = [
    'TC Kimlik No', 'Ad Soyad', 'Doğum Tarihi', 'Cinsiyet', 'Telefon', 'Adres',
    'Eğitim Durumu', 'Meslek', 'Bölüm', 'İşe Başlama Tarihi', 'Doğum Yeri',
    'Medeni Durum', 'Çocuk Sayısı', 'İlkyardımcı Sertifikası', 'İlkyardımcı Geçerlilik Tarihi',
    'Durum', 'Ayrılış Tarihi', 'Ayrılış Notu', 'Özel Kontrol Tarihi', 'Risk / Takip Notu',
    'Kan Grubu', 'Tetanoz', 'Tetanoz Yılı', 'Muayene Tarihi', 'Muayene Sebebi',
    'Görevde', 'Gece', 'Yüksekte', 'Kapalı Alan', 'Gürültü', 'Gözlük', 'Kulak Koruyucu', 'Açıklama'
  ];
  const sample = [
    '10000000146', 'Örnek Personel', '15.05.1990', 'Erkek', '05320000000', 'Örnek Mah. No:1',
    'Lisans', 'Mühendis', 'Üretim', '01.03.2022', 'İstanbul',
    'Evli', '1', 'Var', '10.06.2028',
    'Aktif', '', '', '', '',
    'A Rh+', 'Var', '2024', formatDateTr(todayIsoLocal()), 'Periyodik',
    'Çalışabilir', 'Çalışabilir', 'Çalışabilir', 'Çalışabilir', 'Çalışabilir', 'Yok', 'Yok', ''
  ];
  const ws = XLSX.utils.aoa_to_sheet([headers, sample]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'PERSONEL_22_SUTUN');
  XLSX.writeFile(wb, 'EK2_STANDART_PERSONEL_SABLONU_v1.2.1.xlsx');
}

function downloadSkippedExcelRows() {
  const list = EXCEL_MAP_STATE.lastSkippedDetails || [];
  if (!list.length || !window.XLSX) return;
  const aoa = [['Excel Satır No', 'T.C. Kimlik No', 'Ad Soyad', 'Atlanma Nedeni']].concat(
    list.map(x => [x.rowNum, x.tc, x.name, x.reason])
  );
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'ATLANAN_SATIRLAR');
  XLSX.writeFile(wb, 'EK2_ATLANAN_SATIRLAR_' + todayIsoLocal() + '.xlsx');
}

/* AYARLAR MODALI EXCEL AKTARIM */
let importRows = [];
async function openImportTemplate() {
  $('importTemplateLink').textContent = 'Yukarıdaki "Örnek Excel Şablonu İndir" butonunu kullanabilirsiniz.';
}
async function onImportFile(input) {
  const file = input.files && input.files[0]; if (!file) return;
  const cid = val('company'); if (!cid) { message('importMessage', 'Önce EK-2 ekranından şirket seçiniz.', 'error'); input.value = ''; return; }
  try {
    await openExcelMapper(file, 'settings');
  } catch (err) { message('importMessage', err.message, 'error'); } finally { input.value = ''; }
}
async function confirmImport() {
  const cid = val('company'); if (!cid || !importRows.length) return;
  try {
    const r = await saveEmployeeListToDb(cid, importRows);
    importRows = []; $('importPreview').innerHTML = '';
    message('importMessage', (r.added || 0) + ' yeni eklendi, ' + (r.updated || 0) + ' güncellendi.', 'success');
  } catch (err) { message('importMessage', err.message, 'error'); }
}
function transferImportToEk3() {
  const cid = val('company'), rows = importRows.slice();
  closeAllOverlays(); setMode('ek3'); e3Tab('bulk');
  if (cid) $('e3Company').value = cid;
  loadRowsIntoE3Table(rows, new Set());
}

async function saveEmployeeListToDb(cid, list) {
  let added = 0, updated = 0;
  for (let i = 0; i < list.length; i += 200) {
    const chunk = list.slice(i, i + 200);
    try {
      const r = await callGas('bulkUpsertEmployees', cid, chunk);
      added += (r.added || 0); updated += (r.updated || 0);
    } catch (e) {
      const r = await callGas('bulkSaveEmployees', cid, chunk);
      added += (r.added || 0);
    }
  }
  return { added, updated };
}

/* ===== ARŞİV & GÜNLÜK SIRA ÇEKMECESİ ===== */
const DRW = { tab:'archive', histTc:'', histCo:'', histName:'' };
function drTab(tab) {
  DRW.tab = tab;
  document.querySelectorAll('#archiveDrawer .dr-tab').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  if (tab === 'archive') drRenderArchive();
  else if (tab === 'history') drRenderHistory();
  else drRenderQueue();
}

function drRowHtml(r, noHist) {
  return '<div class="dr-row"><div class="t">'+escHtml(r.name)+'</div><div class="s">'+escHtml([r.date, r.type, r.company].filter(Boolean).join(' · '))+'</div><div class="dr-act">' +
    (r.url ? '<a class="ctx-btn" href="'+escHtml(r.url)+'" target="_blank">PDF Aç</a>' : '') +
    (/^(EK-3|İşe Dönüş|Forklift|İş Kazası|Sevk)/.test(r.type) ? '' : '<button type="button" class="secondary" onclick="drCopy(\''+escHtml(r.reportId)+'\', this)">Kopyala</button>') +
    (noHist ? '' : '<button type="button" class="secondary" onclick="DRW.histCo=\''+escHtml(r.companyId)+'\';DRW.histTc=\''+escHtml(r.tc)+'\';DRW.histName=\''+escHtml(r.name)+'\';drTab(\'history\')">Geçmiş</button>') +
    '</div></div>';
}

function drRenderArchive() {
  const opts = '<option value="">Tüm şirketler</option>' + companies.map(c => '<option value="'+escHtml(c.id)+'">'+escHtml(c.name)+'</option>').join('');
  $('drBody').innerHTML = '<div class="grid-2" style="margin-bottom:8px"><input id="drQuery" placeholder="Ad, T.C., tür..."><select id="drCompany">'+opts+'</select><input id="drFrom" type="date" title="Başlangıç"><input id="drTo" type="date" title="Bitiş"></div>' +
    '<button type="button" style="width:100%;margin-bottom:10px" onclick="drSearch()">Ara</button><div id="drResults"></div>';
  drSearch();
}
async function drSearch() {
  $('drResults').innerHTML = '<div class="note">Aranıyor...</div>';
  const params = { query: val('drQuery'), companyId: val('drCompany'), from: val('drFrom'), to: val('drTo') };
  try {
    let r;
    try { r = await callGas('searchArchiveV19', params); }
    catch (e1) {
      try { r = await callGas('searchArchiveCached', params); }
      catch (e2) { r = await callGas('searchArchive', params); }
    }
    $('drResults').innerHTML = r.rows.length ? r.rows.map(x => drRowHtml(x)).join('') : '<div class="note">Kayıt bulunamadı.</div>';
  } catch (err) { $('drResults').innerHTML = err.message; }
}
async function drRenderHistory() {
  if (!DRW.histTc && loadedEmployeeTc && val('company')) { DRW.histTc = loadedEmployeeTc; DRW.histCo = val('company'); DRW.histName = val('eName'); }
  if (!DRW.histTc) { $('drBody').innerHTML = '<div class="note">Önce bir çalışan sorgulayın veya Arşivden Geçmiş seçin.</div>'; return; }
  $('drBody').innerHTML = '<div class="note">Yükleniyor...</div>';
  try {
    let r;
    try { r = await callGas('getEmployeeHistoryV19', DRW.histCo, DRW.histTc); }
    catch (e) { r = await callGas('getEmployeeHistory', DRW.histCo, DRW.histTc); }
    $('drBody').innerHTML = '<p class="note"><b>'+escHtml(DRW.histName)+'</b> · '+r.rows.length+' kayıt</p>' + (r.rows.length ? r.rows.map(x => drRowHtml(x, true)).join('') : '<div class="note">Kayıt yok.</div>');
  } catch (err) { $('drBody').innerHTML = err.message; }
}
let queueCacheRows = [];
let queueFilterMode = 'all';

function calcPeriodicStatus(lastIso, hazardKey, opts) {
  opts = opts || {};
  if (opts.status === 'passive') return { cls: 'passive', text: 'Pasif / Ayrıldı', due: false, isUnder18: false, usedCustom: false };
  const age = calcAgeYearsClient(opts.birthDate);
  const isUnder18 = age !== null && age < 18;
  let stdNext = null;
  if (lastIso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(lastIso));
    if (m) {
      const ld = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
      const months = isUnder18 ? 6 : (hazardKey === 'cok' ? 12 : (hazardKey === 'az' ? 60 : 36));
      stdNext = addMonthsSafeClient(ld, months);
    }
  }
  let custNext = null;
  if (opts.customNextDate) {
    const cm = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(opts.customNextDate));
    if (cm) custNext = new Date(parseInt(cm[1], 10), parseInt(cm[2], 10) - 1, parseInt(cm[3], 10));
  }
  let chosen = null, usedCustom = false;
  if (custNext && (!stdNext || custNext.getTime() <= stdNext.getTime())) { chosen = custNext; usedCustom = true; }
  else if (stdNext) { chosen = stdNext; }

  if (!chosen) return { cls: 'none', text: 'Muayene Yok', due: true, isUnder18, usedCustom: false };
  const diffDays = Math.ceil((chosen.getTime() - Date.now()) / 86400000);
  const nextStr = formatDateTr(chosen.getFullYear() + '-' + pad2(chosen.getMonth() + 1) + '-' + pad2(chosen.getDate()));
  if (diffDays < 0) return { cls: 'over', text: 'Süresi Geçti (' + nextStr + ')', due: true, isUnder18, usedCustom };
  if (diffDays <= 60) return { cls: 'soon', text: diffDays + ' gün kaldı (' + nextStr + ')', due: true, isUnder18, usedCustom };
  return { cls: 'ok', text: 'Güncel (' + nextStr + ')', due: false, isUnder18, usedCustom };
}

function renderQueueList() {
  const cid = val('company');
  const hz = companyHazards[cid] || 'tehlikeli';
  const rows = queueCacheRows.map(x => ({ ...x, st: calcPeriodicStatus(x.lastDate, hz, x) }));
  const filtered = rows.filter(x => {
    if (queueFilterMode === 'due') return x.st.due && x.status !== 'passive';
    if (queueFilterMode === 'today') return x.doneToday;
    return true;
  });
  const dueCount = rows.filter(x => x.st.due && x.status !== 'passive').length;
  const todayCount = rows.filter(x => x.doneToday).length;

  let head = '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px;background:#f8fafc;padding:8px 10px;border-radius:8px;border:1px solid var(--border-soft)">' +
    '<span class="note" style="font-weight:700">Tehlike Sınıfı:</span>' +
    '<select style="width:auto;padding:4px 8px;font-size:12px" onchange="saveCompanyHazard(\''+escHtml(cid)+'\', this.value);invalidateDashboardCache();renderQueueList();">' +
    '<option value="az"'+(hz==='az'?' selected':'')+'>Az Tehlikeli (5 Yıl)</option>' +
    '<option value="tehlikeli"'+(hz==='tehlikeli'?' selected':'')+'>Tehlikeli (3 Yıl)</option>' +
    '<option value="cok"'+(hz==='cok'?' selected':'')+'>Çok Tehlikeli (1 Yıl)</option></select>' +
    '<label style="margin-left:auto;display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;cursor:pointer">' +
    '<input type="checkbox" style="width:auto;margin:0"'+(queueIncludePassive?' checked':'')+' onchange="queueIncludePassive=this.checked;drRenderQueue()"> Pasifleri Göster ('+queuePassiveCount+')</label></div>' +
    '<div class="q-filter-bar">' +
    '<button type="button" class="secondary'+(queueFilterMode==='all'?' on':'')+'" onclick="queueFilterMode=\'all\';renderQueueList()">Tümü ('+rows.length+')</button>' +
    '<button type="button" class="secondary'+(queueFilterMode==='due'?' on':'')+'" onclick="queueFilterMode=\'due\';renderQueueList()">⚠ Geçen/Yaklaşan ('+dueCount+')</button>' +
    '<button type="button" class="secondary'+(queueFilterMode==='today'?' on':'')+'" onclick="queueFilterMode=\'today\';renderQueueList()">✓ Bugün ('+todayCount+')</button>' +
    '<button type="button" class="success-btn" style="margin-left:auto;padding:5px 9px;font-size:11.5px" onclick="downloadQueueDueExcel()">📥 Süresi Dolacaklar Excel</button></div>';

  const listHtml = filtered.map(x =>
    '<div class="dr-row" style="cursor:pointer'+(x.status==='passive'?';opacity:0.65':'')+'" onclick="pickQueue(\''+escHtml(x.tc)+'\')">' +
    '<div class="t">'+escHtml(x.name) +
    '<span class="q-badge '+x.st.cls+'">'+escHtml(x.st.text)+'</span>' +
    (x.st.isUnder18 ? '<span class="q-badge u18">18 Yaş Altı (6 Ay)</span>' : '') +
    (x.st.usedCustom ? '<span class="q-badge cust">Özel Kontrol</span>' : '') +
    (x.doneToday?' <span style="color:var(--accent);font-size:11.5px">✓ Bugün</span>':'') + '</div>' +
    '<div class="s">'+escHtml([x.occupation, x.lastDate ? ('Son: ' + formatDateTr(x.lastDate)) : 'Kayıtlı muayene yok', x.riskNote ? ('Risk: ' + x.riskNote) : ''].filter(Boolean).join(' · '))+'</div></div>'
  ).join('') || '<div class="note">Bu filtrede personel bulunamadı.</div>';

  $('drBody').innerHTML = head + listHtml;
}

async function drRenderQueue() {
  const cid = val('company'); if (!cid) { $('drBody').innerHTML = '<div class="note">Önce işyeri seçiniz.</div>'; return; }
  $('drBody').innerHTML = '<div class="note">Yükleniyor...</div>';
  try {
    let r;
    try { r = await callGas('listCompanyQueue', cid, queueIncludePassive); }
    catch (e) { r = await callGas('listCompanyQueue', cid); }
    queueCacheRows = r.rows || [];
    queuePassiveCount = r.passiveCount || 0;
    renderQueueList();
  } catch (err) { $('drBody').innerHTML = err.message; }
}
function pickQueue(tc) { closeAllOverlays(); setMode('ek2'); $('tc').value = tc; quickFillLastTc = ''; searchEmployee(); $('tc').dispatchEvent(new Event('input')); }
async function drCopy(id, btn) {
  btn.disabled = true;
  try {
    const st = await callGas('getEK2MedicalRecord', id);
    quickFillData = { found: true, record: st.record };
    $('tc').value = st.record.employee.tc || '';
    closeAllOverlays(); setMode('ek2'); applyQuickFill();
  } catch (err) { btn.disabled = false; }
}
