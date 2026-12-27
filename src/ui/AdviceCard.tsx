/**
 * Un conseil à la fois, dans un coin, et seulement quand le geste s'arrête —
 * DESIGN.md §24. Il ne prend jamais le focus et ne revient jamais.
 */
import { useEffect, useMemo, useState, type JSX } from 'react';
import { useStore } from 'zustand';
import { adviceStore, markAdviceSeen, setAdviceOff } from '../store/advice';
import { editorStore } from '../store/editor';
import { adviceFor, type AdviceAction, type AdviceId } from './advice';
import { Icon } from './icons';
import { ADVICE, typeset } from './strings';
import editor from './Editor.module.css';
import styles from './Guide.module.css';

/** calme exigé avant de parler, puis silence entre deux conseils */
const CALM = 8_000, OPENING = 25_000, SILENCE = 180_000;

export function AdviceCard({ hidden, onAction }: { hidden: boolean; onAction: (action: AdviceAction) => void }): JSX.Element | null {
  const doc = useStore(editorStore, (state) => state.document), { off, seen } = useStore(adviceStore);
  const advice = useMemo(() => off ? null : adviceFor(doc, seen), [doc, off, seen]);
  const [shown, setShown] = useState<AdviceId | null>(null);
  const [quiet, setQuiet] = useState(() => Date.now() + OPENING);
  const id = advice?.id ?? null, visible = id !== null && shown === id;
  useEffect(() => {
    if (hidden || id === null || visible) return;
    // Le document a changé : le compte repart, on ne coupe pas la parole au geste.
    const timer = setTimeout(() => setShown(id), Math.max(CALM, quiet - Date.now()));
    return () => clearTimeout(timer);
  }, [doc, hidden, id, quiet, visible]);
  if (!advice || !visible || hidden) return null;
  const text = ADVICE.cards[advice.id];
  const close = (): void => { markAdviceSeen(advice.id); setShown(null); setQuiet(Date.now() + SILENCE); };
  return <aside className={styles.advice} role="note" aria-label={ADVICE.label}>
    <Icon name="tip" />
    <div><b>{typeset(text.title)}</b><p>{typeset(text.text)}</p>
      <div className={styles.adviceActions}>
        <button type="button" className={editor.button} onClick={() => { close(); onAction(advice.action); }}>{text.action}</button>
        <button type="button" className={styles.quiet} onClick={() => { close(); setAdviceOff(true); }}>{ADVICE.off}</button>
      </div></div>
    <button type="button" className={editor.icon} aria-label={ADVICE.close} title={ADVICE.close} onClick={close}><Icon name="close" /></button>
  </aside>;
}
