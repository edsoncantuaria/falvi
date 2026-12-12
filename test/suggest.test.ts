import { describe, expect, it } from 'vitest';
import { groupWords } from '../shared/cues.ts';
import { parseSilences, PeakAccumulator } from '../server/services/audio.ts';
import { parseSubtitles } from '../server/services/subtitle-import.ts';
import {
  buildCandidates,
  pickNonOverlapping,
  suggestCuts,
  suggestionCount,
  titleFromText,
} from '../server/services/suggest.ts';
import { sampleWords } from './support/harness.ts';

const cues = groupWords(sampleWords(120));
const silences = Array.from({ length: 12 }, (_, i) => ({ start: i * 10 + 0.1, ms: 1900 }));

describe('sugestão de cortes', () => {
  it('só sugere trechos entre 18 e 60 s que começam e terminam em fronteira de fala', () => {
    const picks = suggestCuts(cues, silences, 120);
    expect(picks.length).toBeGreaterThanOrEqual(2);
    for (const p of picks) {
      expect(p.end - p.start).toBeGreaterThanOrEqual(18);
      expect(p.end - p.start).toBeLessThanOrEqual(60);
      expect(cues.some((c) => c.start === p.start)).toBe(true);
    }
  });

  it('não sobrepõe cortes e devolve em ordem de aparição', () => {
    const picked = pickNonOverlapping(buildCandidates(cues, silences), 4);
    for (let i = 1; i < picked.length; i += 1) expect(picked[i]!.start).toBeGreaterThan(picked[i - 1]!.end);
  });

  it('a quantidade acompanha a duração, entre 2 e 12', () => {
    expect([suggestionCount(60), suggestionCount(2538), suggestionCount(36000)]).toEqual([2, 7, 12]);
  });

  it('título: até 6 palavras, primeira maiúscula, sem pontuação final', () => {
    expect(titleFromText('o erro não é gravar longo, é deixar o corte sem critério.')).toBe(
      'O erro não é gravar longo',
    );
  });
});

describe('leitura de legendas', () => {
  it('lê SRT com tempos e junta em falas', () => {
    const srt =
      '1\n00:00:01,000 --> 00:00:03,000\nOlá pessoal\n\n2\n00:00:03,100 --> 00:00:05,000\nbem-vindos ao programa\n';
    const parsed = parseSubtitles(srt);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.text).toBe('Olá pessoal bem-vindos ao programa');
    expect(parsed[0]?.start).toBe(1);
  });

  it('lê VTT com cabeçalho e tempos curtos', () => {
    const vtt = 'WEBVTT\n\n00:01.500 --> 00:04.000\n<v Ana>primeira fala</v>\n';
    expect(parseSubtitles(vtt)[0]).toMatchObject({ start: 1.5, text: 'primeira fala' });
  });

  it('texto sem tempos não vira fala', () => {
    expect(parseSubtitles('isto não é uma legenda')).toEqual([]);
  });
});

describe('análise de áudio', () => {
  it('lê os silêncios que o silencedetect escreve', () => {
    const log =
      '[silencedetect @ 0x1] silence_start: 2.5\n[silencedetect @ 0x1] silence_end: 4.1 | silence_duration: 1.6\n';
    expect(parseSilences(log)).toEqual([{ start: 2.5, ms: 1600 }]);
  });

  it('acumula um pico a cada 1/8 s', () => {
    const acc = new PeakAccumulator();
    const pcm = Buffer.alloc(2 * 8000);
    for (let i = 0; i < 8000; i += 1) pcm.writeInt16LE(i < 4000 ? 16384 : 0, i * 2);
    acc.push(pcm.subarray(0, 5001));
    acc.push(pcm.subarray(5001));
    const peaks = acc.finish();
    expect(peaks).toHaveLength(8);
    expect(peaks[0]).toBeGreaterThan(60);
    expect(peaks[7]).toBe(0);
  });
});
