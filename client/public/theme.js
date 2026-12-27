// Runs before the page is drawn, so the wrong theme never flashes. A separate file, because the
// content security policy refuses inline scripts.
(function () {
  let theme;
  try {
    theme = localStorage.getItem('opsrelay.theme');
  } catch {
    // Storage can be blocked. The system setting still applies.
  }
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  document.documentElement.dataset.theme = theme;
})();
