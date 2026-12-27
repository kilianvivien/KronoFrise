/**
 * La boîte de dialogue commune : `<dialog>` natif, focus rendu à la fermeture,
 * Échap et clic dans le fond pour sortir (DESIGN.md §11).
 */
import { useEffect, useRef, type JSX, type ReactNode } from 'react';
import editorStyles from './Editor.module.css';
import styles from './Modal.module.css';

export function Modal({ title, className = '', hideTitle = false, onClose, children }: {
  title: string; className?: string | undefined;
  /** le titre reste lu par les lecteurs d'écran, sans être affiché */
  hideTitle?: boolean;
  onClose: () => void; children: ReactNode;
}): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element?.showModal();
    return () => { element?.close(); previous?.focus(); };
  }, []);
  return <dialog ref={dialog} className={`${editorStyles.dialog} ${styles.modal} ${className}`} aria-label={title}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onKeyDown={(event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault(); event.stopPropagation(); onClose();
    }}
    onPointerDown={(event) => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}>
    {!hideTitle && <h2>{title}</h2>}
    {children}
  </dialog>;
}
