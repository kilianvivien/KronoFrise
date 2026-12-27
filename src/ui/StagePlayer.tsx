/** Un chapitre de l'accueil, joué seul dans un guide. */
import { useEffect, useState, type JSX } from 'react';
import { CHAPTERS, type ChapterId } from './onboardingScene';
import { OnboardingStage } from './OnboardingStage';
import { Icon } from './icons';
import { ONBOARDING } from './strings';
import styles from './Onboarding.module.css';

export function StagePlayer({ chapter }: { chapter: ChapterId }): JSX.Element {
  const { beats } = CHAPTERS.find(({ id }) => id === chapter)!;
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [beat, setBeat] = useState(still ? beats.length : 0);
  useEffect(() => {
    const wait = beats[beat];
    if (wait === undefined) return;
    const timer = setTimeout(() => setBeat((value) => value + 1), wait);
    return () => clearTimeout(timer);
  }, [beats, beat]);
  return <div className={styles.frame} data-sheet={chapter === 'share'}>
    <OnboardingStage chapter={chapter} beat={beat} compact={false} />
    {!still && <button type="button" className={styles.replay} data-shown={beat >= beats.length} tabIndex={beat >= beats.length ? 0 : -1} onClick={() => setBeat(0)}><Icon name="replay" />{ONBOARDING.replay}</button>}
  </div>;
}
