/**
 * La boîte de dialogue commune : `<dialog>` natif, focus rendu à la fermeture,
 * Échap et clic dans le fond pour sortir (DESIGN.md §11).
 */
import { useLayoutEffect, useRef, type JSX, type ReactNode } from 'react';
import editorStyles from './Editor.module.css';
import styles from './Modal.module.css';

export function Modal({ title, className = '', hideTitle = false, sticky = false, onClose, children }: {
  title: string; className?: string | undefined;
  /** le titre reste lu par les lecteurs d'écran, sans être affiché */
  hideTitle?: boolean;
  /** un clic dans le fond ne ferme pas : l'accueil ne se perd pas par mégarde */
  sticky?: boolean;
  onClose: () => void; children: ReactNode;
}): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element?.showModal();
    return () => { if (element) leave(element); element?.close(); previous?.focus(); };
  }, []);
  return <dialog ref={dialog} className={`${editorStyles.dialog} ${styles.modal} ${className}`} aria-label={title}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onKeyDown={(event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault(); event.stopPropagation(); onClose();
    }}
    onPointerDown={(event) => {
      if (sticky || event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}>
    {!hideTitle && <h2>{title}</h2>}
    {children}
  </dialog>;
}

/**
 * Sortie en fondu. React retire la boîte d'un coup ; une copie inerte, sans
 * rôle ni focus, la prolonge de 140 ms. Rien n'attend sa fin : l'application
 * répond déjà dessous.
 */
function leave(element: HTMLDialogElement): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || typeof element.animate !== 'function') return;
  const box = element.getBoundingClientRect();
  if (box.width === 0) return;
  const ghost = document.createElement('div');
  ghost.className = 'modalGhost'; ghost.inert = true; ghost.setAttribute('aria-hidden', 'true');
  const copy = document.createElement('div');
  copy.className = element.className;
  copy.innerHTML = element.innerHTML;
  for (const node of copy.querySelectorAll('[id]')) node.removeAttribute('id');
  Object.assign(copy.style, { position: 'fixed', margin: '0', top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, height: `${box.height}px` });
  ghost.append(copy);
  // Le mode strict de développement monte, démonte, remonte : pas de fantôme là.
  queueMicrotask(() => {
    if (element.isConnected) return;
    document.body.append(ghost);
    const options = { duration: 140, easing: 'ease-out', fill: 'forwards' } as const;
    copy.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(4px) scale(.985)' }], options);
    void ghost.animate([{ opacity: 1 }, { opacity: 0 }], options).finished.finally(() => ghost.remove());
  });
}
