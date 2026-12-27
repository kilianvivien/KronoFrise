import { describe, expect, it } from 'vitest';
import { revolution } from '../core/fixtures';
import { quizItems } from '../core/quiz';
import { exportQuizHtml } from './quizHtml';

describe('quiz autocorrigé', () => {
  it('montre des blancs, garde les réponses à part, et ne dépend d’aucun réseau', async () => {
    const html = await exportQuizHtml(revolution, { width: 1200 });
    const visible = html.slice(html.indexOf('<main'), html.indexOf('<template'));
    const answers = html.slice(html.indexOf('<template'), html.indexOf('</template>'));
    for (const item of quizItems(revolution)) {
      expect(visible).not.toContain(`>${item.label.replace(/'/g, '&#x27;')}<`);
      expect(visible).toContain(`data-item-id="${item.id}"`);
      expect(answers).toContain(`data-item-id="${item.id}"`);
    }
    expect(html).not.toMatch(/(src|href)="https?:/);
  });

  it('ne laisse pas un libellé devenir du balisage', async () => {
    const [first, ...rest] = revolution.items;
    const doc = { ...revolution, meta: { ...revolution.meta, title: '</title><script>x' }, items: [{ ...first!, label: '</script><img src=x>' }, ...rest] };
    const html = await exportQuizHtml(doc, { width: 1200 });
    expect(html.match(/<script>/g)).toHaveLength(2);
    expect(html).not.toContain('<img');
  });
});
