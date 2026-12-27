import { describe, expect, it } from 'vitest';
import { CHAPTERS, lastBeat, poseAt, STAGE, STAGE_EVENTS, yearToX } from './onboardingScene';

describe('scène de l’accueil', () => {
  it('chaque chapitre finit sur une image complète, sans pointeur ni étiquette en vol', () => {
    CHAPTERS.forEach(({ id }, index) => {
      const pose = poseAt(id, lastBeat(index));
      expect(pose.cursor).toBeNull();
      expect(pose.axis).toBe(id === 'elastic' ? 'elastic' : 'linear');
      expect(pose.axisDrawn && pose.periods).toBe(true);
      for (const event of Object.values(pose.events)) expect(event).toMatchObject({ shown: true, blank: false, named: true });
      expect(Object.values(pose.tray)).not.toContain('waiting');
    });
  });

  it('reste courte : aucun chapitre ne bouge plus de cinq secondes', () => {
    for (const { beats } of CHAPTERS) expect(beats.reduce((sum, beat) => sum + beat, 0)).toBeLessThanOrEqual(5000);
  });

  it('l’axe à l’échelle écrase tout, l’axe élastique rend sa place à chacun', () => {
    const spread = (shape: 'squeezed' | 'elastic'): number => yearToX(1789, shape) - yearToX(1515, shape);
    expect(spread('squeezed')).toBeLessThan(1);
    expect(spread('elastic')).toBeGreaterThan(300);
  });

  it('la caméra ne découvre jamais le bord du papier en présentation', () => {
    for (let beat = 0; beat <= 3; beat++) {
      const { scale, x, y } = poseAt('present', beat).camera;
      expect(x).toBeLessThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(0);
      expect(x + STAGE.width * scale).toBeGreaterThanOrEqual(STAGE.width);
      expect(y + STAGE.height * scale).toBeGreaterThanOrEqual(STAGE.height);
    }
  });

  it('les étiquettes de la réserve ne se chevauchent pas', () => {
    const boxes = STAGE_EVENTS.map(({ tray, tag }) => [tray - tag / 2, tray + tag / 2] as const).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < boxes.length; i++) expect(boxes[i]![0]).toBeGreaterThan(boxes[i - 1]![1]);
  });
});
