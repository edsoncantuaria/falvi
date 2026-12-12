import { describe, expect, it } from 'vitest';
import { groupWords, retimeCue, spreadWords } from '../shared/cues.ts';
import { FRAME_RATIO, quoteOrder, validateCutRange } from '../shared/limits.ts';
import { assTime, srtTime, tc, vttTime } from '../shared/time.ts';

describe('tempo', () => {
  it('formata HH:MM:SS, SRT, VTT e ASS', () => {
    expect(tc(862)).toBe('00:14:22');
    expect(srtTime(3661.5)).toBe('01:01:01,500');
    expect(vttTime(1.25)).toBe('00:00:01.250');
    expect(assTime(3725.07)).toBe('1:02:05.07');
  });
});

describe('falas e palavras', () => {
  it('distribui as palavras dentro do intervalo, sem sobra nem sobreposição', () => {
    const words = spreadWords('uma frase curta', 10, 16);
    expect(words).toHaveLength(3);
    expect(words[0]?.start).toBe(10);
    expect(words[2]?.end).toBeCloseTo(16, 6);
    expect(words[1]?.start).toBeCloseTo(words[0]?.end ?? 0, 6);
  });

  it('recalcula os tempos ao editar a legenda, mantendo início e fim da fala', () => {
    const cue = { id: 't1', start: 5, end: 9, text: 'a b', words: spreadWords('a b', 5, 9) };
    const next = retimeCue(cue, 'termo técnico corrigido agora');
    expect(next.words).toHaveLength(4);
    expect(next.words[0]?.start).toBe(5);
    expect(next.words[3]?.end).toBeCloseTo(9, 6);
  });

  it('quebra a fala em pausa longa', () => {
    const words = [...spreadWords('um dois três', 0, 3), ...spreadWords('quatro cinco', 6, 8)];
    const cues = groupWords(words);
    expect(cues.map((c) => c.text)).toEqual(['um dois três', 'quatro cinco']);
  });
});

describe('regras do corte', () => {
  const others = [{ start: 100, end: 140 }];

  it('aceita um corte válido', () => {
    expect(validateCutRange({ start: 10, end: 40 }, others, 600)).toBeNull();
  });

  it.each([
    [{ start: 10, end: 12 }, 'entre 5 e 90'],
    [{ start: 10, end: 120 }, 'entre 5 e 90'],
    [{ start: 90, end: 110 }, 'invadir'],
    [{ start: 590, end: 620 }, 'dentro do vídeo'],
  ])('recusa %j', (range, message) => {
    expect(validateCutRange(range, others, 600)).toContain(message);
  });

  it('janela 9:16 sobre 16:9 ocupa cerca de 31,6% da largura', () => {
    expect(FRAME_RATIO).toBeCloseTo(9 / 16 / (16 / 9), 3);
  });
});

describe('cobrança', () => {
  it('à vista no Pix', () => {
    expect(quoteOrder(14900, 'pix', 6, null)).toMatchObject({
      nowCents: 14900,
      laterCents: 0,
      installments: 1,
    });
  });

  it('cartão em 6 vezes divide o valor de hoje', () => {
    expect(quoteOrder(14900, 'card', 6, null)).toMatchObject({ installments: 6, perInstallmentCents: 2483 });
  });

  it('metade agora e o resto depois', () => {
    expect(quoteOrder(14900, 'pix', 2, 0.5)).toMatchObject({ nowCents: 7450, laterCents: 7450 });
  });
});
