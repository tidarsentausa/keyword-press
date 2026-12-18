import { useEffect, useRef, useState } from 'react';
import Header from './components/Header.jsx';
import SearchForm from './components/SearchForm.jsx';
import StatusBanner from './components/StatusBanner.jsx';
import ResultsPanel from './components/ResultsPanel.jsx';
import MarketIntel from './components/MarketIntel.jsx';
import { IntentProfile, NgramTopics, TopicCloud } from './components/AnalysisPanels.jsx';
import SessionStats from './components/SessionStats.jsx';
import LandingContent from './components/LandingContent.jsx';
import Footer from './components/Footer.jsx';
import HistoryDrawer from './components/HistoryDrawer.jsx';
import { LegalModal } from './components/modals.jsx';
import { generateKeywords } from './lib/engine.js';
import { readProjectFile, saveProjectFile } from './lib/export.js';
import { applyTheme, getInitialTheme, storeTheme } from './lib/theme.js';

const DEFAULT_CONFIG = {
  seed: '',
  service: 'google',
  language: 'en',
  country: 'us',
  mode: 'keywords',
  scanType: 'suffix',
};

const HISTORY_KEY = 'keyword_history';

export default function App() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [results, setResults] = useState([]);
  const [contextData, setContextData] = useState(undefined);
  const [history, setHistory] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isRecursive, setIsRecursive] = useState(false);
  const [progress, setProgress] = useState({ completed: 0, count: 0, pending: 0 });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [legalModal, setLegalModal] = useState(null);
  const [isWide, setIsWide] = useState(false);
  const [theme, setTheme] = useState(() => getInitialTheme());

  const abortRef = useRef(null);
  const resultsRef = useRef([]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const handleToggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    storeTheme(next);
    applyTheme(next);
    setTheme(next);
  };

  // Restore history and prefill the seed from ?q= or ?seed= links.
  useEffect(() => {
    try {
      const stored = localStorage.getItem(HISTORY_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) setHistory(parsed);
      }
    } catch {
      /* ignore corrupted history */
    }
    const params = new URLSearchParams(window.location.search);
    const seedFromUrl = params.get('q') || params.get('seed');
    if (seedFromUrl) {
      setConfig((previous) => ({ ...previous, seed: seedFromUrl }));
      setNotice('Seed keyword loaded from the link. Press Generate keywords to run it.');
    }
  }, []);

  const persistHistory = (next) => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      /* storage can be unavailable in private mode */
    }
  };

  const addHistoryEntry = (entryConfig, count) => {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      config: { ...entryConfig },
      count,
    };
    setHistory((previous) => {
      const next = [entry, ...previous].slice(0, 10);
      persistHistory(next);
      return next;
    });
  };

  const handleConfigChange = (field, value) => {
    setConfig((previous) => ({ ...previous, [field]: value }));
  };

  const handleSearch = async () => {
    const seed = config.seed.trim();
    if (!seed || isSearching) return;
    const runConfig = { ...config, seed };

    setConfig(runConfig);
    setError('');
    setNotice('');
    setResults([]);
    resultsRef.current = [];
    setContextData(undefined);
    setIsSearching(true);
    setProgress({ completed: 0, count: 0, pending: 0 });

    const controller = new AbortController();
    abortRef.current = controller;

    window.setTimeout(() => {
      document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);

    try {
      const outcome = await generateKeywords(runConfig, {
        recursive: isRecursive,
        signal: controller.signal,
        onProgress: (update) => {
          if (controller.signal.aborted) return;
          resultsRef.current = update.results;
          setResults(update.results);
          setProgress({ completed: update.completed, count: update.results.length, pending: update.pending });
        },
      });
      if (!controller.signal.aborted) {
        resultsRef.current = outcome.results;
        setResults(outcome.results);
        setProgress((previous) => ({ ...previous, pending: 0, count: outcome.results.length }));
        if (outcome.limitReached) {
          setNotice(
            'Result limit reached (10,000 keywords). Turn off Recursive mode or use a narrower seed for a smaller list.'
          );
        } else if (outcome.rateLimited) {
          setNotice(
            'Some requests were rate-limited by the data source, so these results may be partial. Wait a moment and run it again for more.'
          );
        }
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setError(err?.message || 'Something went wrong while collecting keywords.');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsSearching(false);
        addHistoryEntry(runConfig, resultsRef.current.length);
      }
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleSaveProject = () => {
    saveProjectFile({
      config,
      results,
      history,
      contextData,
      timestamp: Date.now(),
    });
  };

  const handleLoadProject = async (file) => {
    try {
      const project = await readProjectFile(file);
      const nextConfig = { ...DEFAULT_CONFIG, ...project.config };
      setConfig(nextConfig);
      setResults(project.results);
      resultsRef.current = project.results;
      setContextData(project.contextData);
      if (Array.isArray(project.history)) {
        setHistory(project.history);
        persistHistory(project.history);
      }
      setError('');
      setNotice(`Project loaded: ${project.results.length.toLocaleString()} keywords restored.`);
    } catch (err) {
      setError(err?.message || 'Failed to load project file. It might be corrupted.');
    }
  };

  const handleRestoreHistory = (entry) => {
    abortRef.current?.abort();
    setConfig({ ...DEFAULT_CONFIG, ...entry.config });
    setShowHistory(false);
    setResults([]);
    resultsRef.current = [];
    setContextData(undefined);
    setError('');
    setNotice(`Restored settings for "${entry.config?.seed}". Press Generate keywords to run it again.`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteHistory = (id) => {
    setHistory((previous) => {
      const next = previous.filter((entry) => entry.id !== id);
      persistHistory(next);
      return next;
    });
  };

  const searchFormProps = {
    config,
    onConfigChange: handleConfigChange,
    onSearch: handleSearch,
    onStop: handleStop,
    onSaveProject: handleSaveProject,
    onLoadProject: handleLoadProject,
    isSearching,
    isRecursive,
    onToggleRecursive: setIsRecursive,
  };

  return (
    <div className="app" id="top">
      <Header onOpenHistory={() => setShowHistory(true)} theme={theme} onToggleTheme={handleToggleTheme} />

      <main className="main">
        {!isWide ? (
          <section className="hero" aria-label="Keyword search">
            <div className="container">
              <div className="hero-copy">
                <h1 className="hero-title">Long-tail keywords, hot off the press.</h1>
                <p className="hero-lede">
                  Mine live autocomplete from Google, YouTube, Bing and Wikipedia in one sheet.
                </p>
              </div>
              <SearchForm {...searchFormProps} />
            </div>
          </section>
        ) : (
          <section className="wide-search" aria-label="Keyword search">
            <div className="container">
              <SearchForm {...searchFormProps} />
            </div>
          </section>
        )}

        <section id="results" className={`${isWide ? 'container-wide' : 'container'} results-zone`}>
          <div className={isWide ? 'results-full' : 'results-grid'}>
            <div className="results-main">
              <StatusBanner
                isSearching={isSearching}
                progress={progress}
                error={error}
                notice={notice}
                onDismissNotice={() => setNotice('')}
                onStop={handleStop}
              />
              <ResultsPanel
                results={results}
                seedKeyword={config.seed}
                language={config.language}
                isSearching={isSearching}
                isFullWidth={isWide}
                onToggleFullWidth={() => setIsWide((previous) => !previous)}
              />
            </div>

            {!isWide && (
              <aside className="sidebar" aria-label="Keyword analysis">
                {results.length > 0 && (
                  <>
                    <MarketIntel config={config} contextData={contextData} setContextData={setContextData} />
                    <TopicCloud results={results} language={config.language} />
                    <NgramTopics results={results} language={config.language} />
                    <IntentProfile results={results} />
                  </>
                )}
                <SessionStats config={config} results={results} isRecursive={isRecursive} />
              </aside>
            )}
          </div>
        </section>

        {!isWide && <LandingContent />}
      </main>

      {!isWide && <Footer onOpenLegal={setLegalModal} />}

      <HistoryDrawer
        open={showHistory}
        history={history}
        onClose={() => setShowHistory(false)}
        onRestore={handleRestoreHistory}
        onDelete={handleDeleteHistory}
      />

      {legalModal && <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />}
    </div>
  );
}
