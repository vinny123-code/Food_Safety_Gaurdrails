(() => {
  'use strict';

  const requiredApiVersion = 4;
  const originalFetch = window.fetch.bind(window);
  const errorMessage = 'This FoodBridge service is outdated. Restart it with START_WEBSITE.bat from this project folder.';

  const healthPromise = Promise.race([
    originalFetch('/api/health', { cache: 'no-store' }).then(response => {
      if (!response.ok) throw new Error('The FoodBridge service is unavailable.');
      return response.json();
    }),
    new Promise((_, reject) => window.setTimeout(() => reject(new Error('Health check timed out.')), 4000)),
  ]).catch(() => null);

  window.fetch = async (input, init) => {
    let url;
    try {
      url = new URL(typeof input === 'string' ? input : input.url, window.location.href);
    } catch (_) {
      return originalFetch(input, init);
    }

    if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/') || url.pathname === '/api/health') {
      return originalFetch(input, init);
    }

    const health = await healthPromise;
    if (health?.status === 'ok' && health.apiVersion === requiredApiVersion) {
      return originalFetch(input, init);
    }

    return new Response(JSON.stringify({ success: false, error: errorMessage }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const showOutdatedService = () => {
    healthPromise.then(health => {
      if (health?.status === 'ok' && health.apiVersion === requiredApiVersion) return;

      document.body.dataset.backendStatus = 'outdated';
      document.querySelectorAll('[data-live-metric], #globalMealCount').forEach(element => {
        element.textContent = 'Unavailable';
      });
      document.querySelectorAll('.activity-empty, .heatmap-empty, td').forEach(element => {
        if (/^loading|^checking/i.test(element.textContent.trim())) {
          element.textContent = 'Current records are unavailable until the updated service is running.';
        }
      });

      if (document.getElementById('backendUpdateNotice')) return;
      const notice = document.createElement('div');
      notice.id = 'backendUpdateNotice';
      notice.className = 'backend-update-notice';
      notice.setAttribute('role', 'alert');
      notice.textContent = health ? errorMessage : 'The FoodBridge service could not be verified. Start the updated server from this project folder before using data features.';
      Object.assign(notice.style, {
        position: 'relative', zIndex: '10000', padding: '0.9rem 1.25rem',
        background: '#fff4d6', color: '#533d00', borderBottom: '1px solid #ead28a',
        font: '500 0.95rem/1.45 system-ui, sans-serif', textAlign: 'center',
      });
      document.body.prepend(notice);
    });
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showOutdatedService, { once: true });
  else showOutdatedService();
})();
