import { spawn } from 'node:child_process';

export interface Probe {
  durationS: number;
  width: number;
  height: number;
  hasAudio: boolean;
}

export class MediaError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function collect(command: string, args: string[]): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args);
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d: Buffer) => (stdout += d.toString()));
    child.stderr.on('data', (d: Buffer) => (stderr += d.toString()));
    child.on('error', () =>
      reject(new MediaError('DEC-500', `O programa ${command} não está instalado neste servidor.`)),
    );
    child.on('close', (code) => resolve({ stdout, stderr, code: code ?? 1 }));
  });
}

interface ProbeJson {
  format?: { duration?: string };
  streams?: { codec_type?: string; width?: number; height?: number }[];
}

export async function probe(path: string): Promise<Probe> {
  const { stdout, code } = await collect('ffprobe', [
    '-v',
    'error',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    path,
  ]);
  if (code !== 0) throw new MediaError('DEC-415', 'O arquivo não é um vídeo que o Decupa consiga ler.');
  const info = JSON.parse(stdout) as ProbeJson;
  const video = info.streams?.find((s) => s.codec_type === 'video');
  const durationS = Number(info.format?.duration);
  if (!video?.width || !video.height || !Number.isFinite(durationS) || durationS <= 0) {
    throw new MediaError('DEC-415', 'O arquivo não tem uma faixa de vídeo com duração conhecida.');
  }
  return {
    durationS,
    width: video.width,
    height: video.height,
    hasAudio: info.streams?.some((s) => s.codec_type === 'audio') ?? false,
  };
}

/** Roda o ffmpeg e informa, em segundos de mídia, até onde ele já foi. */
export async function runFfmpeg(
  args: string[],
  onSeconds?: (seconds: number) => void,
  cwd?: string,
): Promise<void> {
  const full = ['-hide_banner', '-nostdin', '-y', '-progress', 'pipe:1', '-nostats', ...args];
  await new Promise<void>((resolve, reject) => {
    const child = spawn('ffmpeg', full, { cwd });
    let tail = '';
    child.stdout.on('data', (d: Buffer) => {
      for (const line of d.toString().split('\n')) {
        const match = /^out_time_us=(\d+)/.exec(line);
        if (match && onSeconds) onSeconds(Number(match[1]) / 1_000_000);
      }
    });
    child.stderr.on('data', (d: Buffer) => (tail = (tail + d.toString()).slice(-2000)));
    child.on('error', () =>
      reject(new MediaError('DEC-500', 'O programa ffmpeg não está instalado neste servidor.')),
    );
    child.on('close', (code) =>
      code === 0
        ? resolve()
        : reject(new MediaError('DEC-500', `ffmpeg falhou: ${tail.trim().split('\n').pop() ?? ''}`)),
    );
  });
}

export function ffmpegAvailable(): Promise<boolean> {
  return collect('ffmpeg', ['-version']).then(
    (r) => r.code === 0,
    () => false,
  );
}

export { collect };
