import { describe, expect, it } from 'vitest';
import { MAX_CUT_SECONDS, MIN_CUT_SECONDS } from '../shared/limits.ts';
import { runProof, silencesAbove } from '../web/src/lib/proof.ts';

describe('prova da landing (regra real de sugestão)', () => {
  it('sugere cortes que cabem nos limites e não se sobrepõem', () => {
    const run = runProof(0.8);
    expect(run.cuts.length).toBeGreaterThanOrEqual(1);
    for (const cut of run.cuts) {
      expect(cut.end - cut.start).toBeGreaterThanOrEqual(MIN_CUT_SECONDS);
      expect(cut.end - cut.start).toBeLessThanOrEqual(MAX_CUT_SECONDS);
    }
    const sorted = [...run.cuts].sort((a, b) => a.start - b.start);
    sorted.slice(1).forEach((cut, i) => expect(cut.start).toBeGreaterThan((sorted[i]?.end ?? 0) - 0.001));
  });

  it('cada corte começa e termina em fronteira de fala', () => {
    const run = runProof(0.8);
    for (const cut of run.cuts) {
      expect(run.cues.some((c) => c.start === cut.start)).toBe(true);
      expect(run.cues.some((c) => c.end === cut.end)).toBe(true);
    }
  });

  it('pausa mínima maior marca menos silêncios', () => {
    const words = runProof(0.8).words;
    expect(silencesAbove(words, 0.4).length).toBeGreaterThan(silencesAbove(words, 1.5).length);
    expect(silencesAbove(words, 5)).toHaveLength(0);
  });
});
