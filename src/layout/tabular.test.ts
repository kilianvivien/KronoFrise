import { describe, expect, it } from 'vitest';
import { tabular } from './measure';

describe('chiffres tabulaires', () => {
  it('mesure chaque chiffre à la largeur du zéro, et laisse les lettres', () => {
    expect(tabular('18 juin 1815')).toBe('00 juin 0000');
    expect(tabular('v. 52 av. J.-C.')).toBe('v. 00 av. J.-C.');
  });
});
