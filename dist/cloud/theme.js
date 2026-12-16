// Match Resonance's local schedule, with a manual choice until the next change.
(() => {
  const key = 'zach-nono-theme-override';
  const root = document.documentElement;
  const color = document.querySelector('meta[name="theme-color"]');
  let override, timer;

  function load() {
    try { override = JSON.parse(localStorage.getItem(key)); }
    catch { /* Keep the in-memory choice when storage is unavailable. */ }
  }

  function nextBoundary(now) {
    const next = new Date(now);
    const hour = now.getHours();
    if (hour >= 19) next.setDate(next.getDate() + 1);
    next.setHours(hour >= 7 && hour < 19 ? 19 : 7, 0, 0, 0);
    return next.getTime();
  }

  function sync() {
    const now = new Date();
    const hour = now.getHours();
    const automatic = hour >= 7 && hour < 19 ? 'light' : 'dark';
    const manual = override?.expiresAt > now && ['light', 'dark'].includes(override.theme);
    const theme = manual ? override.theme : automatic;
    root.dataset.theme = theme;
    color.content = theme === 'dark' ? '#141416' : '#ffffff';
    document.querySelectorAll('gallery-theme').forEach(toggle => toggle.reflectTheme());
    clearTimeout(timer);
    timer = setTimeout(sync, nextBoundary(now) - now + 100);
  }

  // The gate and gallery replace each other and the gallery remounts after edits.
  customElements.define('gallery-theme', class extends HTMLElement {
    connectedCallback() {
      this.innerHTML = `
        <button id="theme-toggle" type="button" role="switch" aria-label="Dark mode">
          <svg class="sun" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="3.5" fill="currentColor"/>
            <path d="M12 2.5v2M12 19.5v2M4.5 4.5l1.4 1.4M18.1 18.1l1.4 1.4M2.5 12h2M19.5 12h2M4.5 19.5l1.4-1.4M18.1 5.9l1.4-1.4"/>
          </svg>
          <svg class="moon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20.8 17.2A10.5 10.5 0 0 1 9 1.9a10.5 10.5 0 1 0 11.8 15.3Z"/>
          </svg>
        </button>`;
      this.button = this.querySelector('button');
      this.button.onclick = () => {
        const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
        override = {theme, expiresAt: nextBoundary(new Date())};
        try { localStorage.setItem(key, JSON.stringify(override)); } catch {}
        sync();
      };
      this.reflectTheme();
    }

    reflectTheme() {
      const dark = root.dataset.theme === 'dark';
      this.button.setAttribute('aria-checked', String(dark));
      this.button.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    }
  });

  load();
  sync();
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) { load(); sync(); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
})();
