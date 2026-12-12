import type { Word } from '../../shared/types.ts';

/** Falas fictícias de demonstração, uma por bloco de 10 s (mesmas pausas do vídeo gerado). */
const LINES = [
  'O erro não é gravar muito, é publicar sem revisar.',
  'Cada pausa longa marca um ponto de corte natural.',
  'Eu escuto o trecho inteiro antes de aprovar.',
  'Uma legenda errada custa mais que um clipe atrasado.',
  'O enquadramento segue quem fala, não o centro da mesa.',
  'Quando a ideia fecha, o corte pode terminar ali.',
  'Três clipes bons valem mais que dez apressados.',
  'O cliente aprova pelo link, direto do celular.',
  'No fim do dia sai um pacote com tudo pronto.',
  'Se faltar contexto, eu volto e movo a entrada.',
];

export function showcaseWords(seconds: number): Word[] {
  return Array.from({ length: Math.floor(seconds / 10) }, (_, block) => {
    const words = (LINES[block % LINES.length] ?? '').split(' ');
    const step = 8 / words.length;
    return words.map((text, i) => {
      const start = block * 10 + 2 + i * step;
      return { text, start: Number(start.toFixed(2)), end: Number((start + step * 0.9).toFixed(2)) };
    });
  }).flat();
}
