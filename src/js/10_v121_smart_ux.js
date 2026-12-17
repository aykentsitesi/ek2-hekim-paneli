/* ===== v1.2.1: AKILLI ALAN HAFIZASI, VİTAL KIYAS, GERÇEK T.C. KONTROLÜ, KISAYOLLAR & ŞABLON DURUMU ===== */

/* 1. AKILLI OPERASYONEL ALAN HAFIZASI (v1.2.2 KVKK Güvenli — YALNIZCA KİŞİSEL/KLİNİK OLMAYAN KURUMSAL ALANLAR) */
const SMART_FIELD_HIST_KEY = 'ek2_ops_hist_v122';
const SMART_FIELD_MAX = 25;

// KVKK: Eski klinik öneri anahtarını sürüm geçişinde otomatik temizle
try { localStorage.removeItem('ek2_field_hist_v1'); } catch (e) {}

// Sadece hasta/tanı/ilaç/şikâyet İÇERMEYEN standart kurumsal alanlar (hastalar arası klinik veri sızıntısı %0)
const SMART_INPUT_IDS = [
  'eOccupation', 'department', 'eEducation', 'birthPlace',
  'rFacility', 'flOrg', 'kPlace', 'kTask', 'kHospital', 'sHospital'
];
const SMART_TEXTAREA_IDS = [];

function _loadFieldHistStore() {
  try { return JSON.parse(localStorage.getItem(SMART_FIELD_HIST_KEY) || '{}'); } catch (e) { return {}; }
}
function _saveFieldHistStore(store) {
  try { localStorage.setItem(SMART_FIELD_HIST_KEY, JSON.stringify(store)); } catch (e) {}
}

function recordSmartFieldValue(fieldId, rawVal) {
  const v = String(rawVal || '').trim();
  if (v.length < 3 || v.length > 260) return;
  if (!SMART_INPUT_IDS.includes(fieldId)) return; // Yalnızca izinli operasyonel alanlar
  if (/\d{11}/.test(v)) return; // T.C. benzeri sayıları kaydetme
  if (typeof detectKvkkTerms === 'function' && detectKvkkTerms(v).length) return; // Klinik/ilaç terimi varsa kaydetme
  const store = _loadFieldHistStore();
  const list = Array.isArray(store[fieldId]) ? store[fieldId] : [];
  const next = [v].concat(list.filter(x => x.toLocaleLowerCase('tr') !== v.toLocaleLowerCase('tr'))).slice(0, SMART_FIELD_MAX);
  store[fieldId] = next;
  _saveFieldHistStore(store);
  _refreshInputDatalist(fieldId, next);
}

function _refreshInputDatalist(fieldId, items) {
  const el = $(fieldId);
  if (!el || el.tagName !== 'INPUT') return;
  const dlId = 'dl_sf_' + fieldId;
  let dl = $(dlId);
  if (!dl) {
    dl = document.createElement('datalist');
    dl.id = dlId;
    document.body.appendChild(dl);
    el.setAttribute('list', dlId);
  }
  dl.innerHTML = (items || []).map(v => '<option value="' + escHtml(v) + '"></option>').join('');
}

function _attachTextareaHistBar(fieldId) {
  const ta = $(fieldId);
  if (!ta || ta.dataset.sfReady) return;
  ta.dataset.sfReady = '1';
  const bar = document.createElement('div');
  bar.className = 'hist-chip-bar';
  bar.id = 'sfbar_' + fieldId;
  ta.insertAdjacentElement('afterend', bar);

  const renderBar = () => {
    const store = _loadFieldHistStore();
    const list = Array.isArray(store[fieldId]) ? store[fieldId] : [];
    const q = ta.value.trim().toLocaleLowerCase('tr');
    const filtered = list.filter(x => !q || x.toLocaleLowerCase('tr').includes(q)).slice(0, 6);
    if (!filtered.length) { bar.classList.remove('open'); return; }
    bar.innerHTML = '<span class="note" style="font-size:10.5px;align-self:center">Önceki:</span>' +
      filtered.map((item, idx) =>
        '<button type="button" class="hist-chip" data-i="' + idx + '" title="' + escHtml(item) + '">' + escHtml(item) + '</button>'
      ).join('');
    bar.querySelectorAll('.hist-chip').forEach(btn => {
      btn.onmousedown = e => {
        e.preventDefault();
        ta.value = filtered[Number(btn.dataset.i)];
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        bar.classList.remove('open');
      };
    });
    bar.classList.add('open');
  };

  ta.addEventListener('focus', renderBar);
  ta.addEventListener('input', renderBar);
  ta.addEventListener('blur', () => {
    setTimeout(() => bar.classList.remove('open'), 160);
    if (ta.value.trim().length >= 3) recordSmartFieldValue(fieldId, ta.value);
  });
}

