import { describe, expect, it } from 'vitest';
import { groupWords } from '../shared/cues.ts';
import type { Cut } from '../shared/types.ts';
import {
  buildItems,
  captionAt,
  piecesOf,
  spanFor,
  rulerSpan,
  SPAN,
  ticksOf,
  wavePath,
} from '../web/src/lib/partitura.ts';
import { sampleWords } from './support/harness.ts';

const cues = groupWords(sampleWords(200));
const cut: Cut = {
  id: 'c1',
  code: 'C01',
  title: 'Teste',
  start: 82,
  end: 110,
  status: 'revisando',
  crop: 0.3,
};
const silences = [
  { start: 80, ms: 1900 },
  { start: 100, ms: 1900 },
  { start: 5, ms: 1900 },
];

describe('partitura', () => {
  const items = buildItems({ cues, silences, cut, query: '', editing: null });

  it('mostra só o contexto do corte, com o silêncio anterior à entrada visível', () => {
    expect(items.some((i) => i.kind === 'pause' && i.silence.start === 80)).toBe(true);
    expect(items.some((i) => i.kind === 'pause' && i.silence.start === 5)).toBe(false);
  });

  it('sem texto original mantém só as falas e silêncios dentro do corte', () => {
    const focused = buildItems({ cues, silences, cut, query: '', editing: null, showContext: false });
    expect(focused.some((i) => i.kind === 'pause' && i.silence.start === 80)).toBe(false);
    expect(focused.some((i) => i.kind === 'pause' && i.silence.start === 100)).toBe(true);
    expect(focused.filter((i) => i.kind === 'piece').every((p) => p.active)).toBe(true);
  });

  it('marca onde está a entrada e a saída do corte', () => {
    const pieces = items.filter((i) => i.kind === 'piece');
    expect(pieces.filter((p) => p.ownsIn)).toHaveLength(1);
    expect(pieces.filter((p) => p.ownsOut)).toHaveLength(1);
    expect(pieces.find((p) => p.ownsIn)?.start).toBeLessThanOrEqual(cut.start);
  });

  it('a busca varre o roteiro inteiro e esconde as quebras', () => {
    const found = buildItems({ cues, silences, cut, query: 'palavra0', editing: null });
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((i) => i.kind !== 'pause')).toBe(true);
  });

  it('a fala em edição vira o editor no lugar da fiada', () => {
    const target = cues.find((c) => c.start >= 82);
    const edited = buildItems({ cues, silences, cut, query: '', editing: target?.id ?? null });
    expect(edited.filter((i) => i.kind === 'editor')).toHaveLength(1);
  });

  it('põe um salto onde há mais de 30 s sem fala', () => {
    const sparse = groupWords([...sampleWords(20), ...sampleWords(100).filter((w) => w.start > 80)]);
    const out = buildItems({
      cues: sparse,
      silences: [],
      cut: { ...cut, start: 10, end: 30 },
      query: 'palavra',
      editing: null,
    });
    expect(out.some((i) => i.kind === 'gap')).toBe(true);
  });
});

describe('forma de onda e régua', () => {
  it('desenha uma barra por 1/8 s com a altura do pico real', () => {
    const wave = wavePath([100, 0, 50], 0, 0.375);
    expect(wave.width).toBe(12);
    expect(wave.path.match(/M/g)).toHaveLength(3);
    expect(wave.path.startsWith('M2 2.0v30.0')).toBe(true);
  });

  it('marca a cada 5 s, com timecode nos múltiplos de 10', () => {
    const ticks = ticksOf(82, 96);
    expect(ticks.map((t) => t.at)).toEqual([85, 90, 95]);
    expect(ticks.filter((t) => t.major).map((t) => t.at)).toEqual([90]);
  });
});

describe('legenda do quadro 9:16', () => {
  it('mostra cinco palavras com a falada em destaque', () => {
    const cue = cues[0];
    expect(captionAt(cues, (cue?.start ?? 0) + 0.1)).toMatchObject({
      active: 0,
      words: expect.arrayContaining(['palavra0']),
    });
  });

  it('fora de qualquer fala não mostra nada', () => {
    expect(captionAt(cues, 0.5)).toEqual({ words: [], active: -1 });
  });
});

describe('escala da partitura', () => {
  const speech = (perSecond: number) => {
    const words = Array.from({ length: perSecond * 10 }, (_, i) => ({
      text: 'palavra',
      start: i / perSecond,
      end: (i + 1) / perSecond,
    }));
    return { id: 'a', start: 0, end: 10, text: words.map((w) => w.text).join(' '), words };
  };

  it('usa a escala cheia quando a fala é espaçada ou ainda não há largura', () => {
    expect(spanFor([speech(1)], 2000)).toBe(SPAN);
    expect(spanFor([speech(3)], 0)).toBe(SPAN);
  });

  it('encurta a fiada para a fala densa caber, até o mínimo de 4 s', () => {
    expect(spanFor([speech(2)], 690)).toBe(5);
    expect(spanFor([speech(8)], 690)).toBe(4);
    const cut = { id: 'c', code: 'C01', title: 't', start: 0, end: 10, status: 'sugerido' as const, crop: 0 };
    expect(piecesOf(speech(2), 0, cut, 5)).toHaveLength(2);
  });

  it('a fala mais longa ocupa a fiada inteira, sem passar da escala que cabe', () => {
    expect(rulerSpan([speech(1)], 2000)).toBe(10);
    expect(rulerSpan([speech(2)], 690)).toBe(5);
    expect(rulerSpan([], 690)).toBe(SPAN);
  });
});
