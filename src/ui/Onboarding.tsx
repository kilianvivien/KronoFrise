/**
 * L'accueil — DESIGN.md §20 : les fonctions principales, illustrées par une
 * frise qui s'anime. Il montre ; la prise en main (`Tutorial`) fait faire. Le
 * dernier chapitre y mène, ou à un modèle, ou à la feuille blanche.
 */
import { useEffect, useRef, useState, type JSX } from 'react';
import { ONBOARDING } from './strings';
import { CHAPTERS, lastBeat } from './onboardingScene';
import { OnboardingStage } from './OnboardingStage';
import { Icon, type IconName } from './icons';
import { Modal } from './Modal';
import editor from './Editor.module.css';
import styles from './Onboarding.module.css';

export function Onboarding({ onPractice, onTemplates, onClose }: { onPractice: () => void; onTemplates: () => void; onClose: () => void }): JSX.Element {
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [{ chapter, beat }, setPlace] = useState({ chapter: 0, beat: still ? lastBeat(0) : 0 });
  /** sens du dernier pas : le texte arrive du côté où l'on va */
  const [back, setBack] = useState(false);
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 600px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 600px)');
    const changed = (): void => setCompact(media.matches);
    media.addEventListener('change', changed);
    return () => media.removeEventListener('change', changed);
  }, []);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const go = (next: number): void => {
    if (next >= 0 && next < CHAPTERS.length) { setBack(next < chapter); setPlace({ chapter: next, beat: still ? lastBeat(next) : 0 }); }
  };
  const { id, beats } = CHAPTERS[chapter]!;
  const ended = beat >= beats.length, last = chapter === CHAPTERS.length - 1;

  // Chaque temps appelle le suivant ; le dernier reste. Rien ne tourne en boucle.
  useEffect(() => {
    const wait = beats[beat];
    if (wait === undefined) return;
    const timer = setTimeout(() => setPlace((place) => ({ ...place, beat: place.beat + 1 })), wait);
    return () => clearTimeout(timer);
  }, [beats, beat]);

  // « Suivant » a le focus, puis le premier des trois choix qui le remplacent.
  const lead = useRef<HTMLButtonElement>(null);
  useEffect(() => { lead.current?.focus(); }, [last]);

  const choices: { icon: IconName; title: string; text: string; run: () => void }[] = [
    { icon: 'navigate', ...ONBOARDING.choices.practice, run: onPractice },
    { icon: 'library', ...ONBOARDING.choices.template, run: onTemplates },
    { icon: 'plus', ...ONBOARDING.choices.blank, run: onClose },
  ];

  return <Modal title={ONBOARDING.title} hideTitle sticky className={styles.dialog} onClose={onClose}>
    <div className={styles.body} onKeyDown={(event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (step !== undefined) { event.preventDefault(); go(chapter + step); }
    }}>
      <div className={styles.frame} data-sheet={id === 'share'}
        onPointerDown={(event) => { if (event.pointerType !== 'mouse') swipe.current = { x: event.clientX, y: event.clientY }; }}
        onPointerUp={(event) => {
          const from = swipe.current; swipe.current = null;
          if (!from) return;
          const dx = event.clientX - from.x;
          if (Math.abs(dx) > 40 && Math.abs(dx) > 2 * Math.abs(event.clientY - from.y)) go(chapter + (dx < 0 ? 1 : -1));
        }} onPointerCancel={() => { swipe.current = null; }}>
        <OnboardingStage chapter={id} beat={beat} compact={compact} />
        <button type="button" className={`${editor.icon} ${styles.close}`} aria-label={ONBOARDING.skip} onClick={onClose}><Icon name="close" /></button>
        {!still && beats.length > 0 && <button type="button" className={styles.replay} data-shown={ended} tabIndex={ended ? 0 : -1} onClick={() => go(chapter)}><Icon name="replay" />{ONBOARDING.replay}</button>}
      </div>
      <div className={styles.text} aria-live="polite">
        <div key={id} className={styles.chapter} data-back={back}>
          <h2>{ONBOARDING.chapters[id].title}</h2>
          {!last && <p>{ONBOARDING.chapters[id].text}</p>}
        </div>
      {last && <div className={styles.choices}>
        {choices.map(({ icon, title, text, run }, index) => <button key={title} ref={index === 0 ? lead : undefined} type="button" onClick={run}>
          <Icon name={icon} /><b>{title}</b><small>{text}</small>
        </button>)}
      </div>}
      </div>
      <div className={styles.foot}>
        <nav className={styles.dots} aria-label={ONBOARDING.progress}>
          {CHAPTERS.map((item, index) => <button key={item.id} type="button" aria-label={ONBOARDING.chapters[item.id].title}
            {...(index === chapter ? { 'aria-current': 'step' as const } : {})} onClick={() => go(index)}><i /></button>)}
        </nav>
        {last && <small className={styles.reminder}>{ONBOARDING.chapters.start.text}</small>}
        {chapter > 0 && <button type="button" className={editor.button} onClick={() => go(chapter - 1)}>{ONBOARDING.previous}</button>}
        {!last && <button ref={lead} type="button" className={editor.primary} onClick={() => go(chapter + 1)}>{ONBOARDING.next}</button>}
      </div>
    </div>
  </Modal>;
}
