const TILE_KEYS = ['proj','about','kit','tq','burn','cpr','quiz'];
const COMPARTMENT_KEYS = ['red','yellow','blue','green'];
const CONTENT_STORAGE_KEY = 'moodle-course-content-v1';
const COURSE_GOAL = 'Обеспечение гражданского населения прифронтовых районов базовыми наборами первой помощи, объём — 10 наборов.';
const visitedTiles = new Set(MoodleShell.getState().visitedTiles);
const visitedCompartments = new Set(MoodleShell.getState().visitedCompartments);

const COMPS = {
  red: {
    title: "ОТСЕК 1. Красный: сильное кровотечение",
    items: ["Жгут-турникет CAT","Гемостатическая салфетка","Перевязочный пакет индивидуальный (ППИ)","Стерильные марлевые салфетки (10 шт)","Бинт марлевый стерильный 7×14 см","Ножницы атравматичные"],
    steps: [
      "Наденьте перчатки и разрежьте одежду ножницами, чтобы увидеть источник крови.",
      "Сильно прижмите рану стерильной салфеткой — не ослабляйте давление.",
      "При глубокой ране конечности выполните тампонаду гемостатической салфеткой.",
      "Наложите жгут CAT выше раны (не на сустав) до полной остановки крови.",
      "Зафиксируйте точное время наложения жгута и вызовите 112."
    ],
    warn: "НЕ тампонируйте грудь, живот, глаз, полость черепа! Не снимайте и не ослабляйте жгут самостоятельно!"
  },
  yellow: {
    title: "ОТСЕК 2. Жёлтый: раны и ожоги",
    items: ["Антисептик (хлоргексидин)","Нитриловые перчатки (1 пара)","Ожоговая повязка","Спасательное одеяло","Ирригатор для промывания ран 12 мл","Пластырь бактерицидный (набор)"],
    steps: [
      "Небольшая рана: наденьте перчатки и промойте рану водой или физраствором.",
      "Обработайте хлоргексидином только кожу ВОКРУГ раны, закройте повязкой/пластырем.",
      "Ожог: уберите источник тепла и снимите украшения рядом с зоной ожога.",
      "Охлаждайте ожог прохладной проточной водой ровно 20 минут.",
      "Свободно накройте стерильной или ожоговой повязкой."
    ],
    warn: "Не лейте антисептики в глубокую рану. На ожог — БЕЗ льда, масла и крема; не вскрывайте пузыри!"
  },
  blue: {
    title: "ОТСЕК 3. Синий: иммобилизация и ушибы",
    items: ["Шина Крамера","Эластичный бинт","Шейный воротник (шина Шанца)","Холодовой пакет"],
    steps: [
      "Перелом/вывих: не двигайте конечность, при наличии раны накройте её салфеткой.",
      "Подложите мягкую ткань под шину, зафиксируйте шиной Крамера и бинтом.",
      "Проверьте цвет, температуру и чувствительность пальцев до и после бинтования.",
      "Травма шеи/спины: не двигайте, держите голову; воротник Шанца — только обученным.",
      "Ушиб/растяжение: покой, холод через ткань на 15 минут, нетугой эластичный бинт."
    ],
    warn: "НЕ вправляйте кости и не бинтуйте туго! Если пальцы побледнели или онемели — ослабьте бинт!"
  },
  green: {
    title: "ОТСЕК 4. Зелёный: оснащение и 112",
    items: ["Фонарик налобный (с батарейками)","Свисток сигнальный","Блокнот и карандаш","Булавки английские (набор 10 шт)","Прочная тактическая сумка с маркировкой"],
    steps: [
      "Позвоните 112 и сразу включите громкую связь, чтобы руки оставались свободны.",
      "Постоянно следите за сознанием и нормальным дыханием пострадавшего.",
      "Укройте пострадавшего спасательным одеялом для защиты от переохлаждения.",
      "Запишите в блокнот время наложения жгута, состояние и все выполненные действия."
    ],
    warn: "Если человек не дышит — немедленно начинайте СЛР! Не оставляйте пострадавшего одного!"
  }
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function normalizeContent(raw) {
  const compartments = {};
  COMPARTMENT_KEYS.forEach(key => {
    const source = raw?.compartments?.[key] || COMPS[key];
    compartments[key] = {
      title: typeof source.title === 'string' ? source.title : COMPS[key].title,
      items: Array.isArray(source.items) ? source.items.filter(item => typeof item === 'string') : [...COMPS[key].items],
      steps: Array.isArray(source.steps) ? source.steps.filter(step => typeof step === 'string') : [...COMPS[key].steps],
      warn: typeof source.warn === 'string' ? source.warn : COMPS[key].warn
    };
  });
  return {
    goal: typeof raw?.goal === 'string' && raw.goal.trim() ? raw.goal.trim() : COURSE_GOAL,
    compartments
  };
}

function readContent() {
  try {
    const stored = localStorage.getItem(CONTENT_STORAGE_KEY);
    return stored ? normalizeContent(JSON.parse(stored)) : normalizeContent({});
  } catch (error) {
    console.error('Не удалось загрузить локальный текст курса.', error);
    return normalizeContent({});
  }
}

let contentConfig = readContent();

let tqSec = 0, tqTimer = null, tqFixed = '—';
let burnRem = 1200, burnTimer = null;
let coldRem = 900, coldTimer = null;
let cprBpm = 110, cprTimer = null, cprCount = 0, audioCtx = null;
let qAnswers = {}, qFlags = {}, qSubmitted = false, qStartTime = null, qEndTime = null;

function toggleDarkMode() {
  const isDark = document.body.getAttribute('data-bs-theme') === 'dark';
  document.body.setAttribute('data-bs-theme', isDark ? 'light' : 'dark');
  document.getElementById('dark-toggle').textContent = isDark ? '🌙 Тёмная тема' : '☀️ Светлая тема';
}
function toggleDrawer(id) { document.getElementById(id).classList.toggle('closed'); }
function toggleRightDrawer() {
  const el = document.getElementById('drawer-right');
  if (window.innerWidth <= 1120) el.classList.toggle('mobile-open');
  else el.classList.toggle('closed');
}
function switchTab(tab) {
  document.querySelectorAll('.sec-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + tab));
}

function updateProgressUI() {
  const bar = document.getElementById('cp-bar');
  if (!bar) return;
  bar.innerHTML = TILE_KEYS.map(k => `<div class="cp-cell ${visitedTiles.has(k) ? 'completed' : ''}" title="${escapeHtml(k)}"></div>`).join('');
  const pct = Math.round((visitedTiles.size / TILE_KEYS.length) * 100);
  document.getElementById('cp-label').textContent = `Разделы: ${visitedTiles.size} из ${TILE_KEYS.length} · Отсеки: ${visitedCompartments.size} из ${COMPARTMENT_KEYS.length}`;
  document.getElementById('overall-pct-text').textContent = pct + '%';
  document.getElementById('overall-circle').setAttribute('stroke-dashoffset', (100.5 * (1 - pct / 100)).toFixed(1));
}

function renderCompartment(key) {
  const compartment = contentConfig.compartments[key];
  if (!compartment) return;
  const names = { red: 'Красный', yellow: 'Жёлтый', blue: 'Синий', green: 'Зелёный' };
  const quickLinks = {
    red: [['tq', 'Таймер жгута CAT и чек-лист 112']],
    yellow: [['burn', 'Таймер ожога (20 мин)']],
    blue: [['burn', 'Таймер холода (15 мин)']],
    green: [['tq', 'Чек-лист вызова 112'], ['cpr', 'Алгоритм СЛР']]
  };
  document.querySelectorAll('.compartment-tab').forEach(button => {
    button.classList.toggle('active', button.dataset.compartment === key);
    button.setAttribute('aria-selected', String(button.dataset.compartment === key));
  });
  document.getElementById('compartment-content').innerHTML = `
    <div class="detail-grid">
      <div>
        <h3>Состав отсека</h3>
        <ul class="pill-list">${compartment.items.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
        <div class="quick-links"><h3>Быстрые ссылки</h3>${quickLinks[key].map(([tile, label]) => `<button type="button" class="btn btn-light" onclick="openTile('${tile}')">${label}</button>`).join('')}</div>
      </div>
      <div>
        <h3>Шаги</h3>
        <ol class="steps-list">${compartment.steps.map((step, index) => `<li><span class="step-num">${index + 1}</span><span>${escapeHtml(step)}</span></li>`).join('')}</ol>
        <div class="alert-box"><b>Запреты и важные ограничения</b><br>${escapeHtml(compartment.warn)}</div>
      </div>
    </div>`;
  visitedCompartments.add(key);
  MoodleShell.markCompartmentVisited(key);
}

function openTile(key) {
  if (key === 'quiz') { window.location.href = 'quiz.html'; return; }
  if (key === 'about') { window.location.href = 'about.html'; return; }
  visitedTiles.add(key);
  MoodleShell.markVisited(key);
  document.querySelectorAll('li.tile').forEach(t => {
    t.classList.toggle('active', t.dataset.tile === key);
    if (visitedTiles.has(t.dataset.tile)) t.classList.add('completed');
  });
  updateProgressUI();

  const panel = document.getElementById('tile-panel');
  const titleEl = document.getElementById('panel-title');
  const bodyEl = document.getElementById('panel-body');

  if (key === 'kit') {
    titleEl.textContent = 'Отсеки набора (1–4)';
    bodyEl.innerHTML = `<div class="compartment-tabs" role="tablist" aria-label="Отсеки набора">${COMPARTMENT_KEYS.map(compartment => `<button type="button" class="compartment-tab" role="tab" data-compartment="${compartment}" aria-selected="false">${{ red: 'Красный', yellow: 'Жёлтый', blue: 'Синий', green: 'Зелёный' }[compartment]}</button>`).join('')}</div><div id="compartment-content"></div>`;
    bodyEl.querySelectorAll('.compartment-tab').forEach(button =>
      button.addEventListener('click', () => renderCompartment(button.dataset.compartment))
    );
    renderCompartment('red');
  } else if (COMPS[key]) {
    titleEl.textContent = contentConfig.compartments[key].title;
    bodyEl.innerHTML = `<div class="detail-grid"><div><h3>Состав отсека</h3><ul class="pill-list">${contentConfig.compartments[key].items.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul></div><div><h3>Шаги</h3><ol class="steps-list">${contentConfig.compartments[key].steps.map((step, index) => `<li><span class="step-num">${index + 1}</span><span>${escapeHtml(step)}</span></li>`).join('')}</ol><div class="alert-box">${escapeHtml(contentConfig.compartments[key].warn)}</div></div></div>`;
    visitedCompartments.add(key);
    MoodleShell.markCompartmentVisited(key);
  } else if (key === 'tq') {
    titleEl.textContent = 'Таймер жгута CAT и чек-лист 112';
    bodyEl.innerHTML = `<div class="detail-grid"><div><h3>Таймер наложения жгута CAT</h3><p style="text-align:center;font-size:13px;color:var(--text-muted);" id="tq-fixed-time">Время фиксации: ${tqFixed}</p><div class="timer-display ${tqSec>=3600?'alert':''}" id="tq-display">${fmtHMS(tqSec)}</div><div class="btn-row"><button class="btn btn-red" onclick="tqStart()">Старт</button><button class="btn btn-light" onclick="tqPause()">Пауза</button><button class="btn btn-light" onclick="tqReset()">Сброс</button></div></div><div><h3>Чек-лист звонка 112</h3><ul class="checklist"><li><label><input type="checkbox" onchange="this.closest('label').classList.toggle('done',this.checked)"><span>1. Точный адрес / ориентиры</span></label></li><li><label><input type="checkbox" onchange="this.closest('label').classList.toggle('done',this.checked)"><span>2. Что произошло</span></label></li><li><label><input type="checkbox" onchange="this.closest('label').classList.toggle('done',this.checked)"><span>3. Количество пострадавших</span></label></li><li><label><input type="checkbox" onchange="this.closest('label').classList.toggle('done',this.checked)"><span>4. Сознание и дыхание</span></label></li><li><label><input type="checkbox" onchange="this.closest('label').classList.toggle('done',this.checked)"><span>5. Что сделано (жгут CAT — время!)</span></label></li></ul></div></div>`;
  } else if (key === 'burn') {
    titleEl.textContent = 'Таймеры: ожог (20 мин) и холод (15 мин)';
    bodyEl.innerHTML = `<div class="detail-grid"><div><h3>Охлаждение ожога (20 мин)</h3><div class="timer-display" id="burn-display">${fmtMS(burnRem)}</div><div class="btn-row"><button class="btn btn-olive" onclick="burnStart()">Старт 20:00</button><button class="btn btn-light" onclick="burnPause()">Пауза</button><button class="btn btn-light" onclick="burnReset()">Сброс</button></div></div><div><h3>Холодовой пакет (15 мин)</h3><div class="timer-display" id="cold-display">${fmtMS(coldRem)}</div><div class="btn-row"><button class="btn btn-olive" onclick="coldStart()">Старт 15:00</button><button class="btn btn-light" onclick="coldPause()">Пауза</button><button class="btn btn-light" onclick="coldReset()">Сброс</button></div></div></div>`;
  } else if (key === 'cpr') {
    titleEl.textContent = 'СЛР: алгоритм и метроном';
    bodyEl.innerHTML = `<div class="detail-grid"><div class="cpr-wrap"><div class="cpr-circle" id="cpr-circle"><span id="cpr-count">${cprCount}</span><small>из 30</small></div><p style="margin-top:8px;font-size:13px;" id="cpr-phase">Ритм ${cprBpm} уд/мин</p><div class="btn-row"><button class="btn btn-olive" onclick="cprStart(110)">Старт</button><button class="btn btn-light" onclick="cprStop()">Стоп</button><button class="btn btn-light" onclick="cprReset()">Сброс</button></div><div class="btn-row"><button class="btn btn-light" onclick="cprSetBpm(100)">100/мин</button><button class="btn btn-light" onclick="cprSetBpm(110)">110/мин</button><button class="btn btn-light" onclick="cprSetBpm(120)">120/мин</button><label style="font-size:13px;display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" id="cpr-sound" checked> Звук</label></div></div><div><div class="cpr-steps"><div class="cpr-step"><b>1. Проверьте</b>Сознание и дыхание</div><div class="cpr-step"><b>2. Вызовите 112</b>На громкой связи</div><div class="cpr-step"><b>3. 30 нажатий</b>Глубина 5–6 см</div><div class="cpr-step"><b>4. 2 вдоха / АНД</b>Или только нажатия</div></div></div></div>`;
  } else if (key === 'proj') {
    titleEl.textContent = 'Паспорт проекта: Гант и RACI';
    bodyEl.innerHTML = `<p>Проект предусматривает комплектацию и передачу 10 базовых наборов. План работ: 06.10.26–16.11.26.</p><a class="btn btn-olive" href="overview.html">Открыть паспорт проекта</a>`;
  }

  panel.classList.add('open');
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeTile() { document.getElementById('tile-panel').classList.remove('open'); }
function switchSubTab(id, btn) {
  const b = btn.closest('#panel-body');
  b.querySelectorAll('.sub-tab-btn').forEach(x => x.classList.remove('active'));
  btn.classList.add('active');
  b.querySelectorAll('.sub-panel').forEach(x => x.classList.remove('active'));
  document.getElementById('sp-' + id).classList.add('active');
}

function fmtHMS(s) { return [Math.floor(s/3600), Math.floor((s%3600)/60), s%60].map(v => String(v).padStart(2,'0')).join(':'); }
function fmtMS(s) { return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`; }

function tqStart() {
  if (tqTimer) return;
  MoodleShell.recordTimerStart('cat');
  if (tqSec === 0) { const n = new Date(); tqFixed = `${String(n.getHours()).padStart(2,'0')}:${String(n.getMinutes()).padStart(2,'0')}`; const ft = document.getElementById('tq-fixed-time'); if (ft) ft.textContent = `Время фиксации: ${tqFixed}`; }
  tqTimer = setInterval(() => { tqSec++; const el = document.getElementById('tq-display'); if (el) { el.textContent = fmtHMS(tqSec); if (tqSec >= 3600) el.classList.add('alert'); } }, 1000);
}
function tqPause() { clearInterval(tqTimer); tqTimer = null; }
function tqReset() { tqPause(); tqSec = 0; tqFixed = '—'; const el = document.getElementById('tq-display'); if (el) { el.textContent = '00:00:00'; el.classList.remove('alert'); } }

function burnStart() { if (!burnTimer) { MoodleShell.recordTimerStart('burn'); burnTimer = setInterval(() => { if (burnRem > 0) { burnRem--; const el = document.getElementById('burn-display'); if (el) el.textContent = fmtMS(burnRem); } else burnPause(); }, 1000); } }
function burnPause() { clearInterval(burnTimer); burnTimer = null; }
function burnReset() { burnPause(); burnRem = 1200; const el = document.getElementById('burn-display'); if (el) el.textContent = fmtMS(burnRem); }

function coldStart() { if (!coldTimer) { MoodleShell.recordTimerStart('cold'); coldTimer = setInterval(() => { if (coldRem > 0) { coldRem--; const el = document.getElementById('cold-display'); if (el) el.textContent = fmtMS(coldRem); } else coldPause(); }, 1000); } }
function coldPause() { clearInterval(coldTimer); coldTimer = null; }
function coldReset() { coldPause(); coldRem = 900; const el = document.getElementById('cold-display'); if (el) el.textContent = fmtMS(coldRem); }

function playBeep(freq = 880) {
  const snd = document.getElementById('cpr-sound'); if (snd && !snd.checked) return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = 'sine'; o.frequency.value = freq; g.gain.value = 0.08;
  o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.06);
}
function cprTick() {
  cprCount = (cprCount % 30) + 1;
  const cnt = document.getElementById('cpr-count'), cir = document.getElementById('cpr-circle');
  if (cnt) cnt.textContent = cprCount;
  if (cir) { cir.classList.add('beat'); setTimeout(() => cir.classList.remove('beat'), 90); }
  playBeep(cprCount === 30 ? 520 : 880);
}
function cprStart(bpm) { if (!cprTimer) MoodleShell.recordTimerStart('cpr'); if (bpm) cprBpm = bpm; cprStop(); cprTick(); cprTimer = setInterval(cprTick, Math.round(60000 / cprBpm)); }
function cprSetBpm(bpm) { cprBpm = bpm; if (cprTimer) cprStart(bpm); }
function cprStop() { clearInterval(cprTimer); cprTimer = null; }
function cprReset() { cprStop(); cprCount = 0; const cnt = document.getElementById('cpr-count'); if (cnt) cnt.textContent = '0'; }

function renderAdminForm() {
  document.getElementById('admin-goal').value = contentConfig.goal;
  document.getElementById('admin-compartments').innerHTML = COMPARTMENT_KEYS.map(key => {
    const compartment = contentConfig.compartments[key];
    return `<fieldset class="admin-compartment">
      <legend>${escapeHtml(compartment.title)}</legend>
      <label class="admin-field">Название<textarea rows="2" data-admin="${key}-title">${escapeHtml(compartment.title)}</textarea></label>
      <label class="admin-field">Состав (по одному пункту на строку)<textarea rows="4" data-admin="${key}-items">${escapeHtml(compartment.items.join('\n'))}</textarea></label>
      <label class="admin-field">Шаги (по одному пункту на строку)<textarea rows="5" data-admin="${key}-steps">${escapeHtml(compartment.steps.join('\n'))}</textarea></label>
      <label class="admin-field">Запреты и ограничения<textarea rows="3" data-admin="${key}-warn">${escapeHtml(compartment.warn)}</textarea></label>
    </fieldset>`;
  }).join('');
}

function contentFromAdminForm() {
  const compartments = {};
  COMPARTMENT_KEYS.forEach(key => {
    const read = field => document.querySelector(`[data-admin="${key}-${field}"]`).value.trim();
    compartments[key] = {
      title: read('title'),
      items: read('items').split('\n').map(item => item.trim()).filter(Boolean),
      steps: read('steps').split('\n').map(step => step.trim()).filter(Boolean),
      warn: read('warn')
    };
  });
  return normalizeContent({ goal: document.getElementById('admin-goal').value, compartments });
}

function validateImportedContent(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).some(key => !['version', 'goal', 'compartments'].includes(key)) ||
      data.version !== 1 || typeof data.goal !== 'string' ||
      !data.compartments || typeof data.compartments !== 'object' || Array.isArray(data.compartments)) {
    throw new Error('JSON должен содержать только version, goal и compartments.');
  }
  const compartments = {};
  COMPARTMENT_KEYS.forEach(key => {
    const item = data.compartments[key];
    if (!item || typeof item !== 'object' || Array.isArray(item) ||
        Object.keys(item).some(field => !['title', 'items', 'steps', 'warn'].includes(field)) ||
        typeof item.title !== 'string' || typeof item.warn !== 'string' ||
        !Array.isArray(item.items) || !item.items.every(value => typeof value === 'string') ||
        !Array.isArray(item.steps) || !item.steps.every(value => typeof value === 'string')) {
      throw new Error(`Некорректные данные отсека «${key}».`);
    }
    compartments[key] = { title: item.title, items: item.items, steps: item.steps, warn: item.warn };
  });
  if (Object.keys(data.compartments).some(key => !COMPARTMENT_KEYS.includes(key))) {
    throw new Error('JSON содержит неизвестные разделы.');
  }
  return normalizeContent({ goal: data.goal, compartments });
}

function switchAdminTab(tab) {
  const tabs = {
    content: 'admin-content',
    stats: 'admin-stats',
    photos: 'admin-photos',
    site: 'admin-site'
  };
  Object.entries(tabs).forEach(([name, prefix]) => {
    document.getElementById(prefix + '-tab').classList.toggle('active', tab === name);
    document.getElementById(prefix + '-tab').setAttribute('aria-selected', String(tab === name));
    document.getElementById(prefix + '-panel').hidden = tab !== name;
  });
  if (tab === 'stats') MoodleShell.renderStatistics();
}

function exportStatistics() {
  const state = MoodleShell.getState();
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    level: 1 + Math.floor(state.xp / 100),
    xp: state.xp,
    statistics: MoodleShell.getStatistics()
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'pervaya-pomoshch-statistics.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function applyContent(nextContent) {
  contentConfig = nextContent;
  try {
    localStorage.setItem(CONTENT_STORAGE_KEY, JSON.stringify(contentConfig));
  } catch (error) {
    console.error('Не удалось сохранить локальный текст курса.', error);
    throw new Error('Не удалось сохранить данные в localStorage.');
  }
  document.getElementById('project-goal-text').textContent = contentConfig.goal;
  const activeTab = document.querySelector('.compartment-tab.active');
  if (activeTab) renderCompartment(activeTab.dataset.compartment);
}

function setAdminStatus(message, isError = false) {
  const status = document.getElementById('admin-status');
  status.textContent = message;
  status.classList.toggle('admin-error', isError);
}

function openAdmin() {
  if (!MoodleShell.isAdminAuthenticated()) {
    document.getElementById('admin-login-dialog').showModal();
    return;
  }
  renderAdminForm();
  setAdminStatus('');
  switchAdminTab('content');
  document.getElementById('admin-dialog').showModal();
}

function exportAdminData() {
  const payload = {
    version: 1,
    goal: contentConfig.goal,
    compartments: Object.fromEntries(COMPARTMENT_KEYS.map(key => {
      const { title, items, steps, warn } = contentConfig.compartments[key];
      return [key, { title, items, steps, warn }];
    }))
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'pervaya-pomoshch-project.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function resetDemoData() {
  if (!window.confirm('Сбросить цель, тексты отсеков, прогресс и попытку теста?')) return;
  try {
    localStorage.removeItem(CONTENT_STORAGE_KEY);
    MoodleShell.updateState({
      visitedTiles: [],
      visitedCompartments: [],
      quizAttempt: null,
      quizResult: null,
      xp: 0,
      xpAwardedTiles: [],
      quizXpAwarded: false,
      quizXpAwardedAttempts: []
    });
    window.location.reload();
  } catch (error) {
    console.error('Не удалось сбросить локальные демо-данные.', error);
    setAdminStatus('Не удалось сбросить данные.', true);
  }
}

function bindAdmin() {
  document.getElementById('project-goal-text').textContent = contentConfig.goal;
  window.addEventListener('sgc-site-content-loaded', event => {
    if (event.detail?.project) {
      contentConfig = normalizeContent(event.detail.project);
      document.getElementById('project-goal-text').textContent = contentConfig.goal;
      const activeTab = document.querySelector('.compartment-tab.active');
      if (activeTab) renderCompartment(activeTab.dataset.compartment);
      renderAdminForm();
    }
  });
  const adminOpen = document.getElementById('admin-open');
  const maintenanceEnabled = document.getElementById('admin-maintenance-enabled');
  const maintenanceMessage = document.getElementById('admin-maintenance-message');
  const maintenanceStatus = document.getElementById('admin-maintenance-status');
  let maintenanceFormDirty = false;
  const renderMaintenanceControls = updateFields => {
    const state = window.SGCMaintenance?.getState();
    if (!state) return;
    if (updateFields) {
      maintenanceEnabled.checked = state.enabled;
      maintenanceMessage.value = state.message;
    }
    maintenanceStatus.textContent = state.enabled ? 'Сайт закрыт для посетителей.' : 'Сайт открыт для посетителей.';
    maintenanceStatus.classList.remove('admin-error');
  };
  maintenanceEnabled.addEventListener('change', () => { maintenanceFormDirty = true; });
  maintenanceMessage.addEventListener('input', () => { maintenanceFormDirty = true; });
  document.getElementById('admin-maintenance-save').addEventListener('click', async () => {
    maintenanceStatus.textContent = 'Сохраняю…';
    maintenanceStatus.classList.remove('admin-error');
    try {
      await MoodleShell.setSiteMaintenance(maintenanceEnabled.checked, maintenanceMessage.value);
      maintenanceFormDirty = false;
      renderMaintenanceControls(true);
    } catch (error) {
      console.error('Не удалось изменить режим обслуживания.', error);
      maintenanceStatus.textContent = error.message;
      maintenanceStatus.classList.add('admin-error');
    }
  });
  window.addEventListener('sgc-maintenance-status', () => {
    renderMaintenanceControls(!maintenanceFormDirty);
  });
  window.addEventListener('sgc-maintenance-error', event => {
    maintenanceStatus.textContent = 'Настройка не загружена. Выполните supabase/maintenance-mode.sql в Supabase.';
    maintenanceStatus.classList.add('admin-error');
    console.error('Не удалось загрузить настройки доступности сайта.', event.detail);
  });
  window.addEventListener('moodle-admin-auth', event => {
    if (event.detail.authenticated) renderMaintenanceControls(!maintenanceFormDirty);
  });
  renderMaintenanceControls(true);
  const setAdminButtonVisibility = authenticated => {
    adminOpen.hidden = !authenticated;
    adminOpen.style.display = authenticated ? '' : 'none';
    if (!authenticated) document.getElementById('admin-dialog').close();
  };
  setAdminButtonVisibility(MoodleShell.isAdminAuthenticated());
  window.addEventListener('moodle-admin-auth', event => setAdminButtonVisibility(event.detail.authenticated));
  adminOpen.addEventListener('click', openAdmin);
  document.getElementById('admin-content-tab').addEventListener('click', () => switchAdminTab('content'));
  document.getElementById('admin-stats-tab').addEventListener('click', () => switchAdminTab('stats'));
  document.getElementById('admin-photos-tab').addEventListener('click', () => switchAdminTab('photos'));
  document.getElementById('admin-site-tab').addEventListener('click', () => {
    switchAdminTab('site');
    renderQuizEditor();
  });
  const quizEditor = document.getElementById('admin-quiz-json');
  const quizStatus = document.getElementById('admin-quiz-status');
  const renderQuizEditor = () => {
    if (window.SGCContent) quizEditor.value = JSON.stringify(window.SGCContent.getQuiz(), null, 2);
  };
  window.addEventListener('sgc-site-content-loaded', renderQuizEditor);
  document.getElementById('admin-quiz-save').addEventListener('click', async () => {
    quizStatus.textContent = 'Проверяю и сохраняю…';
    quizStatus.classList.remove('admin-error');
    try {
      const quiz = JSON.parse(quizEditor.value);
      await window.SGCContent.saveQuiz(quiz);
      quizStatus.textContent = 'Тест сохранён для всех посетителей.';
    } catch (error) {
      console.error('Не удалось сохранить вопросы теста.', error);
      quizStatus.textContent = error instanceof SyntaxError ? 'Проверьте синтаксис JSON.' : error.message;
      quizStatus.classList.add('admin-error');
    }
  });
  document.getElementById('admin-save').addEventListener('click', async () => {
    try {
      await window.SGCContent.saveProject(contentFromAdminForm());
      applyContent(normalizeContent(window.SGCContent.getState().project));
      setAdminStatus('Изменения сохранены для всех посетителей.');
    } catch (error) {
      console.error('Не удалось сохранить изменения редактора.', error);
      setAdminStatus(error.message, true);
    }
  });
  document.getElementById('admin-export').addEventListener('click', exportAdminData);
  document.getElementById('admin-reset').addEventListener('click', resetDemoData);
  document.getElementById('admin-export-stats').addEventListener('click', exportStatistics);
  document.getElementById('admin-reset-stats').addEventListener('click', () => {
    if (!window.confirm('Сбросить счётчики, журнал действий и XP?')) return;
    MoodleShell.resetStatistics();
    document.getElementById('admin-stats-status').textContent = 'Статистика сброшена в этом браузере.';
  });
  document.getElementById('admin-photo-upload').addEventListener('click', async () => {
    const fileInput = document.getElementById('admin-photo-file');
    const target = document.getElementById('admin-photo-target').value;
    const status = document.getElementById('admin-photo-status');
    status.textContent = 'Загрузка…';
    try {
      await MoodleShell.uploadProjectPhoto(fileInput.files[0], target);
      status.textContent = 'Фото загружено и сохранено на сайте.';
      fileInput.value = '';
    } catch (error) {
      console.error('Не удалось загрузить фото проекта.', error);
      status.textContent = error.message;
      status.classList.add('admin-error');
    }
  });
  document.getElementById('admin-photo-remove').addEventListener('click', async () => {
    const target = document.getElementById('admin-photo-target').value;
    try {
      await MoodleShell.removeProjectPhoto(target);
      document.getElementById('admin-photo-status').textContent = 'Фото убрано с выбранного места.';
    } catch (error) {
      document.getElementById('admin-photo-status').textContent = error.message;
    }
  });
  document.getElementById('admin-import').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const imported = validateImportedContent(JSON.parse(await file.text()));
      await window.SGCContent.saveProject(imported);
      applyContent(normalizeContent(window.SGCContent.getState().project));
      renderAdminForm();
      setAdminStatus('JSON импортирован и сохранён для всех посетителей.');
    } catch (error) {
      console.error('Не удалось импортировать JSON.', error);
      setAdminStatus(error.message || 'Не удалось прочитать файл JSON.', true);
    } finally {
      event.target.value = '';
    }
  });
}

updateProgressUI();
bindAdmin();
const requestedTile = new URLSearchParams(window.location.search).get('tile');
if (requestedTile) openTile(requestedTile === 'red' || requestedTile === 'yellow' || requestedTile === 'blue' || requestedTile === 'green' ? 'kit' : requestedTile);
