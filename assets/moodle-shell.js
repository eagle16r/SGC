(function () {
  const STORAGE_KEY = 'moodle-course-state-v1';
  const STATS_STORAGE_KEY = 'moodle-course-statistics-v1';
  const AUTH_SESSION_KEY = 'sgc-admin-auth-session';
  const PHOTO_STORAGE_KEY = 'sgc-project-photos-v1';
  const TILE_KEYS = ['proj', 'about', 'kit', 'tq', 'burn', 'cpr', 'quiz'];
  const COMPARTMENT_KEYS = ['red', 'yellow', 'blue', 'green'];
  const TILE_TITLES = {
    proj: 'Паспорт проекта',
    about: 'О нас',
    kit: 'Отсеки набора',
    tq: 'Таймер CAT и чек-лист 112',
    burn: 'Таймеры ожога и холода',
    cpr: 'СЛР-метроном',
    quiz: 'Итоговый тест'
  };
  const COMPARTMENT_TITLES = { red: 'Красный', yellow: 'Жёлтый', blue: 'Синий', green: 'Зелёный' };
  const TIMER_TITLES = { cat: 'CAT', burn: 'Ожог', cold: 'Холод', cpr: 'СЛР-метроном' };
  const TITLES = {
    kit: 'Отсеки набора (1–4)',
    tq: 'Таймер жгута CAT и чек-лист 112',
    burn: 'Таймеры: ожог (20 мин) и холод (15 мин)',
    cpr: 'СЛР: алгоритм и метроном',
    quiz: 'Итоговый тест (12 вопросов)',
    proj: 'Паспорт проекта: Гант и RACI',
    about: 'О нас (команда и руководитель)'
  };

  function getState() {
    try {
      const state = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      const result = state.quizResult;
      const xp = Number.isFinite(state.xp) ? Math.max(0, Math.trunc(state.xp)) : 0;
      const visitedTiles = Array.isArray(state.visitedTiles) ? state.visitedTiles.filter(key => TILE_KEYS.includes(key)) : [];
      return {
        visitedTiles,
        visitedCompartments: Array.isArray(state.visitedCompartments) ? state.visitedCompartments.filter(key => COMPARTMENT_KEYS.includes(key)) : [],
        quizAttempt: state.quizAttempt && typeof state.quizAttempt === 'object' ? state.quizAttempt : null,
        quizResult: result && Number.isFinite(result.score) && Number.isFinite(result.total) && Number.isFinite(result.percentage) ? result : null,
        xp,
        xpAwardedTiles: Array.isArray(state.xpAwardedTiles) ? state.xpAwardedTiles.filter(key => TILE_KEYS.includes(key)) : visitedTiles,
        quizXpAwarded: Boolean(state.quizXpAwarded),
        quizXpAwardedAttempts: Array.isArray(state.quizXpAwardedAttempts) ? state.quizXpAwardedAttempts.filter(id => typeof id === 'string') : [],
        darkMode: Boolean(state.darkMode)
      };
    } catch (error) {
      console.warn('Не удалось прочитать состояние курса из localStorage.', error);
      return { visitedTiles: [], visitedCompartments: [], quizAttempt: null, quizResult: null, xp: 0, xpAwardedTiles: [], quizXpAwarded: false, quizXpAwardedAttempts: [], darkMode: false };
    }
  }

  function createEmptyStats() {
    return {
      tileOpens: Object.fromEntries(TILE_KEYS.map(key => [key, 0])),
      compartmentOpens: Object.fromEntries(COMPARTMENT_KEYS.map(key => [key, 0])),
      timerStarts: Object.fromEntries(Object.keys(TIMER_TITLES).map(key => [key, 0])),
      quiz: { attempts: 0, completed: 0, best: null, last: null, total: 0 },
      actions: []
    };
  }

  function getStatistics() {
    const empty = createEmptyStats();
    try {
      const saved = JSON.parse(localStorage.getItem(STATS_STORAGE_KEY) || '{}');
      const count = value => Number.isFinite(value) && value >= 0 ? Math.trunc(value) : 0;
      const score = value => Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
      return {
        tileOpens: Object.fromEntries(TILE_KEYS.map(key => [key, count(saved.tileOpens?.[key])])),
        compartmentOpens: Object.fromEntries(COMPARTMENT_KEYS.map(key => [key, count(saved.compartmentOpens?.[key])])),
        timerStarts: Object.fromEntries(Object.keys(TIMER_TITLES).map(key => [key, count(saved.timerStarts?.[key])])),
        quiz: {
          attempts: count(saved.quiz?.attempts),
          completed: count(saved.quiz?.completed),
          best: score(saved.quiz?.best),
          last: score(saved.quiz?.last),
          total: Number.isFinite(saved.quiz?.total) && saved.quiz.total >= 0 ? saved.quiz.total : 0
        },
        actions: Array.isArray(saved.actions)
          ? saved.actions.filter(item => item && typeof item.at === 'string' && typeof item.action === 'string').slice(0, 15)
          : empty.actions
      };
    } catch (error) {
      console.error('Не удалось прочитать локальную статистику.', error);
      return empty;
    }
  }

  function saveStatistics(stats) {
    try {
      localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
    } catch (error) {
      console.error('Не удалось сохранить локальную статистику.', error);
    }
    renderStatistics();
    window.dispatchEvent(new CustomEvent('moodle-course-statistics', { detail: stats }));
  }

  function recordAction(stats, action) {
    stats.actions.unshift({ at: new Date().toISOString(), action });
    stats.actions = stats.actions.slice(0, 15);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function renderStatistics() {
    const container = document.getElementById('admin-statistics');
    if (!container) return;
    const stats = getStatistics();
    const state = getState();
    const formatScore = value => value === null ? '—' : `${value.toFixed(2).replace('.', ',')} / 100,00`;
    const actionRows = stats.actions.length
      ? stats.actions.map(item => `<tr><td>${escapeHtml(new Date(item.at).toLocaleString('ru-RU'))}</td><td>${escapeHtml(item.action)}</td></tr>`).join('')
      : '<tr><td colspan="2">Действий пока нет.</td></tr>';
    container.innerHTML = `
      <p class="grade-note">Статистика хранится только локально в этом браузере — для демонстрации на GitHub Pages, без внешнего сервера.</p>
      <div class="stats-summary-grid">
        <div class="stats-card"><span>Уровень</span><strong>${getLevel(state.xp)}</strong></div>
        <div class="stats-card"><span>Опыт</span><strong>${state.xp} xp</strong></div>
        <div class="stats-card"><span>Попытки теста</span><strong>${stats.quiz.attempts}</strong></div>
        <div class="stats-card"><span>Лучший результат</span><strong>${formatScore(stats.quiz.best)}</strong></div>
        <div class="stats-card"><span>Последний результат</span><strong>${formatScore(stats.quiz.last)}</strong></div>
        <div class="stats-card"><span>Средний результат</span><strong>${formatScore(stats.quiz.completed ? stats.quiz.total / stats.quiz.completed : null)}</strong></div>
      </div>
      <h3>Открытия разделов и запуск таймеров</h3>
      <div class="table-wrap"><table class="proj-table stats-table">
        <thead><tr><th>Элемент</th><th>Количество</th><th>Индикатор</th></tr></thead>
        <tbody>
          ${TILE_KEYS.map(key => `<tr><td>${TILE_TITLES[key]}</td><td>${stats.tileOpens[key]}</td><td><progress max="${Math.max(1, ...Object.values(stats.tileOpens))}" value="${stats.tileOpens[key]}"></progress></td></tr>`).join('')}
          ${COMPARTMENT_KEYS.map(key => `<tr><td>Отсек «${COMPARTMENT_TITLES[key]}»</td><td>${stats.compartmentOpens[key]}</td><td><progress max="${Math.max(1, ...Object.values(stats.compartmentOpens))}" value="${stats.compartmentOpens[key]}"></progress></td></tr>`).join('')}
          ${Object.keys(TIMER_TITLES).map(key => `<tr><td>Запуск таймера: ${TIMER_TITLES[key]}</td><td>${stats.timerStarts[key]}</td><td><progress max="${Math.max(1, ...Object.values(stats.timerStarts))}" value="${stats.timerStarts[key]}"></progress></td></tr>`).join('')}
        </tbody>
      </table></div>
      <h3>Последние действия</h3>
      <div class="table-wrap"><table class="proj-table stats-table">
        <thead><tr><th>Время</th><th>Действие</th></tr></thead>
        <tbody>${actionRows}</tbody>
      </table></div>`;
  }

  function getLevel(xp) {
    return 1 + Math.floor(xp / 100);
  }

  function updateState(patch) {
    const state = { ...getState(), ...patch };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.error('Не удалось сохранить состояние курса в localStorage.', error);
    }
    renderProgress(state);
    window.dispatchEvent(new CustomEvent('moodle-course-state', { detail: state }));
    return state;
  }

  function renderProgress(state = getState()) {
    const bar = document.getElementById('cp-bar');
    const label = document.getElementById('cp-label');
    if (bar) {
      bar.innerHTML = TILE_KEYS.map(key =>
        `<div class="cp-cell ${state.visitedTiles.includes(key) ? 'completed' : 'todo'}" title="${TITLES[key]}"></div>`
      ).join('');
    }
    if (label) label.textContent = `Разделы: ${state.visitedTiles.length} из ${TILE_KEYS.length} · Отсеки: ${state.visitedCompartments.length} из ${COMPARTMENT_KEYS.length}`;

    const score = state.quizResult;
    const gradeCell = document.getElementById('grade-quiz-cell');
    if (gradeCell) gradeCell.textContent = score ? `${score.percentage.toFixed(2).replace('.', ',')} / 100,00` : '— / 100,00';

    const quizStatus = document.getElementById('quiz-result-status');
    if (quizStatus) {
      quizStatus.textContent = score
        ? `Последняя попытка: ${score.percentage.toFixed(2).replace('.', ',')} из 100,00 (${score.score} из ${score.total}).`
        : 'Итоговый тест ещё не пройден.';
    }

    const xpCard = document.getElementById('xp-card');
    if (xpCard) {
      xpCard.innerHTML = `<h3>Опыт!</h3><div style="font-size:22px;font-weight:800;color:var(--format-tiles-colour)">Уровень ${getLevel(state.xp)}</div><div style="font-size:12px;color:var(--text-muted)">${state.xp} xp</div>`;
    }
    renderStatistics();
  }

  function toggleDrawer(id) {
    const drawer = document.getElementById(id);
    if (drawer) drawer.classList.toggle('closed');
  }

  function toggleRightDrawer() {
    const drawer = document.getElementById('drawer-right');
    if (!drawer) return;
    if (window.innerWidth <= 1120) drawer.classList.toggle('mobile-open');
    else drawer.classList.toggle('closed');
  }

  function toggleDarkMode() {
    const darkMode = document.body.getAttribute('data-bs-theme') !== 'dark';
    document.body.setAttribute('data-bs-theme', darkMode ? 'dark' : 'light');
    const button = document.getElementById('dark-toggle');
    if (button) button.textContent = darkMode ? '☀️ Светлая тема' : '🌙 Тёмная тема';
    updateState({ darkMode });
  }

  let adminUser = null;
  let adminSession = null;

  function getSupabaseConfig() {
    const config = window.SGC_SUPABASE_CONFIG || {};
    if (!config.url || !config.anonKey || !config.adminEmail || !config.adminUsername) return null;
    return {
      url: config.url.replace(/\/+$/, ''),
      anonKey: config.anonKey,
      adminEmail: config.adminEmail.trim().toLowerCase(),
      adminUsername: config.adminUsername.trim(),
      photoBucket: config.photoBucket || 'project-photos'
    };
  }

  function saveAuthSession(session) {
    adminSession = {
      accessToken: session.access_token,
      refreshToken: session.refresh_token,
      expiresAt: Date.now() + (session.expires_in || 3600) * 1000
    };
    sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(adminSession));
  }

  function clearAuthSession() {
    adminSession = null;
    adminUser = null;
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    updateAdminAccess();
  }

  function updateAdminAccess() {
    const button = document.getElementById('admin-open');
    if (button) {
      button.hidden = !adminUser;
      button.style.display = adminUser ? '' : 'none';
    }
    const guestButton = document.getElementById('user-menu');
    if (guestButton) {
      guestButton.textContent = adminUser ? 'Eagle16r' : 'Гость';
      guestButton.title = adminUser ? 'Нажмите, чтобы выйти' : 'Вход администратора';
    }
  }

  async function supabaseRequest(path, options = {}) {
    const config = getSupabaseConfig();
    if (!config) throw new Error('Сначала заполните URL, anon key и email администратора в assets/supabase-config.js.');
    const response = await fetch(`${config.url}${path}`, {
      ...options,
      headers: {
        apikey: config.anonKey,
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.msg || body.message || body.error_description || body.error || 'Ошибка авторизации Supabase.');
    return body;
  }

  async function verifyAdminSession(session) {
    const config = getSupabaseConfig();
    if (!config || !session?.accessToken) return null;
    if (session.expiresAt <= Date.now()) {
      if (!session.refreshToken) {
        clearAuthSession();
        return null;
      }
      const refreshed = await supabaseRequest('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        body: JSON.stringify({ refresh_token: session.refreshToken })
      });
      saveAuthSession(refreshed);
      session = adminSession;
    }
    const user = await supabaseRequest('/auth/v1/user', {
      headers: { Authorization: `Bearer ${session.accessToken}` }
    });
    if (user.email?.toLowerCase() !== config.adminEmail) {
      clearAuthSession();
      return null;
    }
    adminSession = session;
    adminUser = user;
    updateAdminAccess();
    return user;
  }

  async function signInAdmin(username, password) {
    const config = getSupabaseConfig();
    if (!config) throw new Error('Сначала заполните assets/supabase-config.js и создайте пользователя администратора в Supabase.');
    if (username.trim().toLowerCase() !== config.adminUsername.toLowerCase()) {
      throw new Error('Неверное имя пользователя или пароль.');
    }
    const session = await supabaseRequest('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: JSON.stringify({ email: config.adminEmail, password })
    });
    saveAuthSession(session);
    try {
      const user = await verifyAdminSession(adminSession);
      if (!user) throw new Error('Этот аккаунт не разрешён для доступа к администратору.');
      window.dispatchEvent(new CustomEvent('moodle-admin-auth', { detail: { authenticated: true } }));
      return user;
    } catch (error) {
      clearAuthSession();
      throw error;
    }
  }

  async function signOutAdmin() {
    const session = adminSession;
    clearAuthSession();
    window.dispatchEvent(new CustomEvent('moodle-admin-auth', { detail: { authenticated: false } }));
    if (session?.accessToken) {
      await supabaseRequest('/auth/v1/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.accessToken}` }
      });
    }
  }

  async function restoreAdminSession() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(AUTH_SESSION_KEY) || 'null');
      if (saved && await verifyAdminSession(saved)) {
        window.dispatchEvent(new CustomEvent('moodle-admin-auth', { detail: { authenticated: true } }));
      }
    } catch (error) {
      clearAuthSession();
      if (error instanceof SyntaxError) console.warn('Локальная сессия администратора повреждена.', error);
      else console.error('Не удалось проверить сессию администратора.', error);
    }
  }

  async function setSiteMaintenance(enabled, message) {
    if (!adminUser || !adminSession?.accessToken) throw new Error('Нужен вход администратора.');
    const response = await supabaseRequest('/rest/v1/site_settings?id=eq.maintenance', {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminSession.accessToken}`,
        Prefer: 'return=representation'
      },
      body: JSON.stringify({
        maintenance_enabled: Boolean(enabled),
        maintenance_message: String(message).trim()
      })
    });
    if (!Array.isArray(response) || !response[0]) {
      throw new Error('Настройка сайта не найдена. Сначала выполните SQL-файл supabase/maintenance-mode.sql в Supabase.');
    }
    window.dispatchEvent(new CustomEvent('sgc-maintenance-updated', { detail: response[0] }));
    return response[0];
  }

  async function saveSiteContent(content) {
    if (!adminUser || !adminSession?.accessToken) throw new Error('Нужен вход администратора.');
    const response = await supabaseRequest('/rest/v1/site_settings?id=eq.maintenance', {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminSession.accessToken}`,
        Prefer: 'return=representation'
      },
      body: JSON.stringify({ content })
    });
    if (!Array.isArray(response) || !response[0]) throw new Error('Не удалось сохранить настройки сайта в Supabase.');
    window.dispatchEvent(new CustomEvent('sgc-site-content-updated', { detail: response[0].content }));
    return response[0].content;
  }

  function getStoredPhotos() {
    try {
      const saved = JSON.parse(localStorage.getItem(PHOTO_STORAGE_KEY) || '{}');
      return saved && typeof saved === 'object' ? saved : {};
    } catch (error) {
      console.error('Не удалось прочитать сохранённые фото.', error);
      return {};
    }
  }

  function applyStoredPhotos() {
    const photos = getStoredPhotos();
    document.querySelectorAll('[data-photo-target]').forEach(image => {
      const target = image.dataset.photoTarget;
      if (!photos[target]) return;
      image.hidden = false;
      image.style.display = '';
      image.src = photos[target];
    });
  }

  async function loadRemotePhotos() {
    const config = getSupabaseConfig();
    if (!config) return;
    try {
      const response = await fetch(`${config.url}/rest/v1/project_photos?select=target,url`, {
        headers: { apikey: config.anonKey }
      });
      if (!response.ok) return;
      const rows = await response.json();
      if (!Array.isArray(rows)) return;
      const photos = getStoredPhotos();
      rows.forEach(row => {
        if (['logo', 'team', 'supervisor'].includes(row.target) && typeof row.url === 'string') {
          photos[row.target] = row.url;
        }
      });
      localStorage.setItem(PHOTO_STORAGE_KEY, JSON.stringify(photos));
      applyStoredPhotos();
    } catch (error) {
      console.warn('Не удалось загрузить общие фото проекта.', error);
    }
  }

  async function saveRemotePhoto(target, url) {
    const config = getSupabaseConfig();
    if (!config || !adminSession?.accessToken) return;
    const response = await fetch(`${config.url}/rest/v1/project_photos?on_conflict=target`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${adminSession.accessToken}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({ target, url })
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.message || body.error || 'Таблица project_photos недоступна или запрещена для записи.');
    }
  }

  async function deleteRemotePhoto(target) {
    const config = getSupabaseConfig();
    if (!config || !adminSession?.accessToken) return;
    const response = await fetch(`${config.url}/rest/v1/project_photos?target=eq.${encodeURIComponent(target)}`, {
      method: 'DELETE',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${adminSession.accessToken}`
      }
    });
    if (!response.ok) throw new Error('Не удалось обновить запись photo в Supabase.');
  }

  async function uploadProjectPhoto(file, target) {
    const config = getSupabaseConfig();
    if (!config) throw new Error('Supabase не настроен.');
    if (!adminSession?.accessToken) throw new Error('Нужен вход администратора.');
    if (!file || !file.type.startsWith('image/')) throw new Error('Выберите файл изображения.');
    if (file.size > 10 * 1024 * 1024) throw new Error('Размер файла не должен превышать 10 МБ.');
    if (!['logo', 'team', 'supervisor'].includes(target)) throw new Error('Неизвестное назначение фото.');

    const extension = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `${target}-${Date.now()}-${crypto.randomUUID()}.${extension}`;
    let response;
    try {
      response = await fetch(`${config.url}/storage/v1/object/${encodeURIComponent(config.photoBucket)}/${path}`, {
        method: 'POST',
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${adminSession.accessToken}`,
          'Content-Type': file.type
        },
        body: file
      });
    } catch (error) {
      throw new Error(`Не удалось загрузить файл в Supabase Storage: ${error.message}`);
    }
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(`Не удалось загрузить файл в Supabase Storage: ${body.message || body.error || `HTTP ${response.status}. Проверьте bucket ${config.photoBucket} и Storage policy INSERT.`}`);
    }

    const publicUrl = `${config.url}/storage/v1/object/public/${encodeURIComponent(config.photoBucket)}/${path}`;
    try {
      await saveRemotePhoto(target, publicUrl);
    } catch (error) {
      throw new Error(`Файл загружен в Storage, но не удалось сохранить ссылку в таблице project_photos: ${error.message}`);
    }
    const photos = getStoredPhotos();
    photos[target] = publicUrl;
    localStorage.setItem(PHOTO_STORAGE_KEY, JSON.stringify(photos));
    applyStoredPhotos();
    return publicUrl;
  }

  async function removeProjectPhoto(target) {
    if (!['logo', 'team', 'supervisor'].includes(target)) throw new Error('Неизвестное назначение фото.');
    const photos = getStoredPhotos();
    delete photos[target];
    localStorage.setItem(PHOTO_STORAGE_KEY, JSON.stringify(photos));
    await deleteRemotePhoto(target);
    const image = document.querySelector(`[data-photo-target="${target}"]`);
    if (image) {
      const originals = { logo: 'assets/logo.jpg', team: 'assets/team.jpg', supervisor: 'assets/supervisor.jpg' };
      image.hidden = false;
      image.style.display = '';
      image.src = originals[target];
    }
  }

  function renderShell() {
    const content = document.getElementById('page-content');
    if (!content) return;
    const page = document.body.dataset.page || 'course';
    const primaryLinks = [
      ['index.html', 'Проект', 'course'],
      ['about.html', 'О нас', 'about']
    ];
    const links = primaryLinks.map(([href, label, key]) =>
      `<a href="${href}" ${page === key || (key === 'quiz' && page === 'quiz-result') ? 'aria-current="page"' : ''}>${label}</a>`
    ).join('');
    const courseLinks = TILE_KEYS.map(key =>
      `<a class="ci-link" href="index.html?tile=${key}">${TITLES[key]}</a>`
    ).join('');
    const wrapper = document.createElement('div');
    wrapper.id = 'page-wrapper';
    wrapper.className = 'd-print-block';
    wrapper.innerHTML = `
      <nav class="navbar fixed-top navbar-expand border-bottom px-2" aria-label="Навигация по сайту">
        <div class="nav-left">
          <a href="index.html" class="navbar-brand"><span class="brand-logo-badge">S</span><span>LMS СурГУ</span></a>
        </div>
        <div class="nav-right">
          <button type="button" class="theme-switch-btn" id="dark-toggle">🌙 Тёмная тема</button>
          <button type="button" class="nav-icon-btn" title="Уведомления" aria-label="Уведомления">🔔</button>
          <button type="button" class="nav-icon-btn" title="Сообщения" aria-label="Сообщения">💬</button>
          <button type="button" class="userinitials" id="user-menu" title="Вход администратора">Гость</button>
        </div>
      </nav>
      <nav class="secondary-navigation d-print-none moove" aria-label="Разделы курса">
        <div class="secondary-navigation-inner">${links}</div>
      </nav>
      <div class="moodle-shell">
        <aside class="drawer-side left closed" id="drawer-left">
          <div class="drawer-head"><span>Оглавление курса</span><button type="button" class="drawer-close" data-drawer="drawer-left" aria-label="Закрыть оглавление">×</button></div>
          ${courseLinks}
        </aside>
        <main id="page-main">
          <div class="drawer-toggles-bar">
            <button type="button" class="toggle-pill" data-drawer="drawer-left">☰ Оглавление курса</button>
            <button type="button" class="toggle-pill" id="right-drawer-toggle">‹ Блоки</button>
          </div>
        </main>
        <aside class="drawer-side right" id="drawer-right">
          <div class="drawer-head"><span>Блоки</span><button type="button" class="drawer-close" id="right-drawer-close" aria-label="Закрыть блоки">×</button></div>
          <div class="block-card"><h3>Прогресс завершения элементов курса</h3><div class="cp-bar" id="cp-bar"></div><div style="font-size:12px;color:var(--text-muted)" id="cp-label"></div></div>
          <div class="block-card" id="xp-card"></div>
        </aside>
      </div>
      <dialog id="admin-login-dialog" class="admin-dialog" aria-labelledby="admin-login-title">
        <form id="admin-login-form" class="admin-dialog-content">
          <div class="tile-panel-head">
            <h2 id="admin-login-title">Вход администратора</h2>
            <button type="button" class="btn btn-light" id="admin-login-close">Закрыть ×</button>
          </div>
          <p class="grade-note">Введите имя администратора и пароль. Проверка выполняется Supabase.</p>
          <label class="admin-field">Имя пользователя
            <input id="admin-login-username" name="username" autocomplete="username" value="Eagle16r" required>
          </label>
          <label class="admin-field">Пароль
            <input id="admin-login-password" name="password" type="password" autocomplete="current-password" required>
          </label>
          <button type="submit" class="btn btn-olive" id="admin-login-submit">Войти</button>
          <p id="admin-login-status" class="grade-note" role="status" aria-live="polite"></p>
        </form>
      </dialog>`;
    document.body.insertBefore(wrapper, document.body.firstChild);
    wrapper.querySelector('#page-main').append(content);
    applyStoredPhotos();
    loadRemotePhotos();

    wrapper.querySelectorAll('[data-drawer="drawer-left"]').forEach(button =>
      button.addEventListener('click', () => toggleDrawer('drawer-left'))
    );
    wrapper.querySelector('#right-drawer-toggle').addEventListener('click', toggleRightDrawer);
    wrapper.querySelector('#right-drawer-close').addEventListener('click', toggleRightDrawer);
    wrapper.querySelector('#dark-toggle').addEventListener('click', toggleDarkMode);
    wrapper.querySelector('#user-menu').addEventListener('click', async () => {
      if (adminUser) {
        try {
          await signOutAdmin();
        } catch (error) {
          console.error('Не удалось завершить сеанс администратора на сервере.', error);
          updateAdminAccess();
        }
      } else if (page !== 'course') {
        window.location.href = 'index.html?admin-login=1';
      } else {
        wrapper.querySelector('#admin-login-dialog').showModal();
      }
    });
    wrapper.querySelector('#admin-login-close').addEventListener('click', () =>
      wrapper.querySelector('#admin-login-dialog').close()
    );
    wrapper.querySelector('#admin-login-form').addEventListener('submit', async event => {
      event.preventDefault();
      const username = wrapper.querySelector('#admin-login-username').value;
      const passwordInput = wrapper.querySelector('#admin-login-password');
      const submit = wrapper.querySelector('#admin-login-submit');
      const status = wrapper.querySelector('#admin-login-status');
      submit.disabled = true;
      status.textContent = '';
      try {
        await signInAdmin(username, passwordInput.value);
        passwordInput.value = '';
        wrapper.querySelector('#admin-login-dialog').close();
        if (page !== 'course') window.location.href = 'index.html';
      } catch (error) {
        console.error('Не удалось выполнить вход администратора.', error);
        status.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    });

    const state = getState();
    document.body.setAttribute('data-bs-theme', state.darkMode ? 'dark' : 'light');
    wrapper.querySelector('#dark-toggle').textContent = state.darkMode ? '☀️ Светлая тема' : '🌙 Тёмная тема';
    renderProgress(state);

    if (page === 'quiz' && !state.visitedTiles.includes('quiz')) {
      MoodleShell.markVisited('quiz');
    } else if (page === 'quiz') {
      MoodleShell.recordTileOpen('quiz');
    }
    if (page === 'about' && !state.visitedTiles.includes('about')) {
      MoodleShell.markVisited('about');
    } else if (page === 'about') {
      MoodleShell.recordTileOpen('about');
    }
    updateAdminAccess();
    restoreAdminSession();
    if (page === 'course' && new URLSearchParams(window.location.search).get('admin-login') === '1') {
      wrapper.querySelector('#admin-login-dialog').showModal();
    }
  }

  window.addEventListener('storage', event => {
    if (event.key === STORAGE_KEY) {
      const state = getState();
      document.body.setAttribute('data-bs-theme', state.darkMode ? 'dark' : 'light');
      renderProgress(state);
    } else if (event.key === STATS_STORAGE_KEY) {
      renderStatistics();
    }
  });

  window.MoodleShell = {
    getState,
    updateState,
    isAdminAuthenticated() { return Boolean(adminUser); },
    signInAdmin,
    signOutAdmin,
    uploadProjectPhoto,
    removeProjectPhoto,
    getStoredPhotos,
    setSiteMaintenance,
    saveSiteContent,
    markVisited(key) {
      const state = getState();
      if (!TILE_KEYS.includes(key)) return;
      window.MoodleShell.recordTileOpen(key);
      const visitedTiles = state.visitedTiles.includes(key) ? state.visitedTiles : [...state.visitedTiles, key];
      const xpAwardedTiles = state.xpAwardedTiles.includes(key) ? state.xpAwardedTiles : [...state.xpAwardedTiles, key];
      if (visitedTiles !== state.visitedTiles || xpAwardedTiles !== state.xpAwardedTiles) {
        updateState({
          visitedTiles,
          xpAwardedTiles,
          xp: state.xp + (state.xpAwardedTiles.includes(key) ? 0 : 5)
        });
      }
    },
    recordTileOpen(key) {
      if (!TILE_KEYS.includes(key)) return;
      const stats = getStatistics();
      stats.tileOpens[key]++;
      recordAction(stats, `Открыт раздел «${TILE_TITLES[key]}»`);
      saveStatistics(stats);
    },
    markCompartmentVisited(key) {
      const state = getState();
      if (!COMPARTMENT_KEYS.includes(key)) return;
      const stats = getStatistics();
      stats.compartmentOpens[key]++;
      recordAction(stats, `Открыт отсек «${COMPARTMENT_TITLES[key]}»`);
      saveStatistics(stats);
      if (!state.visitedCompartments.includes(key)) updateState({ visitedCompartments: [...state.visitedCompartments, key] });
    },
    recordTimerStart(key) {
      if (!Object.hasOwn(TIMER_TITLES, key)) return;
      const stats = getStatistics();
      stats.timerStarts[key]++;
      recordAction(stats, `Запущен таймер «${TIMER_TITLES[key]}»`);
      saveStatistics(stats);
    },
    recordQuizAttempt() {
      const stats = getStatistics();
      stats.quiz.attempts++;
      recordAction(stats, 'Начата попытка итогового теста');
      saveStatistics(stats);
    },
    recordQuizResult(percentage) {
      const stats = getStatistics();
      stats.quiz.completed++;
      stats.quiz.last = percentage;
      stats.quiz.best = stats.quiz.best === null ? percentage : Math.max(stats.quiz.best, percentage);
      stats.quiz.total += percentage;
      recordAction(stats, `Завершён тест: ${percentage.toFixed(2).replace('.', ',')} из 100,00`);
      saveStatistics(stats);
    },
    getStatistics,
    resetStatistics() {
      saveStatistics(createEmptyStats());
      const state = getState();
      updateState({ xp: 0, xpAwardedTiles: [], quizXpAwarded: false, quizXpAwardedAttempts: [] });
    },
    awardQuizXp(attemptId) {
      const state = getState();
      const awardedAttempts = Array.isArray(state.quizXpAwardedAttempts) ? state.quizXpAwardedAttempts : [];
      if (attemptId && awardedAttempts.includes(attemptId)) return;
      updateState({
        xp: state.xp + 5,
        quizXpAwarded: true,
        quizXpAwardedAttempts: attemptId ? [...awardedAttempts, attemptId] : awardedAttempts
      });
    },
    renderProgress,
    renderStatistics
  };

  renderShell();
})();
