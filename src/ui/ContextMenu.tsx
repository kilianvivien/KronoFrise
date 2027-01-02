/**
 * Le menu contextuel — DESIGN.md §28. Il ne sait rien de la frise : on lui
 * donne des articles (contextMenus.ts), il les montre, au clic droit comme au
 * clavier (touche Menu ou ⇧F10), avec sous-menus, flèches et recherche par
 * première lettre.
 */
import { useEffect, useLayoutEffect, useRef, useState, type JSX, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { fold } from '../core/search';
import { Icon, type IconName } from './icons';
import { PALETTE } from './palette';
import { CONTEXT, M2 } from './strings';
import styles from './ContextMenu.module.css';

export type MenuEntry =
  | { kind: 'action'; label: string; run: () => void; icon?: IconName; hint?: string | undefined; disabled?: boolean; checked?: boolean; danger?: boolean }
  | { kind: 'menu'; label: string; entries: readonly MenuEntry[]; icon?: IconName; disabled?: boolean }
  | { kind: 'colors'; value: string | null; run: (color: string) => void }
  | { kind: 'title'; label: string }
  | { kind: 'separator' };
export interface OpenMenu { x: number; y: number; label: string; entries: readonly MenuEntry[] }

/** macOS n'a pas de touche Menu et ignore ⇧F10 : on fait le clic droit que Windows et Linux font d'eux-mêmes. */
export function openMenuByKey(target: EventTarget): boolean {
  if (!(target instanceof Element) || target.closest('input,textarea,select,[contenteditable=true]')) return false;
  const box = target.getBoundingClientRect();
  return !target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 }));
}

export function ContextMenu({ menu, onClose }: { menu: OpenMenu; onClose: () => void }): JSX.Element {
  const host = useRef<HTMLDivElement>(null);
  const previous = useRef<Element | null>(null);
  useLayoutEffect(() => { previous.current = document.activeElement; }, []);
  const close = (): void => {
    onClose();
    if (previous.current instanceof HTMLElement || previous.current instanceof SVGElement) previous.current.focus({ preventScroll: true });
  };
  useEffect(() => {
    const outside = (event: Event): void => { if (!(event.target instanceof Node && host.current?.contains(event.target))) onClose(); };
    document.addEventListener('pointerdown', outside, true); document.addEventListener('wheel', outside, { capture: true, passive: true });
    window.addEventListener('blur', onClose); window.addEventListener('resize', onClose);
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('wheel', outside, true); window.removeEventListener('blur', onClose); window.removeEventListener('resize', onClose); };
  }, [onClose]);
  // Fermé d'abord, agi ensuite : l'action peut ouvrir une boîte ou un champ qui prend le focus.
  return createPortal(<div ref={host} onContextMenu={(event) => event.preventDefault()}>
    <List entries={menu.entries} label={menu.label} at={{ x: menu.x, y: menu.y }} onRun={(run) => { close(); run(); }} onBack={close} />
  </div>, document.body);
}

interface Anchor { x: number; y: number; /** bord gauche du menu parent, pour basculer de l'autre côté */ flip?: number }

