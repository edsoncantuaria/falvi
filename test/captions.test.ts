import { describe, expect, it } from 'vitest';
import { spreadWords } from '../shared/cues.ts';
import type { Cut } from '../shared/types.ts';
import { captionLines, toAss, toCsv, toEdl, toSrt, toVtt } from '../server/services/captions.ts';

const cue = {
  id: 't1',
  start: 100,
  end: 110,
  text: 'um dois três quatro cinco seis sete',
  words: spreadWords('um dois três quatro cinco seis sete', 100, 110),
};
const cut: Cut = {
  id: 'c1',
  code: 'C01',
  title: 'A regra, "dos" 600 ms',
  start: 100,
  end: 110,
  status: 'aprovado',
  crop: 0.3,
};

describe('legendas do corte', () => {
  const lines = captionLines([cue], cut);

  it('agrupa em linhas de 5 palavras com tempo relativo ao corte', () => {
    expect(lines).toHaveLength(2);
    expect(lines[0]?.words).toHaveLength(5);
    expect(lines[0]?.start).toBe(0);
  });

  it('gera SRT e VTT sincronizados', () => {
    expect(toSrt(lines)).toMatch(/^1\n00:00:00,000 --> /);
    expect(toVtt(lines).startsWith('WEBVTT')).toBe(true);
  });

  it('no estilo palavra, cada palavra falada ganha o evento com a cor de ação', () => {
    const ass = toAss(lines, 'palavra');
    expect(ass.match(/Dialogue:/g)).toHaveLength(7);
    expect(ass).toContain('\\c&H176AE8&');
  });

  it('nos outros estilos há um evento por linha', () => {
    expect(toAss(lines, 'caixa').match(/Dialogue:/g)).toHaveLength(2);
  });
});

describe('arquivos de tempos', () => {
  it('CSV escapa aspas do título', () => {
    expect(toCsv([cut])).toContain('"A regra, ""dos"" 600 ms"');
  });

  it('EDL acumula a posição de gravação de cada evento', () => {
    const second: Cut = { ...cut, id: 'c2', code: 'C02', start: 200, end: 220 };
    const edl = toEdl([cut, second], 30, 'Projeto');
    expect(edl).toContain('001  AX       V     C        00:01:40:00 00:01:50:00 00:00:00:00 00:00:10:00');
    expect(edl).toContain('002  AX       V     C        00:03:20:00 00:03:40:00 00:00:10:00 00:00:30:00');
  });
});
