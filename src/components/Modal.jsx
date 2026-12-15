import { useEffect } from 'react';
import { CloseIcon } from './icons.jsx';

export default function Modal({ onClose, children, size = 'md', label }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-root" role="dialog" aria-modal="true" aria-label={label}>
      <div className="modal-backdrop" onClick={onClose} />
      <div className={`modal-card modal-${size}`} data-impeccable-ignore="hard-offset-shadow">
        <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Close dialog">
          <CloseIcon className="icon" />
        </button>
        {children}
      </div>
    </div>
  );
}