function List({ entries, label, at, onRun, onBack }: { entries: readonly MenuEntry[]; label: string; at: Anchor; onRun: (run: () => void) => void; onBack: () => void }): JSX.Element {
  const list = useRef<HTMLDivElement>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [open, setOpen] = useState<{ index: number; at: Anchor } | null>(null);

  useLayoutEffect(() => {
    const element = list.current!, margin = 8, { offsetWidth: width, offsetHeight: height } = element;
    const fits = at.x + width <= window.innerWidth - margin;
    element.style.left = `${Math.max(margin, fits ? at.x : (at.flip ?? at.x) - width)}px`;
    element.style.top = `${Math.max(margin, Math.min(at.y, window.innerHeight - height - margin))}px`;
    element.dataset.placed = 'true';
  }, [at]);
  useEffect(() => { list.current?.focus({ preventScroll: true }); return () => clearTimeout(timer.current); }, []);

  const buttons = (): HTMLButtonElement[] => [...list.current!.querySelectorAll<HTMLButtonElement>(':scope > [role^=menuitem]:not([aria-disabled=true]), :scope > [role=group] > button')];
  const expand = (index: number, button: HTMLElement): void => {
    const box = button.getBoundingClientRect(), own = list.current!.getBoundingClientRect();
    setOpen({ index, at: { x: own.right - 4, y: box.top - 5, flip: own.left + 4 } });
  };
  /** un court délai laisse la souris couper en diagonale vers le sous-menu */
  const hover = (index: number, entry: MenuEntry, button: HTMLElement): void => {
    clearTimeout(timer.current);
    if (!button.contains(document.activeElement)) button.focus({ preventScroll: true });
    timer.current = setTimeout(() => { if (entry.kind === 'menu' && entry.disabled !== true) expand(index, button); else setOpen(null); }, open === null ? 90 : 200);
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    event.stopPropagation();
    const all = buttons(), current = document.activeElement as HTMLButtonElement, index = all.indexOf(current), inColors = current.parentElement?.getAttribute('role') === 'group';
    const go = (to: number): void => all[(to + all.length) % all.length]?.focus();
    const skipColors = (from: number, step: 1 | -1): number => { let to = from + step; while (inColors && all[to]?.parentElement === current.parentElement) to += step; return to; };
    switch (event.key) {
      case 'ArrowDown': go(index < 0 ? 0 : skipColors(index, 1)); break;
      case 'ArrowUp': go(index < 0 ? -1 : skipColors(index, -1)); break;
      case 'Home': go(0); break;
      case 'End': go(-1); break;
      case 'ArrowRight': if (inColors) go(index + 1); else if (current.getAttribute('aria-haspopup') === 'menu') current.click(); break;
      case 'ArrowLeft': if (inColors) go(index - 1); else if (at.flip !== undefined) onBack(); break;
      case 'Escape': onBack(); break;
      case 'Tab': break;
      default: {
        if (event.key.length !== 1 || event.key === ' ' || event.ctrlKey || event.metaKey) return;
        const order = [...all.slice(index + 1), ...all.slice(0, index + 1)];
        order.find((button) => fold(button.dataset.label ?? '').startsWith(fold(event.key)))?.focus();
      }
    }
    event.preventDefault();
  };

  return <>
    <div ref={list} className={styles.menu} role="menu" aria-label={label} tabIndex={-1} onKeyDown={onKeyDown}>
      {entries.map((entry, index) => {
        if (entry.kind === 'separator') return <div key={index} role="separator" />;
        if (entry.kind === 'title') return <div key={index} className={styles.title}>{entry.label}</div>;
        if (entry.kind === 'colors') return <div key={index} className={styles.colors} role="group" aria-label={CONTEXT.color} onPointerEnter={() => { clearTimeout(timer.current); setOpen(null); }}>
          {PALETTE.map(({ id, name, base }) => <button key={id} type="button" role="menuitemradio" aria-checked={entry.value === id} aria-label={name} title={name} style={{ background: base }} onClick={() => onRun(() => entry.run(id))} />)}
        </div>;
        const submenu = entry.kind === 'menu', checked = submenu ? undefined : entry.checked, hint = submenu ? undefined : entry.hint;
        return <button key={index} type="button" role={checked === undefined ? 'menuitem' : 'menuitemcheckbox'} data-label={entry.label} data-danger={!submenu && entry.danger === true}
          {...(checked === undefined ? {} : { 'aria-checked': checked })} {...(submenu ? { 'aria-haspopup': 'menu' as const, 'aria-expanded': open?.index === index } : {})} aria-disabled={entry.disabled === true}
          onPointerEnter={(event) => hover(index, entry, event.currentTarget)}
          onClick={(event) => { clearTimeout(timer.current); if (entry.disabled === true) return; if (submenu) expand(index, event.currentTarget); else onRun(entry.run); }}>
          <span className={styles.icon}>{checked === true ? <Icon name="check" /> : entry.icon && <Icon name={entry.icon} />}</span>
          <span className={styles.label}>{entry.label}</span>
          {hint !== undefined && <kbd aria-hidden="true">{hint}</kbd>}
          {submenu && <span className={styles.more}><Icon name="chevronRight" /></span>}
        </button>;
      })}
      {entries.length === 0 && <div className={styles.title}>{M2.noResults}</div>}
    </div>
    {open && entries[open.index]?.kind === 'menu' && <List key={open.index} entries={(entries[open.index] as Extract<MenuEntry, { kind: 'menu' }>).entries} label={(entries[open.index] as { label: string }).label} at={open.at} onRun={onRun}
      onBack={() => { const parent = list.current?.children[open.index]; setOpen(null); if (parent instanceof HTMLElement) parent.focus(); }} />}
  </>;
}
