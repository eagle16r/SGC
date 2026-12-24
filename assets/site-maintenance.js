(function () {
  const DEFAULT_MESSAGE = 'Сайт временно закрыт на обслуживание. Пожалуйста, зайдите позже.';
  const SESSION_KEY = 'sgc-admin-auth-session';
  const body = document.body;
  const screen = document.createElement('main');
  screen.id = 'maintenance-screen';
  screen.hidden = true;
  screen.setAttribute('role', 'status');
  screen.setAttribute('aria-live', 'polite');
  screen.innerHTML = '<section><h1>Сайт временно закрыт</h1><p></p></section>';
  body.append(screen);

  let maintenance = { enabled: false, message: DEFAULT_MESSAGE };
  let adminAuthenticated = Boolean(window.MoodleShell?.isAdminAuthenticated());
  let ready = false;
  let refreshInFlight = false;

  function render() {
    const closed = ready && maintenance.enabled && !adminAuthenticated;
    body.dataset.maintenanceState = ready ? (closed ? 'closed' : 'open') : 'checking';
    screen.hidden = !closed;
    screen.querySelector('p').textContent = maintenance.message || DEFAULT_MESSAGE;
  }

  async function validateSavedAdminSession(config) {
    let session;
    try {
      session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    } catch (error) {
      console.warn('Не удалось прочитать сессию администратора для режима обслуживания.', error);
      return false;
    }
    if (!session?.accessToken) return false;

    const request = async accessToken => fetch(`${config.url}/auth/v1/user`, {
      headers: { apikey: config.anonKey, Authorization: `Bearer ${accessToken}` }
    });
    let response = await request(session.accessToken);
    if (response.status === 401 && session.refreshToken) {
      response = await fetch(`${config.url}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { apikey: config.anonKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: session.refreshToken })
      });
      if (response.ok) {
        const refreshed = await response.json();
        session = {
          accessToken: refreshed.access_token,
          refreshToken: refreshed.refresh_token,
          expiresAt: Date.now() + (refreshed.expires_in || 3600) * 1000
        };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
        response = await request(session.accessToken);
      }
    }
    if (!response.ok) return false;
    const user = await response.json();
    return user.email?.toLowerCase() === config.adminEmail.trim().toLowerCase();
  }

  async function refresh() {
    if (refreshInFlight) return;
    refreshInFlight = true;
    const config = window.SGC_SUPABASE_CONFIG;
    if (!config?.url || !config?.anonKey || !config?.adminEmail) {
      ready = true;
      render();
      console.error('Режим обслуживания недоступен: заполните настройки Supabase.');
      refreshInFlight = false;
      return;
    }
    try {
      const response = await fetch(`${config.url.replace(/\/+$/, '')}/rest/v1/site_settings?id=eq.maintenance&select=maintenance_enabled,maintenance_message`, {
        headers: { apikey: config.anonKey }
      });
      if (!response.ok) throw new Error(`Supabase вернул HTTP ${response.status}.`);
      const rows = await response.json();
      if (!Array.isArray(rows) || !rows[0] || typeof rows[0].maintenance_enabled !== 'boolean') {
        throw new Error('Не найдена настройка site_settings. Выполните supabase/maintenance-mode.sql.');
      }
      maintenance = {
        enabled: rows[0].maintenance_enabled,
        message: typeof rows[0].maintenance_message === 'string' ? rows[0].maintenance_message : DEFAULT_MESSAGE
      };
      if (maintenance.enabled && !adminAuthenticated && !window.MoodleShell) {
        adminAuthenticated = await validateSavedAdminSession(config);
      }
      ready = true;
      render();
      window.dispatchEvent(new CustomEvent('sgc-maintenance-status', { detail: maintenance }));
    } catch (error) {
      ready = true;
      render();
      console.error('Не удалось загрузить режим обслуживания; сайт оставлен доступным.', error);
      window.dispatchEvent(new CustomEvent('sgc-maintenance-error', { detail: error }));
    } finally {
      refreshInFlight = false;
    }
  }

  window.SGCMaintenance = { refresh, getState: () => ({ ...maintenance }) };
  window.addEventListener('moodle-admin-auth', event => {
    adminAuthenticated = Boolean(event.detail.authenticated);
    render();
  });
  window.addEventListener('sgc-maintenance-updated', event => {
    if (event.detail && typeof event.detail.maintenance_enabled === 'boolean') {
      maintenance = {
        enabled: event.detail.maintenance_enabled,
        message: typeof event.detail.maintenance_message === 'string' ? event.detail.maintenance_message : DEFAULT_MESSAGE
      };
      ready = true;
      render();
      window.dispatchEvent(new CustomEvent('sgc-maintenance-status', { detail: maintenance }));
    }
  });
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });
  window.setInterval(refresh, 30000);
  render();
  refresh();
})();
