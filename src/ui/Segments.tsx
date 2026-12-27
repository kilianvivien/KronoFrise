/**
 * Un groupe de choix exclusifs dont le repère glisse de l'un à l'autre
 * (DESIGN.md §8). La position se lit dans le DOM : les libellés changent de
 * largeur avec la fenêtre et la langue. Sans mesure, le bouton actif garde le
 * fond que lui donne sa propre feuille de style.
 */
import { useLayoutEffect, useRef, type JSX, type ReactNode } from 'react';

export function Segments({ label, className = '', children }: { label: string; className?: string | undefined; children: ReactNode }): JSX.Element {
  const group = useRef<HTMLDivElement>(null);
  const measure = (): void => {
    const element = group.current;
    if (!element) return;
    const active = element.querySelector<HTMLElement>('[aria-pressed=true]');
    if (!active || active.offsetWidth === 0) { delete element.dataset.thumb; return; }
    // Positions de mise en page, et non à l'écran : la boîte de dialogue qui
    // arrive est encore à 98,5 % de sa taille au moment de la mesure.
    let x = 0, y = 0;
    for (let node: HTMLElement | null = active; node && node !== element; node = node.offsetParent as HTMLElement | null) { x += node.offsetLeft; y += node.offsetTop; }
    element.style.setProperty('--thumb-x', `${x}px`);
    element.style.setProperty('--thumb-y', `${y}px`);
    element.style.setProperty('--thumb-width', `${active.offsetWidth}px`);
    element.style.setProperty('--thumb-height', `${active.offsetHeight}px`);
    element.dataset.thumb = 'true';
  };
  useLayoutEffect(measure);
  useLayoutEffect(() => {
    const element = group.current;
    if (!element) return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <div ref={group} className={`segments ${className}`} role="group" aria-label={label}>{children}</div>;
}
