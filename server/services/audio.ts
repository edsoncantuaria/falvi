import { spawn } from 'node:child_process';
import type { Silence } from '../../shared/types.ts';
import { PEAKS_PER_SECOND } from '../../shared/limits.ts';
import { MediaError } from './ffmpeg.ts';

const SAMPLE_RATE = 8000;
const SAMPLES_PER_PEAK = SAMPLE_RATE / PEAKS_PER_SECOND;
export const SILENCE_NOISE_DB = -35;
export const SILENCE_MIN_SECONDS = 0.6;

/** Acumula amplitude por janela de 1/8 s a partir de PCM s16le mono, sem guardar o áudio inteiro. */
export class PeakAccumulator {
  readonly peaks: number[] = [];
  private max = 0;
  private count = 0;
  private carry: Buffer = Buffer.alloc(0);

  push(chunk: Buffer): void {
    const data = this.carry.length ? Buffer.concat([this.carry, chunk]) : chunk;
    const usable = data.length - (data.length % 2);
    for (let i = 0; i < usable; i += 2) {
      this.max = Math.max(this.max, Math.abs(data.readInt16LE(i)));
      if (++this.count === SAMPLES_PER_PEAK) this.flush();
    }
    this.carry = data.subarray(usable);
  }

  finish(): number[] {
    if (this.count > 0) this.flush();
    return this.peaks;
  }

  private flush(): void {
    this.peaks.push(Math.round(Math.sqrt(this.max / 32768) * 100));
    this.max = 0;
    this.count = 0;
  }
}

/** Lê as linhas "silence_start / silence_end" que o filtro silencedetect escreve no stderr. */
export function parseSilences(stderr: string): Silence[] {
  const silences: Silence[] = [];
  let start: number | null = null;
  for (const line of stderr.split('\n')) {
    const begin = /silence_start: (-?[\d.]+)/.exec(line);
    if (begin) start = Math.max(0, Number(begin[1]));
    const end = /silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/.exec(line);
    if (end && start !== null) {
      silences.push({ start, ms: Math.round(Number(end[2]) * 1000) });
      start = null;
    }
  }
  return silences;
}

export interface AudioAnalysis {
  peaks: number[];
  silences: Silence[];
}

/** Uma passada só: envelope para a forma de onda e silêncios pelo silencedetect do ffmpeg. */
export function analyzeAudio(
  videoPath: string,
  onSeconds?: (seconds: number) => void,
): Promise<AudioAnalysis> {
  return new Promise((resolve, reject) => {
    const filter = `silencedetect=noise=${SILENCE_NOISE_DB}dB:d=${SILENCE_MIN_SECONDS}`;
    const child = spawn('ffmpeg', [
      '-hide_banner',
      '-nostdin',
      '-i',
      videoPath,
      '-vn',
      '-ac',
      '1',
      '-ar',
      String(SAMPLE_RATE),
      '-af',
      filter,
      '-f',
      's16le',
      'pipe:1',
    ]);
    const acc = new PeakAccumulator();
    let stderr = '';
    let samples = 0;
    child.stdout.on('data', (d: Buffer) => {
      acc.push(d);
      samples += d.length / 2;
      onSeconds?.(samples / SAMPLE_RATE);
    });
    child.stderr.on('data', (d: Buffer) => (stderr += d.toString()));
    child.on('error', () =>
      reject(new MediaError('DEC-500', 'O programa ffmpeg não está instalado neste servidor.')),
    );
    child.on('close', (code) => {
      if (code !== 0)
        return reject(new MediaError('DEC-422', 'Não foi possível ler a trilha de áudio deste arquivo.'));
      resolve({ peaks: acc.finish(), silences: parseSilences(stderr) });
    });
  });
}
