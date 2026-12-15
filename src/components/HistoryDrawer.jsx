import { useEffect } from 'react';
import { CloseIcon, TrashIcon } from './icons.jsx';

export default function HistoryDrawer({ open, history, onClose, onRestore, onDelete }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="drawer-root" role="dialog" aria-modal="true" aria-label="Search history">
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer-panel" data-impeccable-ignore="hard-offset-shadow">
        <div className="drawer-head">
          <h2 className="drawer-title">History</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close history">
            <CloseIcon className="icon" />
          </button>
        </div>

        {history.length === 0 ? (
          <p className="drawer-empty">
            No recent searches. Run a keyword search and it will show up here, stored only on this device.
          </p>
        ) : (
          <div className="drawer-list">
            {history.map((entry) => (
              <div
                key={entry.id}
                className="history-card"
                data-impeccable-ignore="hard-offset-shadow"
                role="button"
                tabIndex={0}
                onClick={() => onRestore(entry)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onRestore(entry);
                  }
                }}
              >
                <div className="history-seed">{entry.config?.seed || 'Untitled search'}</div>
                <div className="history-meta">
                  <span>{new Date(entry.timestamp).toLocaleDateString()}</span>
                  <span>{entry.count} keywords</span>
                </div>
                <div className="history-tags">
                  <span className="tag">{entry.config?.service || 'google'}</span>
                  <span className="tag">{entry.config?.language || 'en'}</span>
                  {entry.config?.mode && entry.config.mode !== 'keywords' && (
                    <span className="tag">{entry.config.mode}</span>
                  )}
                </div>
                <button
                  type="button"
                  className="history-delete"
                  title="Remove from history"
                  aria-label={`Remove ${entry.config?.seed || 'search'} from history`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onDelete(entry.id);
                  }}
                >
                  <TrashIcon className="icon icon-sm" />
                </button>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
