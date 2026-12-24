(function () {
  const STORAGE_KEY = 'moodle-course-state-v1';
  const TILE_KEYS = ['kit', 'tq', 'burn', 'cpr', 'quiz', 'proj', 'about'];
  const COMPARTMENT_KEYS = ['red', 'yellow', 'blue', 'green'];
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
      return {
        visitedTiles: Array.isArray(state.visitedTiles) ? state.visitedTiles.filter(key => TILE_KEYS.includes(key)) : [],
        visitedCompartments: Array.isArray(state.visitedCompartments) ? state.visitedCompartments.filter(key => COMPARTMENT_KEYS.includes(key)) : [],
        quizAttempt: state.quizAttempt && typeof state.quizAttempt === 'object' ? state.quizAttempt : null,
        quizResult: result && Number.isFinite(result.score) && Number.isFinite(result.total) && Number.isFinite(result.percentage) ? result : null,
        darkMode: Boolean(state.darkMode)
      };
    } catch (error) {
      console.warn('Не удалось прочитать состояние курса из localStorage.', error);
      return { visitedTiles: [], visitedCompartments: [], quizAttempt: null, quizResult: null, darkMode: false };
    }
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
          <div class="userinitials" title="Гость">Гость</div>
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
          <div class="block-card"><h3>Опыт!</h3><div style="font-size:22px;font-weight:800;color:var(--format-tiles-colour)">Уровень 10</div><div style="font-size:12px;color:var(--text-muted)">6 831 xp</div></div>
        </aside>
      </div>`;
    document.body.insertBefore(wrapper, document.body.firstChild);
    wrapper.querySelector('#page-main').append(content);

    wrapper.querySelectorAll('[data-drawer="drawer-left"]').forEach(button =>
      button.addEventListener('click', () => toggleDrawer('drawer-left'))
    );
    wrapper.querySelector('#right-drawer-toggle').addEventListener('click', toggleRightDrawer);
    wrapper.querySelector('#right-drawer-close').addEventListener('click', toggleRightDrawer);
    wrapper.querySelector('#dark-toggle').addEventListener('click', toggleDarkMode);

    const state = getState();
    document.body.setAttribute('data-bs-theme', state.darkMode ? 'dark' : 'light');
    wrapper.querySelector('#dark-toggle').textContent = state.darkMode ? '☀️ Светлая тема' : '🌙 Тёмная тема';
    renderProgress(state);

    if ((page === 'quiz' || page === 'quiz-result') && !state.visitedTiles.includes('quiz')) {
      updateState({ visitedTiles: [...state.visitedTiles, 'quiz'] });
    }
    if (page === 'about' && !state.visitedTiles.includes('about')) {
      updateState({ visitedTiles: [...state.visitedTiles, 'about'] });
    }
  }

  window.addEventListener('storage', event => {
    if (event.key === STORAGE_KEY) {
      const state = getState();
      document.body.setAttribute('data-bs-theme', state.darkMode ? 'dark' : 'light');
      renderProgress(state);
    }
  });

  window.MoodleShell = {
    getState,
    updateState,
    markVisited(key) {
      const state = getState();
      if (TILE_KEYS.includes(key) && !state.visitedTiles.includes(key)) {
        updateState({ visitedTiles: [...state.visitedTiles, key] });
      }
    },
    markCompartmentVisited(key) {
      const state = getState();
      if (COMPARTMENT_KEYS.includes(key) && !state.visitedCompartments.includes(key)) {
        updateState({ visitedCompartments: [...state.visitedCompartments, key] });
      }
    },
    renderProgress
  };

  renderShell();
})();
