import { CloseIcon, InfoIcon, SpinnerIcon, WarningIcon } from './icons.jsx';

export default function StatusBanner({ isSearching, progress, error, notice, onDismissNotice, onStop }) {
  return (
    <>
      {error && (
        <div className="status-banner status-error" data-impeccable-ignore="hard-offset-shadow" role="alert">
          <WarningIcon className="icon icon-sm" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="status-banner status-notice" data-impeccable-ignore="hard-offset-shadow" role="status">
          <InfoIcon className="icon icon-sm" />
          <span>{notice}</span>
          <button type="button" className="icon-btn status-dismiss" onClick={onDismissNotice} aria-label="Dismiss message">
            <CloseIcon className="icon icon-sm" />
          </button>
        </div>
      )}

      {isSearching && (
        <div className="status-banner status-active" data-impeccable-ignore="hard-offset-shadow" role="status" aria-live="polite">
          <SpinnerIcon className="icon icon-sm spin" />
          <span className="status-title">Scraping autocomplete</span>
          <span className="status-chip">{progress.completed} queries done</span>
          <span className="status-chip status-chip-strong">{progress.count} keywords</span>
          <span className="status-chip">{progress.pending.toLocaleString()} pending</span>
          {onStop && (
            <button type="button" className="btn btn-sm btn-danger status-stop" onClick={onStop}>
              Stop
            </button>
          )}
        </div>
      )}
    </>
  );
}
