(function () {
  const DEFAULT_QUIZ = [
    { q: 'Куда накладывается жгут CAT при сильном кровотечении из конечности?', opts: ['Прямо на рану', 'Выше раны (ближе к сердцу)', 'Ниже раны', 'Поверх сустава'], a: 1, exp: 'Жгут CAT накладывается выше раны (не на сустав) до полной остановки кровотечения.' },
    { q: 'Какие зоны категорически НЕЛЬЗЯ тампонировать?', opts: ['Плечо и бедро', 'Голень и предплечье', 'Грудь, живот, глаз, полость черепа', 'Ладонь и стопу'], a: 2, exp: 'Тампонада запрещена для полостей (грудь, живот, череп) и глаза.' },
    { q: 'Можно ли ослаблять или снимать жгут самостоятельно, если прошло 40 минут?', opts: ['Да, на 5 минут', 'Нет, только медработник', 'Да, если кровь остановилась', 'Да, при сильной боли'], a: 1, exp: 'Оставляйте жгут на виду, запишите время и не снимайте его самостоятельно.' },
    { q: 'Куда наносить хлоргексидин при обработке небольшой раны?', opts: ['Обильно залить внутрь', 'Только на кожу вокруг раны', 'Смешать со спиртом', 'Не использовать вообще'], a: 1, exp: 'Хлоргексидин наносится только на кожу вокруг раны, саму рану промывают водой или физраствором.' },
    { q: 'Сколько минут нужно охлаждать свежий ожог прохладной проточной водой?', opts: ['3–5 минут', '10 минут', '20 минут', '1 час'], a: 2, exp: 'Охлаждение проточной водой в течение 20 минут — главное действие при ожоге.' },
    { q: 'Что ЗАПРЕЩЕНО делать при ожоге?', opts: ['Снять украшения', 'Охлаждать водой', 'Наносить лёд, масло, крем и вскрывать пузыри', 'Свободно накрыть повязкой'], a: 2, exp: 'Лёд, масло, крем и вскрытие пузырей ухудшают ожог и повышают риск инфекции.' },
    { q: 'Что делать, если после наложения шины Крамера пальцы побледнели или онемели?', opts: ['Затянуть бинт туже', 'Ослабить бинт', 'Ничего не менять', 'Снять шину и вправить кость'], a: 1, exp: 'Побледнение или онемение пальцев означает нарушение кровообращения — нужно ослабить бинт.' },
    { q: 'На сколько минут и как прикладывают холодовой пакет при ушибе?', opts: ['30 мин прямо на кожу', '15 мин только через ткань', '5 мин через плёнку', 'На всю ночь'], a: 1, exp: 'Холод прикладывают на 15 минут и обязательно через ткань.' },
    { q: 'Кто может накладывать воротник Шанца при травме шеи?', opts: ['Любой прохожий', 'Сам пострадавший', 'Только обученные люди', 'Запрещено всем'], a: 2, exp: 'При подозрении на травму шеи не двигайте пострадавшего; воротник Шанца накладывает только обученный.' },
    { q: 'Почему в базовом наборе проекта нет лекарственных препаратов?', opts: ['Они дорогие', 'Применение без назначения врача может навредить', 'Нет места в сумке', 'Запрещено законом для всех'], a: 1, exp: 'В базовый набор первой помощи входят только медицинские изделия без лекарств.' },
    { q: 'Какая правильная частота нажатий на грудную клетку при СЛР?', opts: ['60–80 в минуту', '80–90 в минуту', '100–120 в минуту', '140–160 в минуту'], a: 2, exp: 'Оптимальная частота компрессий при СЛР — 100–120 нажатий в минуту.' },
    { q: 'Какая глубина нажатий на центр груди при СЛР у взрослого?', opts: ['2–3 см', '5–6 см', '8–10 см', '1–2 см'], a: 1, exp: 'При СЛР выполняют 30 нажатий на центр груди глубиной 5–6 см.' }
  ];
  const DEFAULT_THEME = { primary: '#7a9a01', page: '#f8f9fa', surface: '#ffffff' };
  const TEXT_SELECTORS = 'h1,h2,h3,h4,p,li,td,th,label,b,strong,em,.tile-textinner,.project-meta,.navbar-brand span,.secondary-navigation-inner a';
  const excluded = '.drawer-side,.admin-dialog,#site-editor-toolbar,#maintenance-screen';
  let content = { version: 1, texts: {}, theme: { ...DEFAULT_THEME }, quiz: DEFAULT_QUIZ, project: null, structure: {}, blocks: {} };
  let editMode = false;
  let structureMode = false;
  let loaded = false;
  let activeTextElement = null;
  const page = document.getElementById('page-content');
  const toolbar = document.createElement('aside');
  toolbar.id = 'site-editor-toolbar';
  toolbar.hidden = true;
  toolbar.innerHTML = `
    <strong>Редактор сайта</strong>
    <button type="button" id="site-edit-text">Изменять текст</button>
    <button type="button" id="site-edit-structure">Структура</button>
    <label>Акцент <input type="color" id="site-color-primary"></label>
    <label>Фон <input type="color" id="site-color-page"></label>
    <label>Карточки <input type="color" id="site-color-surface"></label>
    <button type="button" id="site-save">Сохранить изменения</button>
    <span id="site-editor-status" role="status" aria-live="polite"></span>`;
  document.body.append(toolbar);

  function selectorFor(element) {
    const roots = [
      [page, '#page-content'],
      [document.querySelector('.secondary-navigation-inner'), '.secondary-navigation-inner'],
      [document.querySelector('.navbar-brand'), '.navbar-brand']
    ];
    const rootEntry = roots.find(([root]) => root?.contains(element));
    if (!rootEntry) return '';
    const [root, rootSelector] = rootEntry;
    const parts = [];
    let node = element;
    while (node && node !== root) {
      const siblings = node.parentElement
        ? [...node.parentElement.children].filter(item => item.tagName === node.tagName)
        : [];
      parts.unshift(`${node.tagName.toLowerCase()}:nth-of-type(${siblings.indexOf(node) + 1})`);
      node = node.parentElement;
    }
    return node === root ? `${rootSelector} > ${parts.join(' > ')}` : '';
  }

  function editableElements() {
    const roots = [page, document.querySelector('.secondary-navigation-inner'), document.querySelector('.navbar-brand')].filter(Boolean);
    return [...new Set(roots.flatMap(root => [...root.querySelectorAll(TEXT_SELECTORS)]))].filter(element =>
      !element.closest(excluded) &&
      !element.querySelector(TEXT_SELECTORS) &&
      !element.children.length &&
      element.textContent.trim()
    );
  }

  function initializeTextKeys() {
    editableElements().forEach(element => {
      if (!element.dataset.siteTextKey) element.dataset.siteTextKey = selectorFor(element);
    });
  }

  function applyContent() {
    applyBlocks();
    initializeTextKeys();
    Object.entries(content.texts).forEach(([key, value]) => {
      const element = [...document.querySelectorAll('[data-site-text-key]')].find(item => item.dataset.siteTextKey === key);
      if (element && typeof value === 'string') element.textContent = value;
    });
    Object.entries(content.theme).forEach(([key, value]) => {
      const property = {
        primary: '--format-tiles-colour',
        page: '--bg-page',
        surface: '--bg-surface'
      }[key];
      if (property) document.body.style.setProperty(property, safeColor(value, DEFAULT_THEME[key]));
    });
    applyStructure();
    window.dispatchEvent(new CustomEvent('sgc-site-content-loaded', { detail: content }));
  }

  function initializeStructureKeys() {
    directBlocks().forEach(element => {
      if (!element.dataset.siteStructureKey) element.dataset.siteStructureKey = directSelector(element);
    });
  }

  function applyStructure() {
    if (!page) return;
    initializeStructureKeys();
    const key = location.pathname;
    const settings = content.structure[key];
    if (!settings) return;
    if (!structureMode) {
      directBlocks().forEach(element => {
        element.hidden = (settings.hidden || []).includes(element.dataset.siteStructureKey);
      });
    }
    (settings.order || []).forEach((structureKey, index) => {
      const item = directBlocks().find(element => element.dataset.siteStructureKey === structureKey);
      if (item) item.style.order = String(index);
    });
    const order = new Map(settings.order.map((structureKey, index) => [structureKey, index]));
    const sorted = directBlocks().sort((left, right) =>
      (order.get(left.dataset.siteStructureKey) ?? Number.MAX_SAFE_INTEGER) -
      (order.get(right.dataset.siteStructureKey) ?? Number.MAX_SAFE_INTEGER)
    );
    const fragment = document.createDocumentFragment();
    sorted.forEach(element => fragment.append(element));
    page.insertBefore(fragment, page.querySelector(':scope > .admin-dialog'));
  }

  function applyBlocks() {
    if (!page) return;
    (content.blocks[location.pathname] || []).forEach(block => {
      if (page.querySelector(`[data-site-block="${CSS.escape(block.id)}"]`)) return;
      const section = document.createElement('section');
      section.className = 'block-card site-added-block';
      section.dataset.siteBlock = block.id;
      section.dataset.siteStructureKey = `block:${block.id}`;
      const heading = document.createElement('h2');
      heading.textContent = block.title;
      const paragraph = document.createElement('p');
      paragraph.textContent = block.text;
      section.append(heading, paragraph);
      page.append(section);
    });
  }

  function setStatus(message, isError = false) {
    const status = toolbar.querySelector('#site-editor-status');
    status.textContent = message;
    status.classList.toggle('admin-error', isError);
  }

  function toggleEditMode() {
    saveActiveText();
    editMode = !editMode;
    structureMode = false;
    activeTextElement = null;
    toolbar.querySelector('#site-edit-text').textContent = editMode ? 'Готово с текстом' : 'Изменять текст';
    toolbar.querySelector('#site-edit-structure').textContent = 'Структура';
    editableElements().forEach(element => {
      element.classList.toggle('site-editable', editMode);
      element.contentEditable = 'false';
    });
  }

  function directBlocks() {
    return page ? [...page.children].filter(element => element.id !== 'admin-dialog' && !element.matches('.admin-dialog')) : [];
  }

  function updateStructureMode() {
    saveActiveText();
    structureMode = !structureMode;
    editMode = false;
    toolbar.querySelector('#site-edit-text').textContent = 'Изменять текст';
    toolbar.querySelector('#site-edit-structure').textContent = structureMode ? 'Готово со структурой' : 'Структура';
    editableElements().forEach(element => element.classList.remove('site-editable'));
    if (structureMode) showStructureControls();
    else {
      page?.querySelectorAll('.site-structure-controls').forEach(node => node.remove());
      page?.querySelectorAll('.site-structure-item').forEach(node => node.classList.remove('site-structure-item'));
      applyStructure();
    }
  }

  function showStructureControls() {
    if (!page) return;
    initializeStructureKeys();
    const settings = content.structure[location.pathname] || { hidden: [], order: [] };
    page.querySelectorAll('.site-structure-controls').forEach(node => node.remove());
    directBlocks().forEach((block, index, all) => {
      block.classList.add('site-structure-item');
      const isHidden = settings.hidden.includes(block.dataset.siteStructureKey);
      block.hidden = false;
      block.dataset.siteHidden = String(isHidden);
      const controls = document.createElement('div');
      controls.className = 'site-structure-controls';
      const hide = document.createElement('button');
      hide.textContent = isHidden ? 'Показать' : 'Скрыть';
      hide.addEventListener('click', () => {
        const hidden = content.structure[location.pathname]?.hidden || [];
        const key = block.dataset.siteStructureKey;
        content.structure[location.pathname] = {
          ...content.structure[location.pathname],
          hidden: isHidden ? hidden.filter(item => item !== key) : [...hidden, key]
        };
        block.dataset.siteHidden = String(!isHidden);
        saveStructure();
        showStructureControls();
      });
      const up = document.createElement('button');
      up.textContent = '↑';
      up.disabled = index === 0;
      up.addEventListener('click', () => {
        if (index > 0) page.insertBefore(block, all[index - 1]);
        saveStructure();
        showStructureControls();
      });
      const down = document.createElement('button');
      down.textContent = '↓';
      down.disabled = index === all.length - 1;
      down.addEventListener('click', () => {
        if (index < all.length - 1) page.insertBefore(all[index + 1], block);
        saveStructure();
        showStructureControls();
      });
      controls.append(hide, up, down);
      if (block.matches('.site-added-block')) {
        const remove = document.createElement('button');
        remove.textContent = 'Удалить';
        remove.addEventListener('click', () => {
          block.remove();
          content.blocks[location.pathname] = (content.blocks[location.pathname] || []).filter(item => item.id !== block.dataset.siteBlock);
          saveStructure();
          showStructureControls();
        });
        controls.append(remove);
      }
      block.prepend(controls);
    });
  }

  function saveStructure() {
    content.structure[location.pathname] = {
      order: directBlocks().map(block => block.dataset.siteStructureKey),
      hidden: directBlocks().filter(block => block.dataset.siteHidden === 'true').map(block => block.dataset.siteStructureKey)
    };
  }

  function directSelector(element) {
    const siblings = [...element.parentElement.children].filter(item => item.tagName === element.tagName);
    return `${element.tagName.toLowerCase()}:nth-of-type(${siblings.indexOf(element) + 1})`;
  }

  function addBlock() {
    const title = window.prompt('Название нового раздела');
    if (title === null || !title.trim()) return;
    const text = window.prompt('Текст нового раздела');
    if (text === null) return;
    const block = { id: crypto.randomUUID(), title: title.trim(), text: text.trim() };
    content.blocks[location.pathname] = [...(content.blocks[location.pathname] || []), block];
    applyBlocks();
    const element = page.querySelector(`[data-site-block="${CSS.escape(block.id)}"]`);
    if (element) element.dataset.siteStructureKey = `block:${block.id}`;
    saveStructure();
    showStructureControls();
  }

  function saveActiveText() {
    if (activeTextElement) {
      const key = activeTextElement.dataset.siteTextKey;
      if (key) content.texts[key] = activeTextElement.textContent.trim();
      activeTextElement.contentEditable = 'false';
      activeTextElement.classList.remove('site-edit-active');
      activeTextElement = null;
    }
  }

  async function save() {
    if (!loaded) {
      setStatus('Настройки сайта ещё загружаются. Попробуйте через секунду.', true);
      return;
    }
    saveActiveText();
    content.theme = {
      primary: toolbar.querySelector('#site-color-primary').value,
      page: toolbar.querySelector('#site-color-page').value,
      surface: toolbar.querySelector('#site-color-surface').value
    };
    if (!window.MoodleShell?.isAdminAuthenticated()) {
      setStatus('Войдите в аккаунт администратора, чтобы сохранить.', true);
      return;
    }
    setStatus('Сохраняю…');
    try {
      content = await window.MoodleShell.saveSiteContent(content);
      applyContent();
      setStatus('Изменения сохранены для всех посетителей.');
    } catch (error) {
      console.error('Не удалось сохранить содержимое сайта.', error);
      setStatus(error.message, true);
    }
  }

  async function load() {
    const config = window.SGC_SUPABASE_CONFIG;
    if (!config?.url || !config?.anonKey) {
      setStatus('Не заданы настройки Supabase.', true);
      return;
    }
    try {
      const response = await fetch(`${config.url.replace(/\/+$/, '')}/rest/v1/site_settings?id=eq.maintenance&select=content`, {
        headers: { apikey: config.anonKey }
      });
      if (!response.ok) throw new Error(`Supabase вернул HTTP ${response.status}.`);
      const rows = await response.json();
      const saved = rows[0]?.content;
      if (saved && typeof saved === 'object') {
        content = {
          version: 1,
          texts: saved.texts && typeof saved.texts === 'object' ? saved.texts : {},
          theme: { ...DEFAULT_THEME, ...(saved.theme || {}) },
          quiz: normalizeQuiz(saved.quiz),
          project: saved.project && typeof saved.project === 'object' ? saved.project : null,
          structure: normalizeStructure(saved.structure),
          blocks: normalizeBlocks(saved.blocks)
        };
        applyContent();
      }
    } catch (error) {
      console.error('Не удалось загрузить общие настройки сайта.', error);
      setStatus('Не удалось загрузить общие настройки сайта.', true);
      window.dispatchEvent(new CustomEvent('sgc-site-content-error', { detail: error }));
    } finally {
      loaded = true;
      toolbar.querySelector('#site-save').disabled = false;
    }
    toolbar.querySelector('#site-color-primary').value = safeColor(content.theme.primary, DEFAULT_THEME.primary);
    toolbar.querySelector('#site-color-page').value = safeColor(content.theme.page, DEFAULT_THEME.page);
    toolbar.querySelector('#site-color-surface').value = safeColor(content.theme.surface, DEFAULT_THEME.surface);
  }

  function safeColor(value, fallback) {
    return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  }

  function normalizeQuiz(raw) {
    if (!Array.isArray(raw) || !raw.length || raw.length > 100 || raw.some(question =>
      !question || typeof question.q !== 'string' || !question.q.trim() ||
      !Array.isArray(question.opts) || question.opts.length < 2 ||
      !question.opts.every(option => typeof option === 'string' && option.trim()) ||
      !Number.isInteger(question.a) || question.a < 0 || question.a >= question.opts.length ||
      typeof question.exp !== 'string'
    )) return DEFAULT_QUIZ;
    return raw;
  }

  function normalizeStructure(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw).map(([path, settings]) => [path, {
      order: Array.isArray(settings?.order) ? settings.order.filter(value => typeof value === 'string') : [],
      hidden: Array.isArray(settings?.hidden) ? settings.hidden.filter(value => typeof value === 'string') : []
    }]));
  }

  function normalizeBlocks(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw).map(([path, blocks]) => [path,
      Array.isArray(blocks) ? blocks.filter(block =>
        block && typeof block.id === 'string' && typeof block.title === 'string' && typeof block.text === 'string'
      ).slice(0, 100) : []
    ]));
  }

  toolbar.querySelector('#site-edit-text').addEventListener('click', toggleEditMode);
  toolbar.querySelector('#site-edit-structure').addEventListener('click', updateStructureMode);
  toolbar.querySelector('#site-save').addEventListener('click', save);
  toolbar.addEventListener('click', event => {
    if (event.target.matches('#site-add-block')) addBlock();
  });
  const addBlockButton = document.createElement('button');
  addBlockButton.id = 'site-add-block';
  addBlockButton.type = 'button';
  addBlockButton.textContent = 'Добавить раздел';
  toolbar.insertBefore(addBlockButton, toolbar.querySelector('#site-save'));
  document.addEventListener('click', event => {
    if (!editMode || !(event.target instanceof Element)) return;
    initializeTextKeys();
    const element = event.target.closest(TEXT_SELECTORS);
    if (!element || element.closest(excluded) || element.querySelector(TEXT_SELECTORS) || element.children.length) return;
    if (!editableElements().includes(element)) return;
    event.preventDefault();
    event.stopPropagation();
    if (activeTextElement && activeTextElement !== element) saveActiveText();
    activeTextElement = element;
    element.contentEditable = 'true';
    element.classList.add('site-edit-active');
    element.focus();
  }, true);
  window.addEventListener('moodle-admin-auth', event => {
    toolbar.hidden = !event.detail.authenticated;
    if (!event.detail.authenticated) {
      editMode = false;
      structureMode = false;
      editableElements().forEach(element => {
        element.contentEditable = 'false';
        element.classList.remove('site-editable', 'site-edit-active');
      });
    }
  });
  window.addEventListener('sgc-site-content-updated', event => {
    if (!event.detail || typeof event.detail !== 'object') return;
    content = {
      ...content,
      texts: event.detail.texts || {},
      theme: { ...DEFAULT_THEME, ...(event.detail.theme || {}) },
      quiz: normalizeQuiz(event.detail.quiz),
      project: event.detail.project && typeof event.detail.project === 'object' ? event.detail.project : null,
      structure: normalizeStructure(event.detail.structure),
      blocks: normalizeBlocks(event.detail.blocks)
    };
    applyContent();
    window.dispatchEvent(new CustomEvent('sgc-project-content-loaded', { detail: content.project }));
  });
  window.addEventListener('moodle-admin-auth', event => {
    if (event.detail.authenticated) toolbar.hidden = false;
  });
  toolbar.querySelector('#site-save').disabled = true;
  window.SGCContent = {
    getState: () => content,
    getQuiz: () => content.quiz,
    async saveProject(project) {
      if (!loaded) throw new Error('Общие настройки сайта ещё загружаются. Попробуйте через секунду.');
      if (!project || typeof project !== 'object' || Array.isArray(project)) throw new Error('Некорректное содержимое проекта.');
      content.project = project;
      return window.MoodleShell.saveSiteContent(content);
    },
    async saveQuiz(quiz) {
      if (!loaded) throw new Error('Общие настройки сайта ещё загружаются. Попробуйте через секунду.');
      if (normalizeQuiz(quiz) !== quiz) throw new Error('Проверьте тест: нужно 1–100 вопросов, у каждого — текст, не менее двух вариантов, индекс верного ответа и объяснение.');
      content.quiz = quiz;
      await window.MoodleShell.saveSiteContent(content);
    }
  };
  load();
})();
