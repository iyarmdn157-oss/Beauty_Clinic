import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import Modal from './Modal';

const FeedbackContext = createContext(null);

/**
 * Menyediakan 2 hook global:
 *   const toast = useToast();      toast.success('...') / toast.error('...') / toast.warning('...')
 *   const confirm = useConfirm();  if (await confirm({ title, message })) { ... }
 */
export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const idRef = useRef(0);

  const remove = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback((type, message, title) => {
    const id = ++idRef.current;
    setToasts((t) => [...t, { id, type, message, title }]);
    setTimeout(() => remove(id), type === 'error' ? 6000 : 3500);
  }, [remove]);

  const toast = useMemo(() => ({
    success: (m, t = 'Berhasil') => push('success', m, t),
    error: (m, t = 'Gagal') => push('error', m, t),
    warning: (m, t = 'Perhatian') => push('warning', m, t),
  }), [push]);

  const confirm = useCallback((opts) => new Promise((resolve) => setDialog({ ...opts, resolve })), []);
  const closeDialog = (result) => { dialog?.resolve(result); setDialog(null); };

  const icons = { success: 'bi-check-circle-fill', error: 'bi-x-octagon-fill', warning: 'bi-exclamation-triangle-fill' };

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}
      <div className="toast-stack no-print">
        {toasts.map((t) => (
          <div key={t.id} className={`app-toast ${t.type}`} role="alert">
            <i className={`bi ${icons[t.type]} ico`} />
            <div className="msg"><strong>{t.title}</strong>{t.message}</div>
            <button onClick={() => remove(t.id)} aria-label="Tutup"><i className="bi bi-x-lg" /></button>
          </div>
        ))}
      </div>
      <Modal
        open={!!dialog}
        size="sm"
        title={dialog?.title || 'Konfirmasi'}
        onClose={() => closeDialog(false)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => closeDialog(false)}>Batal</button>
            <button className={`btn ${dialog?.danger === false ? 'btn-clinic' : 'btn-danger'}`} onClick={() => closeDialog(true)}>
              {dialog?.confirmText || 'Ya, Lanjutkan'}
            </button>
          </>
        }
      >
        <div className="text-center">
          <div className="confirm-icon"><i className="bi bi-trash3" /></div>
          <p className="mb-0">{dialog?.message}</p>
        </div>
      </Modal>
    </FeedbackContext.Provider>
  );
}

export const useToast = () => useContext(FeedbackContext).toast;
export const useConfirm = () => useContext(FeedbackContext).confirm;
