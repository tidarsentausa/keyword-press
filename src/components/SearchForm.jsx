import { useRef } from 'react';
import { LANGUAGES, REGIONS, SERVICES } from '../config/locale.js';
import { DownloadIcon, SearchIcon, StopIcon, UploadIcon } from './icons.jsx';

const MODES = [
  { value: 'keywords', label: 'Standard (A-Z)' },
  { value: 'questions', label: 'Questions (who, what)' },
  { value: 'comparison', label: 'Comparison (vs, or)' },
];

const SCAN_TYPES = [
  { value: 'suffix', label: 'Suffix (A B…)' },
  { value: 'prefix', label: 'Prefix (…A B)' },
  { value: 'both', label: 'Both' },
];

export default function SearchForm({
  config,
  onConfigChange,
  onSearch,
  onStop,
  onSaveProject,
  onLoadProject,
  isSearching,
  isRecursive,
  onToggleRecursive,
}) {
  const fileInputRef = useRef(null);
  const wildcard = config.seed.includes('*');
  const canSearch = config.seed.trim().length > 0 && !isSearching;
  const showScan = !wildcard && config.mode === 'keywords';

  const handleSubmit = (event) => {
    event.preventDefault();
    if (canSearch) onSearch();
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (file) onLoadProject(file);
    event.target.value = '';
  };

  const update = (field) => (event) => onConfigChange(field, event.target.value);

  return (
    <form className="press-form" data-impeccable-ignore="hard-offset-shadow" aria-label="Keyword search settings" onSubmit={handleSubmit}>
      <div className="press-form-top">
        <div className="seed-cell">
          <div className="seed-head">
            <label htmlFor="seed" className="field-label">
              Seed keyword
            </label>
            <span className="seed-hint">Use * for wildcard mode</span>
          </div>
          <div className="seed-wrap">
            <input
              id="seed"
              type="text"
              className="seed-input"
              value={config.seed}
              onChange={update('seed')}
              placeholder="e.g. digital marketing, best * for dogs"
              disabled={isSearching}
              autoComplete="off"
              spellCheck="false"
              maxLength={120}
            />
            <span className={`seed-mark ${wildcard ? 'is-wildcard' : ''}`} aria-hidden="true">
              {wildcard ? '✱' : <SearchIcon className="icon" />}
            </span>
          </div>
        </div>

        <div className="generate-cell">
          {isSearching ? (
            <button type="button" className="btn btn-danger btn-xl btn-stop" onClick={onStop}>
              <StopIcon className="icon icon-sm" />
              Stop job
            </button>
          ) : (
            <button type="submit" className="btn btn-primary btn-xl" disabled={!canSearch}>
              <SearchIcon className="icon icon-sm" />
              Generate keywords
            </button>
          )}
        </div>
      </div>

      <div className="press-form-options">
        <div className="option-cell">
          <label htmlFor="service" className="field-label">
            Data source
          </label>
          <div className="select-wrap">
            <select id="service" className="select" value={config.service} onChange={update('service')} disabled={isSearching}>
              {SERVICES.map((service) => (
                <option key={service.value} value={service.value}>
                  {service.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="option-cell">
          <label htmlFor="mode" className="field-label">
            Search mode
          </label>
          <div className="select-wrap">
            <select id="mode" className="select" value={config.mode} onChange={update('mode')} disabled={isSearching || wildcard}>
              {MODES.map((mode) => (
                <option key={mode.value} value={mode.value}>
                  {mode.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="option-cell">
          <label htmlFor="language" className="field-label">
            Language
          </label>
          <div className="select-wrap">
            <select id="language" className="select" value={config.language} onChange={update('language')} disabled={isSearching}>
              {LANGUAGES.map((language) => (
                <option key={language.value} value={language.value}>
                  {language.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="option-cell">
          <label htmlFor="region" className="field-label">
            Region
          </label>
          <div className="select-wrap">
            <select id="region" className="select" value={config.country} onChange={update('country')} disabled={isSearching}>
              {REGIONS.map((region, index) => (
                <option key={`${region.value}-${index}`} value={region.value}>
                  {region.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="press-form-strip">
        {showScan && (
          <div className="scan-set" role="radiogroup" aria-labelledby="scan-label">
            <span id="scan-label" className="field-label">
              Scan direction
            </span>
            <div className="segmented">
              {SCAN_TYPES.map((scan) => (
                <label key={scan.value} className={`segmented-option ${config.scanType === scan.value ? 'is-chosen' : ''}`}>
                  <input
                    type="radio"
                    name="scanType"
                    value={scan.value}
                    checked={config.scanType === scan.value}
                    onChange={() => onConfigChange('scanType', scan.value)}
                    disabled={isSearching}
                  />
                  <span>{scan.label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="recursive-set">
          <button
            type="button"
            className="switch-btn"
            role="switch"
            aria-checked={isRecursive}
            aria-describedby="recursive-note"
            onClick={() => !isSearching && onToggleRecursive(!isRecursive)}
            disabled={isSearching}
          >
            <span className={`switch ${isRecursive ? 'is-on' : ''}`} aria-hidden="true">
              <span className="switch-knob" />
            </span>
            <span className="switch-label">Recursive mode</span>
          </button>
          <p id="recursive-note" className="switch-note">
            Every suggestion becomes a new seed until you stop or reach 10,000 keywords.
          </p>
        </div>
      </div>

      <div className="press-form-foot">
        <details className="press-details">
          <summary>Google throttling results?</summary>
          <p>
            Google sometimes slows autocomplete on busy connections. Wait a few seconds and run again, or pick YouTube,
            Bing or Wikipedia as the source.
          </p>
        </details>

        <div className="press-form-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="visually-hidden"
            onChange={handleFileChange}
            tabIndex={-1}
          />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSearching}
            title="Load a saved project JSON file"
          >
            <UploadIcon className="icon icon-sm" />
            Load project
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onSaveProject}
            disabled={isSearching || !config.seed.trim()}
            title="Download the current run as a JSON file"
          >
            <DownloadIcon className="icon icon-sm" />
            Save project
          </button>
        </div>
      </div>
    </form>
  );
}
