import { useEffect, useMemo, useRef, useState } from 'react';
import { getTreeGroups } from '../lib/analysis.js';
import { copyToClipboard, downloadCsv, formatForClipboard } from '../lib/export.js';
import ShareButtons from './ShareButtons.jsx';
import { AllintitleModal, NegativeListModal, SerpPreviewModal } from './modals.jsx';
import {
  CopyIcon,
  DownloadIcon,
  ExpandIcon,
  ExternalSearchIcon,
  EyeIcon,
  ListIcon,
  MinusCircleIcon,
  SearchIcon,
  SpinnerIcon,
  TreeIcon,
} from './icons.jsx';

const MAX_VISIBLE_ROWS = 500;

const INTENT_BADGE = {
  transactional: 'badge badge-coral',
  commercial: 'badge badge-blue',
  informational: 'badge badge-mint',
  navigational: 'badge badge-orange',
  mixed: 'badge badge-neutral',
};

function intentBadgeClass(intent) {
  return INTENT_BADGE[intent] || INTENT_BADGE.mixed;
}

function scoreBarClass(score) {
  if (score > 1000) return 'is-blue';
  if (score > 600) return 'is-ink';
  return 'is-soft';
}

function wordCount(keyword) {
  return keyword.split(/\s+/).filter(Boolean).length;
}

