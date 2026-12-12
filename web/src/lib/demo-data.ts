/** Dados rotulados como demonstração: alimentam só a prévia da landing, nunca o aplicativo. */
export interface DemoFrame {
  src: string;
  alt: string;
  left: number;
  right: number;
}
export interface DemoCut {
  code: string;
  title: string;
  start: number;
  end: number;
  frame: string;
}
export interface DemoCue {
  start: number;
  end: number;
  text: string;
}

export const DEMO_FILE = 'entrevista-estudio-42m.mp4';

export const DEMO_FRAMES: Record<string, DemoFrame> = {
  q1: {
    src: '/demo/q1.jpg',
    alt: 'Duas pessoas frente a frente numa mesa de gravação, com um microfone para cada uma',
    left: 0.012,
    right: 0.684,
  },
  q2: {
    src: '/demo/q2.jpg',
    alt: 'Uma pessoa à esquerda fala ao microfone e a outra a ouve, de perfil, à direita',
    left: 0,
    right: 0.54,
  },
  q3: {
    src: '/demo/q3.jpg',
    alt: 'Uma pessoa fala ao microfone enquanto a outra, de costas, a escuta',
    left: 0.15,
    right: 0.52,
  },
};

export const DEMO_CUTS: DemoCut[] = [
  { code: 'C01', title: 'Cortar com critério', start: 782, end: 828, frame: 'q2' },
  { code: 'C02', title: 'A regra dos 600 ms', start: 862, end: 909, frame: 'q1' },
  { code: 'C03', title: 'Legenda no roteiro', start: 980, end: 1025, frame: 'q3' },
];

export const DEMO_CUES: DemoCue[] = [
  { start: 782, end: 804, text: 'O erro não é gravar longo, é deixar o corte sem critério auditável.' },
  {
    start: 804,
    end: 828,
    text: 'Quando a gente olha o áudio bruto, as pausas já mostram onde cada ideia começa.',
  },
  { start: 862, end: 884, text: 'Silêncio acima de 600 ms já marca o ponto exato de entrada do corte.' },
  { start: 884, end: 909, text: 'A partir daí o gabarito 9:16 acompanha quem fala sem cortar a legenda.' },
  {
    start: 980,
    end: 1025,
    text: 'Antes de renderizar o 9:16, eu corrijo o termo técnico direto no roteiro, sem deslocar a linha.',
  },
];

export interface DemoWord {
  text: string;
  start: number;
  end: number;
}

/** Distribui o tempo da fala pelo tamanho de cada palavra. */
export function demoWords(cue: DemoCue): DemoWord[] {
  const list = cue.text.split(/\s+/);
  const total = list.reduce((n, w) => n + w.length + 1, 0);
  let at = cue.start;
  return list.map((text) => {
    const start = at;
    at += ((text.length + 1) / total) * (cue.end - cue.start);
    return { text, start, end: at };
  });
}

/** Amplitude sintética da onda: só enfeite da prévia, o aplicativo usa os picos reais do áudio. */
export const demoAmplitude = (t: number): number =>
  0.16 + Math.abs(Math.sin(t * 1.7) * 0.5 + Math.sin(t * 0.53) * 0.3 + Math.sin(t * 7.1) * 0.2) * 0.82;
