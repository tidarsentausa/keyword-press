import { useEffect, useState } from 'react';
import { BookmarkIcon, ClockIcon, InstallIcon, MoonIcon, PressMarkIcon, SunIcon } from './icons.jsx';

function BookmarkButton() {
  const [toast, setToast] = useState('');
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const onBeforeInstall = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleClick = () => {
    if (installPrompt) {
      installPrompt.prompt();
      installPrompt.userChoice
        ?.then((choice) => {
          if (choice.outcome === 'accepted') setInstallPrompt(null);
        })
        .catch(() => {});
      return;
    }
    const agent = navigator.userAgent.toLowerCase();
    const isMac = /macintosh|mac os x/.test(agent);
    const isMobile = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(agent);
    setToast(
      isMobile
        ? "Tap Share, then Add to Home Screen."
        : isMac
          ? 'Press \u2318+D to bookmark.'
          : 'Press Ctrl+D to bookmark.'
    );
  };

  const canInstall = Boolean(installPrompt);

  return (
    <div className="bookmark-wrap">
      <button
        type="button"
        onClick={handleClick}
        className="masthead-link masthead-bookmark"
        aria-label={canInstall ? 'Install app' : 'Bookmark this page'}
      >
        {canInstall ? <InstallIcon className="icon icon-sm" /> : <BookmarkIcon className="icon icon-sm" />}
        <span>{canInstall ? 'Install app' : 'Bookmark'}</span>
      </button>
      {toast && (
        <div className="bookmark-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

export default function Header({ onOpenHistory, theme = 'light', onToggleTheme }) {
  const isDark = theme === 'dark';
  const themeAction = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <header className="masthead">
      <div className="container masthead-inner">
        <a href="#top" className="brand" aria-label="Keyword Press home">
          <span className="brand-mark">
            <PressMarkIcon className="icon" />
          </span>
          <span className="wordmark">
            Keyword <span className="wordmark-block">Press</span>
          </span>
        </a>
        <nav className="masthead-nav" aria-label="Main">
          <BookmarkButton />
          <button
            type="button"
            className="masthead-link theme-toggle"
            onClick={onToggleTheme}
            aria-label={themeAction}
            title={themeAction}
          >
            {isDark ? <SunIcon className="icon icon-sm" /> : <MoonIcon className="icon icon-sm" />}
            <span className="theme-toggle-label">{isDark ? 'Light' : 'Dark'}</span>
          </button>
          <button type="button" className="masthead-link" onClick={onOpenHistory}>
            <ClockIcon className="icon icon-sm" />
            <span>History</span>
          </button>
          <a href="#how" className="masthead-link masthead-hide-mobile">
            How it works
          </a>
        </nav>
      </div>
    </header>
  );
}
