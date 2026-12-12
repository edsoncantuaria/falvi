import { spawn } from 'node:child_process';
import { createServer } from 'node:net';

/** Sobe o servidor de demonstração (dublês, sem rede externa) na porta pedida, roda `use` e encerra. */
export async function withShowcaseServer(port: number, use: (base: string) => Promise<void>): Promise<void> {
  const base = `http://localhost:${port}`;
  await assertFree(port);
  const server = spawn('npx', ['tsx', 'e2e/server.ts'], {
    env: { ...process.env, E2E_PORT: String(port), E2E_SHOWCASE: '1' },
    stdio: 'ignore',
    detached: true,
  });
  try {
    await waitFor(base);
    await use(base);
  } finally {
    if (server.pid && server.exitCode === null) process.kill(-server.pid, 'SIGTERM');
  }
}

async function waitFor(base: string): Promise<void> {
  for (let i = 0; i < 120; i += 1) {
    const up = await fetch(`${base}/api/health`).then(
      (r) => r.ok,
      () => false,
    );
    if (up) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('O servidor de demonstração não subiu.');
}

/** Porta ocupada faria as capturas saírem de outro servidor: melhor falhar. */
function assertFree(port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const probe = createServer()
      .once('error', () => reject(new Error(`A porta ${port} está em uso.`)))
      .once('listening', () => probe.close(() => resolve()))
      .listen(port);
  });
}
