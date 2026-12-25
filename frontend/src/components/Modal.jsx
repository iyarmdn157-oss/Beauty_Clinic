import { useEffect } from 'react';
import { createPortal } from 'react-dom';

/** Modal sederhana (tanpa bootstrap.js). size: 'sm' | 'md' | 'lg' */
export default function Modal({ open, title, onClose, size = 'md', footer, children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-lock');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-lock');
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="app-modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`app-modal ${size}`} role="dialog" aria-modal="true">
        <div className="app-modal-header">
          <h5>{title}</h5>
          <button type="button" className="close" onClick={onClose} aria-label="Tutup"><i className="bi bi-x-lg" /></button>
        </div>
        <div className="app-modal-body">{children}</div>
        {footer && <div className="app-modal-footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
