(() => {
  'use strict';

  const root = document.documentElement;
  const theme = document.querySelector('.theme-toggle');
  const system = matchMedia('(prefers-color-scheme: dark)');
  const dark = () => root.dataset.theme ? root.dataset.theme === 'dark' : system.matches;

  function nameThemeAction() {
    theme.classList.toggle('to-dark', !dark());
    theme.title = dark() ? 'Switch to light mode' : 'Switch to dark mode';
    theme.setAttribute('aria-label', theme.title);
  }

  theme.hidden = false;
  nameThemeAction();
  system.addEventListener('change', nameThemeAction);
  theme.addEventListener('click', () => {
    root.dataset.theme = dark() ? 'light' : 'dark';
    try {
      localStorage.setItem('theme', root.dataset.theme);
    } catch {
      // The switch also works without persistent storage.
    }
    nameThemeAction();
  });
})();