export default function ResultsPanel({
  results,
  seedKeyword,
  language,
  isSearching,
  isFullWidth = false,
  onToggleFullWidth,
}) {
  const [filter, setFilter] = useState('');
  const [exclude, setExclude] = useState('');
  const [minWords, setMinWords] = useState(1);
  const [exportIntent, setExportIntent] = useState('all');
  const [previewKeyword, setPreviewKeyword] = useState(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [view, setView] = useState('list');
  const [sortBy, setSortBy] = useState('relevance');
  const [sortDesc, setSortDesc] = useState(true);
  const [selected, setSelected] = useState(() => new Set());
  const [modal, setModal] = useState('none');
  const [flash, setFlash] = useState('');

  const copyRef = useRef(null);
  const selectAllRef = useRef(null);
  const flashTimer = useRef(null);

  const showFlash = (message) => {
    setFlash(message);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(''), 2600);
  };

  useEffect(() => () => clearTimeout(flashTimer.current), []);

  // A new search clears the result list: also clear any previous selection.
  useEffect(() => {
    if (results.length === 0) setSelected(new Set());
  }, [results.length]);

  // Close the copy dropdown when clicking elsewhere.
  useEffect(() => {
    if (!copyOpen) return undefined;
    const onDown = (event) => {
      if (copyRef.current && !copyRef.current.contains(event.target)) setCopyOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [copyOpen]);

  const filtered = useMemo(() => {
    const includes = filter
      .toLowerCase()
      .split(',')
      .map((token) => token.trim())
      .filter(Boolean);
    const excludes = exclude
      .toLowerCase()
      .split(',')
      .map((token) => token.trim())
      .filter(Boolean);

    return results
      .filter((row) => {
        const keyword = row.keyword.toLowerCase();
        if (includes.length > 0 && !includes.some((token) => keyword.includes(token))) return false;
        if (excludes.length > 0 && excludes.some((token) => keyword.includes(token))) return false;
        return wordCount(row.keyword) >= minWords;
      })
      .sort((a, b) => {
        let av;
        let bv;
        if (sortBy === 'relevance') {
          av = a.relevance || 0;
          bv = b.relevance || 0;
        } else if (sortBy === 'intent') {
          av = a.intent || 'mixed';
          bv = b.intent || 'mixed';
        } else {
          av = a.keyword.toLowerCase();
          bv = b.keyword.toLowerCase();
        }
        if (av < bv) return sortDesc ? 1 : -1;
        if (av > bv) return sortDesc ? -1 : 1;
        return 0;
      });
  }, [results, filter, exclude, minWords, sortBy, sortDesc]);

  const visibleRows = useMemo(() => filtered.slice(0, MAX_VISIBLE_ROWS), [filtered]);

  const treeGroups = useMemo(
    () => (view === 'tree' ? getTreeGroups(filtered, language, seedKeyword) : {}),
    [filtered, view, language, seedKeyword]
  );

  const allVisibleSelected = filtered.length > 0 && filtered.every((row) => selected.has(row.keyword));
  const someVisibleSelected = filtered.some((row) => selected.has(row.keyword));

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected && !allVisibleSelected;
    }
  }, [someVisibleSelected, allVisibleSelected]);

  const toggleSelect = (keyword) => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(keyword)) next.delete(keyword);
      else next.add(keyword);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelected(allVisibleSelected ? new Set() : new Set(filtered.map((row) => row.keyword)));
  };

  const handleSort = (column) => {
    if (sortBy === column) setSortDesc((previous) => !previous);
    else {
      setSortBy(column);
      setSortDesc(true);
    }
  };

  const handleCopy = async (format) => {
    if (filtered.length === 0) return;
    try {
      await copyToClipboard(formatForClipboard(filtered, format));
      setCopyOpen(false);
      showFlash('Copied');
    } catch {
      setCopyOpen(false);
      showFlash('Copy failed');
    }
  };

  const handleDownloadCsv = () => {
    if (filtered.length === 0) return;
    const count = downloadCsv(filtered, seedKeyword, exportIntent);
    if (count === 0) showFlash(`No keywords found with intent: ${exportIntent}`);
    else showFlash(`Exported ${count} rows`);
  };

  const shareUrl = seedKeyword
    ? `${window.location.origin}${window.location.pathname}?q=${encodeURIComponent(seedKeyword)}`
    : undefined;

  const hasResults = results.length > 0;
  const isEmpty = !hasResults && !isSearching;
  const selectedKeywords = Array.from(selected);
  const allintitleKeywords = selected.size > 0 ? selectedKeywords : filtered.slice(0, 100).map((row) => row.keyword);
  const sortArrow = (column) => (sortBy === column ? <span className="sort-arrow">{sortDesc ? '↓' : '↑'}</span> : null);

  return (
    <div
      className={`panel results-panel ${isSearching ? 'is-searching' : ''} ${isFullWidth ? 'is-full' : ''} ${isEmpty ? 'is-empty' : ''}`}
      data-impeccable-ignore="hard-offset-shadow"
    >
      {previewKeyword && <SerpPreviewModal keyword={previewKeyword} onClose={() => setPreviewKeyword(null)} />}
      {modal === 'negative' && <NegativeListModal keywords={selectedKeywords} onClose={() => setModal('none')} />}
      {modal === 'allintitle' && <AllintitleModal keywords={allintitleKeywords} onClose={() => setModal('none')} />}

      <div className="results-toolbar">
        <div className="results-topline">
          <div className="results-title-wrap">
            <h2 className="results-title">Keyword results</h2>
            <span className="count-badge" title="Keywords matching the current filters">
              {filtered.length.toLocaleString()}
            </span>
            {flash && (
              <span className="flash-msg" role="status">
                {flash}
              </span>
            )}
          </div>

          <div className="results-top-actions">
            {onToggleFullWidth && (
              <button
                type="button"
                className={`btn btn-sm ${isFullWidth ? 'btn-primary' : 'btn-ghost'}`}
                onClick={onToggleFullWidth}
                title="Toggle full width"
              >
                <ExpandIcon className="icon icon-sm" />
                <span className="hide-sm">{isFullWidth ? 'Standard' : 'Wide'}</span>
              </button>
            )}

            <div className="dropdown" ref={copyRef}>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setCopyOpen((open) => !open)}
                disabled={filtered.length === 0}
                aria-haspopup="menu"
                aria-expanded={copyOpen}
              >
                <CopyIcon className="icon icon-sm" />
                Copy
              </button>
              {copyOpen && (
                <div className="dropdown-menu" role="menu">
                  <button type="button" role="menuitem" className="dropdown-item" onClick={() => handleCopy('broad')}>
                    Copy broad match
                  </button>
                  <button type="button" role="menuitem" className="dropdown-item" onClick={() => handleCopy('exact')}>
                    Copy [exact match]
                  </button>
                  <button type="button" role="menuitem" className="dropdown-item" onClick={() => handleCopy('phrase')}>
                    Copy &quot;phrase match&quot;
                  </button>
                  <button type="button" role="menuitem" className="dropdown-item" onClick={() => handleCopy('hashtags')}>
                    Copy as #hashtags
                  </button>
                </div>
              )}
            </div>

            <div className="segmented" role="group" aria-label="Result view">
              <button
                type="button"
                className={`segmented-btn ${view === 'list' ? 'is-active' : ''}`}
                onClick={() => setView('list')}
                title="List view"
                aria-label="List view"
                aria-pressed={view === 'list'}
              >
                <ListIcon className="icon icon-sm" />
              </button>
              <button
                type="button"
                className={`segmented-btn ${view === 'tree' ? 'is-active' : ''}`}
                onClick={() => setView('tree')}
                title="Tree view"
                aria-label="Tree view"
                aria-pressed={view === 'tree'}
              >
                <TreeIcon className="icon icon-sm" />
              </button>
            </div>
          </div>
        </div>

        <div className="results-filters">
          <div className="input-wrap">
            <SearchIcon className="input-icon icon icon-sm" />
            <input
              type="text"
              className="text-input"
              placeholder="Filter (comma = OR)…"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              aria-label="Filter keywords"
            />
          </div>
          <div className="input-wrap">
            <MinusCircleIcon className="input-icon input-icon-danger icon icon-sm" />
            <input
              type="text"
              className="text-input"
              placeholder="Exclude (comma = OR)…"
              value={exclude}
              onChange={(event) => setExclude(event.target.value)}
              aria-label="Exclude keywords"
            />
          </div>
          <div className="select-wrap words-wrap">
            <select
              className="select words-select"
              value={minWords}
              onChange={(event) => setMinWords(Number(event.target.value))}
              title="Minimum word count"
              aria-label="Minimum word count"
            >
              {[1, 2, 3, 4, 5].map((count) => (
                <option key={count} value={count}>
                  {count}+ words
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="results-utility">
          {selected.size > 0 && (
            <>
              <button type="button" className="btn btn-sm btn-danger-soft" onClick={() => setModal('negative')}>
                Negative list ({selected.size})
              </button>
              <span className="divider" aria-hidden="true" />
            </>
          )}
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setModal('allintitle')}
            disabled={results.length === 0}
          >
            Bulk allintitle
          </button>

          {seedKeyword && hasResults && (
            <div className="share-inline-wrap">
              <ShareButtons url={shareUrl} title={`Keyword research: ${seedKeyword}`} layout="inline" />
            </div>
          )}

          <div className="utility-spacer" />

          <div className="select-wrap export-wrap">
            <select
              className="select export-select"
              value={exportIntent}
              onChange={(event) => setExportIntent(event.target.value)}
              aria-label="Export intent filter"
            >
              <option value="all">Export all</option>
              <option value="informational">Informational (how-to)</option>
              <option value="commercial">Commercial (best, vs)</option>
              <option value="transactional">Transactional (buy)</option>
              <option value="navigational">Navigational</option>
            </select>
          </div>
          <button type="button" className="btn btn-sm btn-primary" onClick={handleDownloadCsv} disabled={filtered.length === 0}>
            <DownloadIcon className="icon icon-sm" />
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      <div className="results-body">
        {view === 'list' ? (
          <table className="results-table">
            <thead>
              <tr>
                <th className="col-check">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    className="checkbox"
                    onChange={toggleSelectAll}
                    checked={allVisibleSelected}
                    disabled={filtered.length === 0}
                    aria-label="Select all filtered keywords"
                  />
                </th>
                <th className="col-keyword">
                  <button type="button" className="th-sort" onClick={() => handleSort('keyword')}>
                    Keyword {sortArrow('keyword')}
                  </button>
                </th>
                <th className="col-intent hide-sm">
                  <button type="button" className="th-sort" onClick={() => handleSort('intent')}>
                    Intent {sortArrow('intent')}
                  </button>
                </th>
                <th className="col-score hide-sm">
                  <button type="button" className="th-sort" onClick={() => handleSort('relevance')}>
                    Score {sortArrow('relevance')}
                  </button>
                </th>
                <th className="col-action">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => {
                const score = row.relevance || 0;
                const isSelected = selected.has(row.keyword);
                return (
                  <tr key={row.keyword} className={isSelected ? 'is-selected' : ''}>
                    <td className="col-check">
                      <input
                        type="checkbox"
                        className="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(row.keyword)}
                        aria-label={`Select ${row.keyword}`}
                      />
                    </td>
                    <td className="col-keyword">
                      <span className="keyword-text">{row.keyword}</span>
                    </td>
                    <td className="col-intent hide-sm">
                      <span className={intentBadgeClass(row.intent)}>{row.intent || 'mixed'}</span>
                    </td>
                    <td className="col-score hide-sm">
                      <div className="score-wrap" title={`Relevance score ${score} of 1400`}>
                        <div className="score-track">
                          <div
                            className={`score-fill ${scoreBarClass(score)}`}
                            style={{ width: `${Math.min((score / 1400) * 100, 100)}%` }}
                          />
                        </div>
                        <span className="score-number">{score}</span>
                      </div>
                    </td>
                    <td className="col-action">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          title="Search result preview"
                          aria-label={`Search result preview for ${row.keyword}`}
                          onClick={() => setPreviewKeyword(row.keyword)}
                        >
                          <EyeIcon className="icon icon-sm" />
                        </button>
                        <a
                          className="icon-btn"
                          href={`https://www.google.com/search?q=allintitle:"${encodeURIComponent(row.keyword)}"`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Check allintitle on Google"
                          aria-label={`Check allintitle for ${row.keyword}`}
                        >
                          <ExternalSearchIcon className="icon icon-sm" />
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!hasResults && isSearching && (
                <tr>
                  <td colSpan={5} className="empty-cell">
                    <span className="empty-state">
                      <SpinnerIcon className="icon icon-sm spin" /> Scraping autocomplete suggestions…
                    </span>
                  </td>
                </tr>
              )}
              {isEmpty && (
                <tr>
                  <td colSpan={5} className="empty-cell">
                    Pick a seed and press Generate keywords. Use * for wildcard searches.
                  </td>
                </tr>
              )}
              {hasResults && filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-cell">
                    No keywords match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <div className="tree-view">
            {!hasResults && isSearching && (
              <div className="empty-cell">
                <span className="empty-state">
                  <SpinnerIcon className="icon icon-sm spin" /> Scraping autocomplete suggestions…
                </span>
              </div>
            )}
            {isEmpty && (
              <div className="empty-cell">Pick a seed and press Generate keywords. Use * for wildcard searches.</div>
            )}
            {hasResults && filtered.length === 0 && <div className="empty-cell">No keywords match these filters.</div>}
            {hasResults &&
              Object.entries(treeGroups).map(([topic, rows]) => (
                <section key={topic} className="tree-group">
                  <h3 className="tree-heading">
                    {topic} <span className="tree-count">({rows.length})</span>
                  </h3>
                  <div className="tree-grid">
                    {rows.map((row) => (
                      <div key={row.keyword} className={`tree-row ${selected.has(row.keyword) ? 'is-selected' : ''}`}>
                        <input
                          type="checkbox"
                          className="checkbox checkbox-sm"
                          checked={selected.has(row.keyword)}
                          onChange={() => toggleSelect(row.keyword)}
                          aria-label={`Select ${row.keyword}`}
                        />
                        <span className="tree-keyword">{row.keyword}</span>
                        <button
                          type="button"
                          className="icon-btn tree-preview"
                          title="Search result preview"
                          aria-label={`Search result preview for ${row.keyword}`}
                          onClick={() => setPreviewKeyword(row.keyword)}
                        >
                          <EyeIcon className="icon icon-sm" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
          </div>
        )}
      </div>

      {filtered.length > MAX_VISIBLE_ROWS && (
        <div className="results-footnote">
          Showing top {MAX_VISIBLE_ROWS} results. Download CSV for all {filtered.length.toLocaleString()}.
        </div>
      )}
    </div>
  );
}
