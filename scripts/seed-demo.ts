import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Cria uma conta de demonstração com um vídeo já decupado, falando com um servidor em execução.
 * Opcional: o app não tem modo demo. As credenciais vêm do ambiente, nunca do código.
 *   SEED_EMAIL=... SEED_PASSWORD=... [APP_URL=http://localhost:8787] npm run seed:demo
 */
const base = process.env.APP_URL ?? 'http://localhost:8787';
const email = process.env.SEED_EMAIL;
const password = process.env.SEED_PASSWORD;
if (!email || !password) {
  console.error('Defina SEED_EMAIL e SEED_PASSWORD para criar a conta de demonstração.');
  process.exit(1);
}

const SECONDS = 60;
const SRT = Array.from({ length: SECONDS / 10 }, (_, i) => {
  const at = (s: number): string => `00:00:${String(i * 10 + s).padStart(2, '0')},000`;
  return `${i + 1}\n${at(2)} --> ${at(9)}\nTrecho ${i + 1} da gravação de demonstração, com uma fala curta para cada pausa.\n`;
}).join('\n');

let cookie = '';
async function call(method: string, path: string, body?: string | Uint8Array | object): Promise<Response> {
  const plain = typeof body === 'string' || body instanceof Uint8Array;
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: {
      origin: new URL(base).origin,
      ...(cookie ? { cookie } : {}),
      ...(body && !plain ? { 'content-type': 'application/json' } : {}),
    },
    body: body === undefined ? undefined : plain ? (body as RequestInit['body']) : JSON.stringify(body),
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0] ?? '';
  return res;
}

function sampleVideo(dir: string): string {
  const out = join(dir, 'demonstracao.mp4');
  const tone = `aevalsrc=0.4*sin(2*PI*220*t)*gt(mod(t\\,10)\\,2):s=16000:d=${SECONDS}`;
  const run = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-y',
      '-loop',
      '1',
      '-framerate',
      '15',
      '-t',
      String(SECONDS),
      '-i',
      'web/public/demo/q1.jpg',
      '-f',
      'lavfi',
      '-i',
      tone,
      '-vf',
      'scale=1280:720,format=yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-c:a',
      'aac',
      '-shortest',
      out,
    ],
    { encoding: 'utf8' },
  );
  if (run.status !== 0) throw new Error(`ffmpeg não gerou o vídeo: ${run.stderr.slice(-300)}`);
  return out;
}

const dir = mkdtempSync(join(tmpdir(), 'decupa-seed-'));
try {
  const registered = await call('POST', '/auth/register', {
    name: 'Estúdio de demonstração',
    email,
    password,
  });
  if (registered.status === 409) {
    const login = await call('POST', '/auth/login', { email, password });
    if (!login.ok) throw new Error('A conta já existe e a senha não confere.');
  } else if (!registered.ok) throw new Error(`Cadastro falhou: ${await registered.text()}`);

  const video = readFileSync(sampleVideo(dir));
  const created = await call('POST', '/projects', {
    title: 'Entrevista de demonstração',
    client: '',
    file: 'demonstracao.mp4',
    size: video.length,
  });
  if (!created.ok) throw new Error(`Projeto não criado: ${await created.text()}`);
  const { id } = (await created.json()) as { id: string };
  await call('PUT', `/projects/${id}/subtitles`, SRT);
  const sent = await call('PUT', `/projects/${id}/video`, video);
  if (!sent.ok) throw new Error(`Envio do vídeo falhou: ${await sent.text()}`);
  console.info(`Projeto de demonstração enviado em ${base}. Entre com ${email}.`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
