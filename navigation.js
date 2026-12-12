(() => {
  const darkStyle = document.getElementById('dark-theme');
  const system = matchMedia('(prefers-color-scheme: dark)');
  const menu = document.querySelector('.nav-explore');
  const toggle = document.createElement('button');
  const reset = document.createElement('button');

  function renderTheme() {
    const manual = darkStyle.media !== system.media;
    const dark = manual ? darkStyle.media === 'all' : system.matches;
    toggle.setAttribute('aria-pressed', String(dark));
    toggle.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    reset.hidden = !manual;
  }

  function applyTheme(theme) {
    darkStyle.media = theme === 'dark' ? 'all' : theme === 'light' ? 'not all' : system.media;
    renderTheme();
  }

  function chooseTheme(theme) {
    applyTheme(theme);
    try {
      if (theme) localStorage.setItem('theme', theme);
      else localStorage.removeItem('theme');
    } catch { /* The switch still works when storage is blocked. */ }
  }

  // The stylesheet follows the OS automatically until the visitor overrides it.
  system.addEventListener('change', renderTheme);
  window.addEventListener('storage', event => {
    if (event.key === 'theme' || event.key === null) applyTheme(event.newValue);
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      try { applyTheme(localStorage.getItem('theme')); } catch {}
    }
  });

  if (!menu) return;
  toggle.type = 'button';
  toggle.className = 'theme-toggle';
  toggle.setAttribute('aria-label', 'Dark mode');
  toggle.innerHTML = `
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path class="moon" d="M20.85 13.7A9 9 0 0 1 10.3 3.15a9 9 0 1 0 10.55 10.55Z"/>
      <g class="sun">
        <circle cx="12" cy="12" r="4"/>
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41m0-14.14-1.41 1.41M6.34 17.66l-1.41 1.41"/>
      </g>
    </svg>`;
  toggle.addEventListener('click', () => chooseTheme(toggle.getAttribute('aria-pressed') === 'true' ? 'light' : 'dark'));

  reset.type = 'button';
  reset.textContent = 'Use system theme';
  reset.addEventListener('click', () => {
    chooseTheme(null);
    menu.open = false;
    menu.querySelector('summary').focus();
  });
  renderTheme();
  menu.querySelector('.nav-popover').append(reset);
  menu.parentElement.append(toggle);

  document.addEventListener('pointerdown', event => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) menu.open = false;
  });
  document.addEventListener('focusin', event => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
})();