function initSmartFieldMemory() {
  const store = _loadFieldHistStore();
  SMART_INPUT_IDS.forEach(id => {
    const el = $(id);
    if (!el || el.dataset.sfReady) return;
    el.dataset.sfReady = '1';
    if (Array.isArray(store[id]) && store[id].length) _refreshInputDatalist(id, store[id]);
    el.addEventListener('blur', () => { if (el.value.trim().length >= 3) recordSmartFieldValue(id, el.value); });
  });
  SMART_TEXTAREA_IDS.forEach(id => _attachTextareaHistBar(id));
}

function clearSmartFieldMemory() {
  try { localStorage.removeItem(SMART_FIELD_HIST_KEY); } catch (e) {}
  SMART_INPUT_IDS.forEach(id => _refreshInputDatalist(id, []));
  document.querySelectorAll('.hist-chip-bar').forEach(b => { b.innerHTML = ''; b.classList.remove('open'); });
  showToast('✓ Tüm kutucuk öneri hafızası temizlendi.', 'success');
}

/* 2. ÖNCEKİ MUAYENE İLE CANLI VİTAL & KİLO KIYASLAMA ŞERİDİ */
function renderPrevVitalStrip() {
  const host = $('prevVitalStrip');
  if (!host) return;
  const ref = window._prevExamVitalRef;
  if (!ref || (!ref.bpSys && !ref.weight && !ref.pulse)) {
    host.classList.remove('show');
    host.innerHTML = '';
    return;
  }
  const parts = [];
  if (ref.bpSys || ref.bpDia) parts.push('TA ' + (ref.bpSys || '–') + '/' + (ref.bpDia || '–'));
  if (ref.pulse) parts.push('Nb ' + ref.pulse);
  if (ref.weight) parts.push(ref.weight + ' kg');
  if (ref.bmi) parts.push('BKİ ' + ref.bmi);

  let deltaHtml = '';
  const curW = parseFloat(val('examWeight')), prevW = parseFloat(ref.weight);
  if (curW > 0 && prevW > 0) {
    const diff = +(curW - prevW).toFixed(1);
    if (Math.abs(diff) >= 0.5) {
      deltaHtml += ' <span class="prev-vital-delta ' + (diff > 0 ? 'up' : 'down') + '">' + (diff > 0 ? '+' : '') + diff + ' kg</span>';
    }
  }
  const curSys = parseFloat(val('examBpSys')), prevSys = parseFloat(ref.bpSys);
  if (curSys > 0 && prevSys > 0 && Math.abs(curSys - prevSys) >= 15) {
    const dSys = Math.round(curSys - prevSys);
    deltaHtml += ' <span class="prev-vital-delta ' + (dSys > 0 ? 'up' : 'down') + '">TA ' + (dSys > 0 ? '+' : '') + dSys + ' mmHg</span>';
  }

  host.innerHTML = '<span>📊 <b>Önceki Muayene' + (ref.examDate ? (' (' + formatDateTr(ref.examDate) + ')') : '') + ':</b> ' +
    escHtml(parts.join(' · ')) + '</span>' + deltaHtml;
  host.classList.add('show');
}

/* 3. GERÇEK TÜRKİYE T.C. KİMLİK NO ALGORİTMA DOĞRULAMASI (Yabancı / 99xxx istisnasıyla) */
function isValidTurkishTc(tcStr) {
  const s = String(tcStr || '').trim();
  if (!/^[1-9]\d{10}$/.test(s)) return false;
  if (s.startsWith('99')) return true; // Yabancı kimlik no (99 ile başlayanlar) geçerli kabul edilir
  const d = s.split('').map(Number);
  const oddSum = d[0] + d[2] + d[4] + d[6] + d[8];
  const evenSum = d[1] + d[3] + d[5] + d[7];
  const d10 = (((oddSum * 7) - evenSum) % 10 + 10) % 10;
  const d11 = (d.slice(0, 10).reduce((a, b) => a + b, 0)) % 10;
  return d[9] === d10 && d[10] === d11;
}

