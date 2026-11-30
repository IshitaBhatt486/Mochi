import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from './Button';
import { Mascot } from './Mascot';
import './ui.css';

export type ToastMessage = { id: number; text: string; tone?: 'info' | 'error'; action?: { label: string; run: () => void } };

/** A single toast slot: new messages replace the old one, and each auto-dismisses. */
export function useToast(timeout = 4200) {
  const [toast, setToast] = useState<ToastMessage>();
  const timer = useRef<number>(undefined);
  const dismiss = useCallback(() => setToast(undefined), []);
  const show = useCallback((text: string, options: Omit<ToastMessage, 'id' | 'text'> = {}) => {
    window.clearTimeout(timer.current);
    setToast({ id: Date.now(), text, ...options });
    timer.current = window.setTimeout(() => setToast(undefined), options.action ? timeout + 2000 : timeout);
  }, [timeout]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const element = toast ? (
    <div className={`toast ${toast.tone === 'error' ? 'is-error' : ''}`} role={toast.tone === 'error' ? 'alert' : 'status'} key={toast.id}>
      <Mascot size={22} mood={toast.tone === 'error' ? 'wow' : 'happy'} />
      <span>{toast.text}</span>
      {toast.action && <button type="button" onClick={() => { toast.action?.run(); dismiss(); }}>{toast.action.label}</button>}
      <button type="button" className="toast-close" aria-label="Dismiss" onClick={dismiss}>×</button>
    </div>
  ) : null;
  return { show, dismiss, element };
}

export function ConfirmDialog({ title, children, confirmLabel, tone = 'danger', onConfirm, onCancel }: { title: string; children?: ReactNode; confirmLabel: string; tone?: 'danger' | 'default'; onConfirm: () => void; onCancel: () => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div className="modal-backdrop" onMouseDown={onCancel}>
      <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" onMouseDown={event => event.stopPropagation()}>
        <Mascot className="modal-mascot" size={46} mood={tone === 'danger' ? 'wow' : 'happy'} />
        <h2 id="confirm-title">{title}</h2>
        {children && <div className="modal-body">{children}</div>}
        <div className="modal-actions">
          <Button ref={cancelRef} type="button" className="secondary-button" onClick={onCancel}>Cancel</Button>
          <Button type="button" className={tone === 'danger' ? 'danger-button' : ''} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}
