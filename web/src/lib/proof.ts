import { groupWords, spreadWords } from '@shared/cues.ts';
import {
  buildCandidates,
  CENTERED_CROP,
  pickNonOverlapping,
  titleFromText,
  type Pick,
} from '@shared/suggest.ts';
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
  {
    gap: 2.1,
    text: 'Entrevista longa costuma render mais de um corte, porque cada pergunta abre uma ideia própria.',
  },
  {
    gap: 0.8,
    text: 'Vale conferir o nome próprio e o termo técnico na legenda antes de aprovar o trecho.',
  },
  {
    gap: 1.8,
    text: 'Quando a janela fica fora de quem fala, basta arrastar o gabarito até o rosto certo.',
  },
  {
    gap: 0.7,
    text: 'A folha de cortes mostra o tempo de entrada e de saída de cada clipe do lote.',
  },
  {
    gap: 1.6,
    text: 'Um trecho fraco é descartado na revisão e simplesmente não entra no arquivo final.',
  },
  {
    gap: 0.9,
    text: 'O resto segue para o render em 1080 por 1920 com a legenda já no lugar.',
  },
  {
    gap: 2.0,
    text: 'Quem produz para clientes ganha um histórico claro do que foi aprovado e do que ficou de fora.',
  },
  {
    gap: 0.8,
    text: 'O link de revisão evita arquivo pesado em conversa e resposta perdida no meio do caminho.',
  },
  {
    gap: 1.9,
    text: 'Estúdio pequeno costuma gravar uma vez por semana e publicar recortes durante vários dias.',
  },
  {
    gap: 0.7,
    text: 'Com a lista de tempos em mãos, qualquer editor reabre o material e ajusta o que quiser.',
  },
  {
    gap: 1.7,
    text: 'No fim, o lote chega em um arquivo compactado, com vídeo, legenda e tempos de cada corte.',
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

/** A folha de exemplo mostra mais candidatos do que a sugestão automática daria a um trecho tão curto. */
const PROOF_CUTS = 5;

/** Roda a regra do servidor (falas por pausa, nota por densidade/duração/pausas) sobre o trecho de exemplo. */
export function runProof(pauseSeconds: number): ProofRun {
  const words = BASE_WORDS;
  const last = words[words.length - 1];
  const durationS = last ? last.end + 1 : 0;
  const silences = silencesAbove(words, pauseSeconds);
  const cues = groupWords(words, pauseSeconds);
  const cuts = pickNonOverlapping(buildCandidates(cues, silences), PROOF_CUTS).map((c) => ({
    title: titleFromText(c.text),
    start: c.start,
    end: c.end,
    crop: CENTERED_CROP,
  }));
  return { words, cues, silences, cuts, durationS };
}

export interface ProofFrame {
  src: string;
  alt: string;
  /** Posição esquerda do gabarito 9:16 quando centrado no falante (fração da largura). */
  speaker: number;
}

const Q1 = {
  src: '/demo/q1.jpg',
  alt: 'Duas pessoas frente a frente numa mesa de gravação, com um microfone para cada uma',
};
const Q2 = {
  src: '/demo/q2.jpg',
  alt: 'Uma pessoa à esquerda fala ao microfone e a outra a ouve, de perfil, à direita',
};
const Q3 = {
  src: '/demo/q3.jpg',
  alt: 'Uma pessoa fala ao microfone enquanto a outra, de costas, a escuta',
};

export const PROOF_FRAMES: ProofFrame[] = [
  { ...Q2, speaker: 0.02 },
  { ...Q1, speaker: 0.684 },
  { ...Q3, speaker: 0.15 },
  { ...Q1, speaker: 0.012 },
  { ...Q2, speaker: 0.54 },
];
