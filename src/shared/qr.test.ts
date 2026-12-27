import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { QR_MAX_BYTES, qrMatrix, qrPath } from './qr';

const print = (text: string): string => qrMatrix(text)!.map((row) => row.map((cell) => (cell ? '1' : '0')).join('')).join('\n');
const digest = (text: string): string => createHash('sha256').update(print(text)).digest('hex').slice(0, 16);

describe('code QR', () => {
  it('choisit la plus petite version qui contient le texte', () => {
    expect(qrMatrix('a'.repeat(17))).toHaveLength(21); // version 1-L : 17 octets
    expect(qrMatrix('a'.repeat(18))).toHaveLength(25);
    expect(qrMatrix('a'.repeat(QR_MAX_BYTES))).toHaveLength(177);
    expect(qrMatrix('a'.repeat(QR_MAX_BYTES + 1))).toBeNull();
    expect(QR_MAX_BYTES).toBe(2953);
  });

  it('pose les trois mires et compte en octets UTF-8', () => {
    const matrix = qrMatrix('é'.repeat(9))!; // 18 octets
    expect(matrix).toHaveLength(25);
    for (const [x, y] of [[3, 3], [21, 3], [3, 21]] as const) {
      expect([matrix[y]![x], matrix[y]![x + 2], matrix[y]![x + 3]]).toEqual([true, false, true]);
    }
  });

  // Les 40 versions ont été relues par deux décodeurs indépendants (jsQR et
  // ZXing) le 27 décembre 2026 ; ces empreintes figent ce qui a été relu.
  it('ne change pas une matrice déjà relue par un vrai décodeur', () => {
    expect(['KronoFrise', 'a'.repeat(200), 'a'.repeat(1200)].map(digest)).toMatchInlineSnapshot(`
      [
        "4798e9d2805e1bd4",
        "b9f6464a6288b157",
        "c4190fd340a86047",
      ]
    `);
  });

  it('trace chaque module noir une fois, marge comprise', () => {
    const matrix = qrMatrix('KronoFrise')!;
    const { path, size } = qrPath(matrix);
    const drawn = [...path.matchAll(/h(\d+)v1/g)].reduce((sum, match) => sum + Number(match[1]), 0);
    expect(drawn).toBe(matrix.flat().filter(Boolean).length);
    expect(size).toBe(matrix.length + 8);
  });
});
