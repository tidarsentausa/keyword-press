/* Applies the saved theme before first paint so dark mode does not flash light. */
(function () {
  var theme = 'light';
  try {
    var stored = localStorage.getItem('keyword_press_theme');
    if (stored === 'light' || stored === 'dark') {
      theme = stored;
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      theme = 'dark';
    }
  } catch (error) {
    theme = 'light';
  }
  document.documentElement.dataset.theme = theme;
})();
