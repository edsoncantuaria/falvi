import { groupWords, spreadWords } from '@shared/cues.ts';
import { CENTERED_CROP, suggestCuts, type Pick } from '@shared/suggest.ts';
import type { Cue, Silence, Word } from '@shared/types.ts';

/** Trecho de exemplo da landing: fala fictícia, rotulada como demonstração. As pausas são reais no tempo. */
const SENTENCES: { gap: number; text: string }[] = [
  {
    gap: 0,
    text: 'Todo vídeo longo esconde três ou quatro ideias que funcionam sozinhas, e o trabalho é achar onde cada uma começa.',
  },
  {
    gap: 1.9,
    text: 'A primeira pista é a pausa: quem respira antes de uma frase costuma estar abrindo um assunto novo.',
  },
  { gap: 0.7, text: 'Por isso o corte nasce na pausa e termina na pausa, nunca no meio de uma palavra.' },
  { gap: 1.3, text: 'Depois vem a densidade: trecho cheio de fala vale mais que trecho cheio de silêncio.' },
  { gap: 0.5, text: 'Um Short precisa de gancho nos primeiros segundos e de um fim que feche a ideia.' },
  {
    gap: 2.2,
    text: 'Com o trecho escolhido, a janela vertical acompanha quem fala, e a legenda entra palavra por palavra.',
  },
  {
    gap: 0.9,
    text: 'Quem revisa mexe no início, no fim e na janela, e só então aprova o corte para o lote.',
  },
  {
    gap: 1.7,
    text: 'No lote saem os clipes em 1080 por 1920, as legendas e a lista de tempos para qualquer editor.',
  },
  {
    gap: 0.6,
    text: 'Nada disso é publicado sozinho: o arquivo fica pronto, e a decisão continua com quem assina o vídeo.',
  },
  {
    gap: 1.4,
    text: 'Se o cliente precisa aprovar, um link de revisão mostra só o que foi liberado e vale por sete dias.',
  },
];

const SECONDS_PER_CHAR = 0.085;

export interface ProofRun {
  words: Word[];
  cues: Cue[];
  silences: Silence[];
  cuts: Pick[];
  durationS: number;
}

const BASE_WORDS: Word[] = (() => {
  const out: Word[] = [];
  let at = 0;
  for (const s of SENTENCES) {
    at += s.gap;
    const length = s.text.length * SECONDS_PER_CHAR;
    out.push(...spreadWords(s.text, at, at + length));
    at += length;
  }
  return out;
})();

/** Pausas entre palavras que passam do limite escolhido, como o detector de silêncio do servidor as veria. */
export function silencesAbove(words: Word[], minSeconds: number): Silence[] {
  const out: Silence[] = [];
  for (let i = 1; i < words.length; i += 1) {
    const prev = words[i - 1];
    const next = words[i];
    if (!prev || !next) continue;
    const gap = next.start - prev.end;
    if (gap >= minSeconds) out.push({ start: prev.end, ms: Math.round(gap * 1000) });
  }
  return out;
}

/** Roda a regra do servidor (falas por pausa, nota por densidade/duração/pausas) sobre o trecho de exemplo. */
export function runProof(pauseSeconds: number): ProofRun {
  const words = BASE_WORDS;
  const last = words[words.length - 1];
  const durationS = last ? last.end + 1 : 0;
  const silences = silencesAbove(words, pauseSeconds);
  const cues = groupWords(words, pauseSeconds);
  return { words, cues, silences, cuts: suggestCuts(cues, silences, durationS), durationS };
}

export interface ProofFrame {
  src: string;
  alt: string;
  /** Posição esquerda do gabarito 9:16 quando centrado no falante (fração da largura). */
  speaker: number;
}

export const PROOF_FRAMES: ProofFrame[] = [
  {
    src: '/demo/q2.jpg',
    alt: 'Uma pessoa à esquerda fala ao microfone e a outra a ouve, de perfil, à direita',
    speaker: 0.02,
  },
  {
    src: '/demo/q1.jpg',
    alt: 'Duas pessoas frente a frente numa mesa de gravação, com um microfone para cada uma',
    speaker: 0.012,
  },
];

export const PROOF_START_CROP = CENTERED_CROP;
