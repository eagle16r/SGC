const TILE_KEYS = ['red','yellow','blue','green','tq','burn','cpr','quiz','proj','qr'];
const visitedTiles = new Set(MoodleShell.getState().visitedTiles);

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
  bar.innerHTML = TILE_KEYS.map(k => `<div class="cp-cell ${visitedTiles.has(k) ? 'completed' : ''}" title="${k}"></div>`).join('');
  const pct = Math.round((visitedTiles.size / TILE_KEYS.length) * 100);
  document.getElementById('cp-label').textContent = `Открыто: ${visitedTiles.size} из ${TILE_KEYS.length}`;
  document.getElementById('overall-pct-text').textContent = pct + '%';
  document.getElementById('overall-circle').setAttribute('stroke-dashoffset', (100.5 * (1 - pct / 100)).toFixed(1));
}

function openTile(key) {
  if (key === 'quiz') { window.location.href = 'quiz.html'; return; }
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

  if (COMPS[key]) {
    const c = COMPS[key];
    titleEl.textContent = c.title;
    bodyEl.innerHTML = `<div class="detail-grid"><div><h3>Состав отсека</h3><ul class="pill-list">${c.items.map(i=>`<li>${i}</li>`).join('')}</ul></div><div><h3>Мини-инструкция</h3><ol class="steps-list">${c.steps.map((s,idx)=>`<li><span class="step-num">${idx+1}</span><span>${s}</span></li>`).join('')}</ol><div class="alert-box">${c.warn}</div></div></div>`;
  } else if (key === 'tq') {
    titleEl.textContent = 'ЭКСТРЕННЫЙ МОДУЛЬ. Таймер жгута CAT и 112';
    bodyEl.innerHTML = `<div class="detail-grid"><div><h3>Таймер наложения жгута CAT</h3><p style="text-align:center;font-size:13px;color:var(--text-muted);" id="tq-fixed-time">Время фиксации: ${tqFixed}</p><div class="timer-display ${tqSec>=3600?'alert':''}" id="tq-display">${fmtHMS(tqSec)}</div><div class="btn-row"><button class="btn btn-red" onclick="tqStart()">Старт</button><button class="btn btn-light" onclick="tqPause()">Пауза</button><button class="btn btn-light" onclick="tqReset()">Сброс</button></div></div><div><h3>Чек-лист звонка 112</h3><ul class="checklist"><li><label><input type="checkbox" onchange="this.closest('label').classList.toggle('done',this.checked)"><span>1. Точный адрес / ориентиры</span></label></li><li><label><input type="checkbox" onchange="this.closest('label').classList.toggle('done',this.checked)"><span>2. Что произошло</span></label></li><li><label><input type="checkbox" onchange="this.closest('label').classList.toggle('done',this.checked)"><span>3. Количество пострадавших</span></label></li><li><label><input type="checkbox" onchange="this.closest('label').classList.toggle('done',this.checked)"><span>4. Сознание и дыхание</span></label></li><li><label><input type="checkbox" onchange="this.closest('label').classList.toggle('done',this.checked)"><span>5. Что сделано (жгут CAT — время!)</span></label></li></ul></div></div>`;
  } else if (key === 'burn') {
    titleEl.textContent = 'ТАЙМЕРЫ. Ожог (20 мин) и холод (15 мин)';
    bodyEl.innerHTML = `<div class="detail-grid"><div><h3>Охлаждение ожога (20 мин)</h3><div class="timer-display" id="burn-display">${fmtMS(burnRem)}</div><div class="btn-row"><button class="btn btn-olive" onclick="burnStart()">Старт 20:00</button><button class="btn btn-light" onclick="burnPause()">Пауза</button><button class="btn btn-light" onclick="burnReset()">Сброс</button></div></div><div><h3>Холодовой пакет (15 мин)</h3><div class="timer-display" id="cold-display">${fmtMS(coldRem)}</div><div class="btn-row"><button class="btn btn-olive" onclick="coldStart()">Старт 15:00</button><button class="btn btn-light" onclick="coldPause()">Пауза</button><button class="btn btn-light" onclick="coldReset()">Сброс</button></div></div></div>`;
  } else if (key === 'cpr') {
    titleEl.textContent = '7. СЛР (РЕАНИМАЦИЯ) И МЕТРОНОМ';
    bodyEl.innerHTML = `<div class="detail-grid"><div class="cpr-wrap"><div class="cpr-circle" id="cpr-circle"><span id="cpr-count">${cprCount}</span><small>из 30</small></div><p style="margin-top:8px;font-size:13px;" id="cpr-phase">Ритм ${cprBpm} уд/мин</p><div class="btn-row"><button class="btn btn-olive" onclick="cprStart(110)">Старт</button><button class="btn btn-light" onclick="cprStop()">Стоп</button><button class="btn btn-light" onclick="cprReset()">Сброс</button></div><div class="btn-row"><button class="btn btn-light" onclick="cprSetBpm(100)">100/мин</button><button class="btn btn-light" onclick="cprSetBpm(110)">110/мин</button><button class="btn btn-light" onclick="cprSetBpm(120)">120/мин</button><label style="font-size:13px;display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" id="cpr-sound" checked> Звук</label></div></div><div><div class="cpr-steps"><div class="cpr-step"><b>1. Проверьте</b>Сознание и дыхание</div><div class="cpr-step"><b>2. Вызовите 112</b>На громкой связи</div><div class="cpr-step"><b>3. 30 нажатий</b>Глубина 5–6 см</div><div class="cpr-step"><b>4. 2 вдоха / АНД</b>Или только нажатия</div></div></div></div>`;
  } else if (key === 'proj') {
    titleEl.textContent = 'УПРАВЛЕНИЕ ПРОЕКТОМ. Гант, RACI, бюджет';
    bodyEl.innerHTML = `<div class="sub-tabs"><button class="sub-tab-btn active" onclick="switchSubTab('gantt',this)">Диаграмма Ганта</button><button class="sub-tab-btn" onclick="switchSubTab('raci',this)">Матрица RACI</button><button class="sub-tab-btn" onclick="switchSubTab('budget',this)">Бюджет</button></div><div class="sub-panel active" id="sp-gantt"><div class="table-wrap"><table class="proj-table"><thead><tr><th>Этап</th><th>Куратор</th><th>Сроки</th><th>График</th></tr></thead><tbody><tr><td>1. Формирование набора</td><td>Сефербекова М.А.</td><td>06.10–12.10</td><td><div class="gantt-bar-bg"><div class="gantt-bar" style="left:0%;width:16%;background:#c62828"></div></div></td></tr><tr><td>2. Мониторинг рынка</td><td>Муртазина А.И.</td><td>13.10–19.10</td><td><div class="gantt-bar-bg"><div class="gantt-bar" style="left:16%;width:16%;background:#c77700"></div></div></td></tr><tr><td>3. Бюджетирование и закупка</td><td>Рахманов Р.М.</td><td>20.10–26.10</td><td><div class="gantt-bar-bg"><div class="gantt-bar" style="left:32%;width:16%;background:#1976d2"></div></div></td></tr><tr><td>4. Сборка и контроль</td><td>Сахтаев Т.Ш.</td><td>27.10–09.11</td><td><div class="gantt-bar-bg"><div class="gantt-bar" style="left:48%;width:32%;background:rgb(122,154,1)"></div></div></td></tr><tr><td>5. Инструкции и передача</td><td>Пензина В.А.</td><td>10.11–16.11</td><td><div class="gantt-bar-bg"><div class="gantt-bar" style="left:80%;width:20%;background:#2e7d32"></div></div></td></tr></tbody></table></div></div><div class="sub-panel" id="sp-raci"><div class="table-wrap"><table class="proj-table"><thead><tr><th>Задача</th><th>Сефербекова</th><th>Рахманов</th><th>Муртазина</th><th>Сахтаев</th><th>Пензина</th></tr></thead><tbody><tr><td>Состав</td><td class="raci-cell raci-A">A</td><td class="raci-cell raci-R">R</td><td class="raci-cell raci-I">I</td><td class="raci-cell raci-R">R</td><td class="raci-cell raci-R">R</td></tr><tr><td>Закупка</td><td class="raci-cell raci-R">R</td><td class="raci-cell raci-A">A</td><td class="raci-cell raci-R">R</td><td class="raci-cell raci-R">R</td><td class="raci-cell raci-C">C</td></tr><tr><td>Сборка</td><td class="raci-cell raci-R">R</td><td class="raci-cell raci-R">R</td><td class="raci-cell raci-R">R</td><td class="raci-cell raci-A">A</td><td class="raci-cell raci-R">R</td></tr></tbody></table></div></div><div class="sub-panel" id="sp-budget"><div class="table-wrap"><table class="proj-table"><thead><tr><th>Отсек</th><th>Розница (10 шт.)</th><th>Опт (на 10 шт.)</th><th>Доля</th></tr></thead><tbody><tr><td>Красный</td><td>7 840 ₽</td><td>6 100 ₽</td><td>25%</td></tr><tr><td>Жёлтый</td><td>5 230 ₽</td><td>1 370 ₽</td><td>16%</td></tr><tr><td>Синий</td><td>13 070 ₽</td><td>8 240 ₽</td><td>41%</td></tr><tr><td>Зелёный и сумка</td><td>5 670 ₽</td><td>2 910 ₽</td><td>18%</td></tr><tr><th>ИТОГО</th><th>31 810 ₽</th><th>18 620 ₽</th><th>100%</th></tr></tbody></table></div></div>`;
  } else if (key === 'qr') {
    titleEl.textContent = 'ИНСТРУКЦИЯ И QR-КОД НА ДОКУМЕНТ';
    bodyEl.innerHTML = `<div style="display:flex;gap:20px;align-items:center;flex-wrap:wrap;"><img width="166" height="166" alt="QR" style="border:1px solid var(--border-color);padding:6px;background:#fff;" src="https://api.qrserver.com/v1/create-qr-code/?size=166x166&data=https%3A%2F%2Fdocs.google.com%2Fdocument%2Fd%2F1VgxDMzIh89UXkswOJC9nFeUT1isCjQN8%2Fedit%3Fusp%3Ddrivesdk%26ouid%3D108393458696300888664%26rtpof%3Dtrue%26sd%3Dtrue"><div><h3 style="margin-bottom:6px;">Полная инструкция (Google Docs)</h3><a class="btn btn-olive" target="_blank" rel="noopener" href="https://docs.google.com/document/d/1VgxDMzIh89UXkswOJC9nFeUT1isCjQN8/edit?usp=drivesdk&ouid=108393458696300888664&rtpof=true&sd=true">Открыть документ</a><p style="font-size:13px;color:var(--text-muted);margin-top:10px;">Команда гр. 501-51 (МИ СурГУ) · Руководитель: Коваленко Л. А.</p></div></div>`;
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
  if (tqSec === 0) { const n = new Date(); tqFixed = `${String(n.getHours()).padStart(2,'0')}:${String(n.getMinutes()).padStart(2,'0')}`; const ft = document.getElementById('tq-fixed-time'); if (ft) ft.textContent = `Время фиксации: ${tqFixed}`; }
  tqTimer = setInterval(() => { tqSec++; const el = document.getElementById('tq-display'); if (el) { el.textContent = fmtHMS(tqSec); if (tqSec >= 3600) el.classList.add('alert'); } }, 1000);
}
function tqPause() { clearInterval(tqTimer); tqTimer = null; }
function tqReset() { tqPause(); tqSec = 0; tqFixed = '—'; const el = document.getElementById('tq-display'); if (el) { el.textContent = '00:00:00'; el.classList.remove('alert'); } }

function burnStart() { if (!burnTimer) burnTimer = setInterval(() => { if (burnRem > 0) { burnRem--; const el = document.getElementById('burn-display'); if (el) el.textContent = fmtMS(burnRem); } else burnPause(); }, 1000); }
function burnPause() { clearInterval(burnTimer); burnTimer = null; }
function burnReset() { burnPause(); burnRem = 1200; const el = document.getElementById('burn-display'); if (el) el.textContent = fmtMS(burnRem); }

function coldStart() { if (!coldTimer) coldTimer = setInterval(() => { if (coldRem > 0) { coldRem--; const el = document.getElementById('cold-display'); if (el) el.textContent = fmtMS(coldRem); } else coldPause(); }, 1000); }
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
function cprStart(bpm) { if (bpm) cprBpm = bpm; cprStop(); cprTick(); cprTimer = setInterval(cprTick, Math.round(60000 / cprBpm)); }
function cprSetBpm(bpm) { cprBpm = bpm; if (cprTimer) cprStart(bpm); }
function cprStop() { clearInterval(cprTimer); cprTimer = null; }
function cprReset() { cprStop(); cprCount = 0; const cnt = document.getElementById('cpr-count'); if (cnt) cnt.textContent = '0'; }

updateProgressUI();
const requestedTile = new URLSearchParams(window.location.search).get('tile');
if (requestedTile) openTile(requestedTile);
