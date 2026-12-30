import { beforeAll, describe, expect, it } from 'vitest';
import { setLang } from '../web/src/lib/i18n/index.ts';
import { rulerLayout } from '../web/src/lib/ruler.ts';

describe('rulerLayout', () => {
  beforeAll(() => setLang('pt-BR'));

  it('usa uma escala só: os segmentos somam 100% do total', () => {
    const r = rulerLayout([{ title: 'A', minutes: 2 }], 328, 300);
    expect(r.total).toBe(630);
    expect(r.segments.reduce((n, s) => n + s.width, 0)).toBeCloseTo(100, 5);
  });

  it('tira a marca comum que encostaria no rótulo do fim ou de hoje', () => {
    const r = rulerLayout([{ title: 'A', minutes: 2 }], 328, 300);
    const plain = r.ticks.filter((t) => t.kind === 'plain').map((t) => t.at);
    expect(plain).not.toContain(600);
    expect(r.ticks.at(-1)).toMatchObject({ kind: 'end', label: '630 min' });
  });

  it('agrupa o excedente de projetos no terceiro segmento', () => {
    const used = [1, 2, 3, 4].map((minutes) => ({ title: `P${minutes}`, minutes }));
    const r = rulerLayout(used, 10, 0);
    expect(r.segments.filter((s) => s.key.startsWith('m'))).toHaveLength(3);
    expect(r.segments[2]).toMatchObject({ label: 'Outros 2 projetos', minutes: 7 });
  });
});