(function hookTcAndDuplicateSafety() {
  const tcInput = $('tc');
  if (tcInput) {
    tcInput.addEventListener('blur', () => {
      const v = val('tc');
      if (/^\d{11}$/.test(v) && !isValidTurkishTc(v)) {
        showToast('⚠️ T.C. Kimlik No kontrol hanesi standart algoritmaya uymuyor — yazım hatası olabilir (yine de devam edebilirsiniz).', 'warn');
      }
    });
  }

  const origSavePdf = window.saveAndGeneratePdf;
  if (typeof origSavePdf === 'function') {
    window.saveAndGeneratePdf = async function() {
      const cid = val('company'), tc = val('tc'), dt = val('examDate');
      if (cid && /^\d{11}$/.test(tc) && dt && !lastSavedEK2ReportId) {
        try {
          const dup = await callGas('checkSameDayDuplicate', cid, tc, dt, 'ek2');
          if (dup && dup.duplicate) {
            if (!confirm('⚠️ Aynı gün mükerrer kayıt uyarısı: ' + dup.detail + '. Yine de yeni bir EK-2 muayenesi oluşturmak istiyor musunuz?')) return;
          }
        } catch (e) {}
      }
      return origSavePdf.apply(this, arguments);
    };
  }

  const origPolkSave = window.polkSave;
  if (typeof origPolkSave === 'function') {
    window.polkSave = async function() {
      const cid = val('pCompany'), tc = val('pTc'), dt = val('pDate');
      if (cid && /^\d{11}$/.test(tc) && dt) {
        try {
          const dup = await callGas('checkSameDayDuplicate', cid, tc, dt, 'polk');
          if (dup && dup.duplicate) {
            if (!confirm('⚠️ Bu çalışan için bugün zaten poliklinik kaydı var (' + dup.detail + '). İkinci bir başvuru olarak kaydedilsin mi?')) return;
          }
        } catch (e) {}
      }
      return origPolkSave.apply(this, arguments);
    };
  }
})();

/* 4. ŞABLON DURUMU SESSİZ KONTROLÜ */
function renderTemplateStatusNotice(st) {
  const bar = $('tplWarnBar'), txt = $('tplWarnText');
  if (!bar || !txt || !st) return;
  const missing = [];
  if (!st.ek2) missing.push('EK-2');
  if (!st.ek3) missing.push('EK-3');
  if (!st.donus) missing.push('İşe Dönüş');
  if (!st.forklift) missing.push('Forklift');
  if (missing.length) {
    txt.textContent = '⚠️ Eksik PDF Şablonu (' + missing.join(', ') + '): İlgili boş PDF şablonlarını 02_PDF_SABLONLARI klasörüne eklemeniz gerekir.';
    bar.classList.add('show');
  } else {
    bar.classList.remove('show');
  }
}

/* 5. HEKİM KLAVYE KISAYOLLARI (F2: Kişi Ara, Ctrl+S: Kaydet, Alt+1..8: Modüller) */
document.addEventListener('keydown', e => {
  // F2 -> Aktif modüldeki kişi arama kutusuna odaklan
  if (e.key === 'F2') {
    e.preventDefault();
    const map = { viewEk2:'tc', viewEk3:'e3Tc', viewRet:'rTc', viewFl:'flTc', viewPolk:'pTc', viewKaza:'kTc', viewSevk:'sTc' };
    const act = document.querySelector('.mode-view.active');
    const targetId = act ? map[act.id] : 'tc';
    const inp = $(targetId);
    if (inp) { inp.focus(); inp.select(); }
    return;
  }
  // Ctrl+S -> Aktif ekranda kaydet
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 's') {
    e.preventDefault();
    const act = document.querySelector('.mode-view.active');
    if (!act) return;
    if (act.id === 'viewEk2') saveCurrentEK2MedicalRecord();
    else if (act.id === 'viewPolk') polkSave();
    else if (act.id === 'viewEk3') e3Save();
    else if (act.id === 'viewRet') retSave();
    else if (act.id === 'viewFl') flSave();
    else if (act.id === 'viewKaza') kazaSave();
    else if (act.id === 'viewSevk') sevkSave();
    return;
  }
  // Alt+1..8 -> Modüller arası hızlı geçiş
  if (e.altKey && !e.ctrlKey && !e.metaKey && /^[1-8]$/.test(e.key)) {
    const modes = ['dash', 'ek2', 'ek3', 'ret', 'fl', 'polk', 'kaza', 'sevk'];
    const m = modes[Number(e.key) - 1];
    if (m) { e.preventDefault(); setMode(m); }
  }
});

window.addEventListener('DOMContentLoaded', () => {
  initSmartFieldMemory();
});
