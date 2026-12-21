import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Cut, ProjectDetail, RenderJob } from '../shared/types.ts';
import { fakeCurator, fakeTranscriber, makeHarness, TestClient, type Harness } from './support/harness.ts';
import { makeSampleVideo } from './support/media.ts';

const SECONDS = 100;
let h: Harness;
let video: Buffer;

beforeAll(() => {
  h = makeHarness({ curator: fakeCurator() });
  video = readFileSync(makeSampleVideo(h.dir, SECONDS));
});
afterAll(() => h.cleanup());

async function ingest(
  client: TestClient,
  title: string,
  file = 'amostra.mp4',
  subtitles?: string,
): Promise<string> {
  const created = await client.json<{ id: string }>('POST', '/api/projects', {
    title,
    file,
    size: video.length,
    client: 'Estúdio 04',
  });
  expect(created.status).toBe(201);
  if (subtitles)
    expect((await client.call('PUT', `/api/projects/${created.body.id}/subtitles`, subtitles)).status).toBe(
      200,
    );
  expect(
    (await client.call('PUT', `/api/projects/${created.body.id}/video`, new Uint8Array(video))).status,
  ).toBe(202);
  await h.deps.jobs.idle();
  return created.body.id;
}

describe('ingestão ponta a ponta com ffmpeg real', () => {
  it('transcreve, acha os silêncios, sugere cortes e debita os minutos', async () => {
    const client = new TestClient(h);
    await client.register();
    const id = await ingest(client, 'Entrevista de teste');
    const { body } = await client.json<ProjectDetail>('GET', `/api/projects/${id}`);
    expect(body).toMatchObject({
      status: 'sugerido',
      progress: 100,
      durationS: expect.closeTo(SECONDS, 0),
      width: 640,
      height: 360,
      minutes: 2,
      aiTokens: 321,
    });
    expect(body.silences.length).toBeGreaterThanOrEqual(3);
    expect(body.silences[0]?.ms).toBeGreaterThan(1500);
    expect(body.cues.length).toBe(10);
    expect(body.cuts.length).toBe(2);
    expect(body.cuts.every((c) => c.status === 'sugerido' && c.end - c.start >= 18)).toBe(true);
    expect(body.hasProxy).toBe(true);
    const billing = await client.json<{ balance: { free: number; used: number } }>('GET', '/api/billing');
    expect(billing.body.balance).toMatchObject({ free: 28, used: 2 });
    const peaks = await client.json<number[]>('GET', `/api/projects/${id}/peaks`);
    expect(peaks.body.length).toBeGreaterThan(SECONDS * 8 - 4);
    expect((await client.call('GET', `/api/projects/${id}/thumb?t=12`)).headers.get('content-type')).toBe(
      'image/jpeg',
    );
    const ranged = await client.call('GET', `/api/projects/${id}/proxy`, undefined, { range: 'bytes=0-99' });
    expect(ranged.status).toBe(206);
  });

  it('com legenda importada não chama a transcrição por IA', async () => {
    const solo = makeHarness({ transcriber: null });
    const client = new TestClient(solo);
    await client.register();
    const srt = Array.from(
      { length: 4 },
      (_, i) =>
        `${i + 1}\n00:00:${String(i * 10 + 2).padStart(2, '0')},000 --> 00:00:${String(i * 10 + 10).padStart(2, '0')},000\nfala número ${i} com palavras suficientes para o trecho\n`,
    ).join('\n');
    const created = await client.json<{ id: string }>('POST', '/api/projects', {
      title: 'Sem IA',
      file: 'amostra.mp4',
      size: video.length,
    });
    await client.call('PUT', `/api/projects/${created.body.id}/subtitles`, srt);
    await client.call('PUT', `/api/projects/${created.body.id}/video`, new Uint8Array(video));
    await solo.deps.jobs.idle();
    const { body } = await client.json<ProjectDetail>('GET', `/api/projects/${created.body.id}`);
    expect(body.status).toBe('sugerido');
    expect(body.cues[0]?.text).toContain('fala número 0');
    solo.cleanup();
  });

  it('sem transcrição configurada e sem legenda, falha com causa clara e permite nova tentativa', async () => {
    const solo = makeHarness({ transcriber: null });
    const client = new TestClient(solo);
    await client.register();
    const created = await client.json<{ id: string }>('POST', '/api/projects', {
      title: 'Sem provedor',
      file: 'amostra.mp4',
      size: video.length,
    });
    await client.call('PUT', `/api/projects/${created.body.id}/video`, new Uint8Array(video));
    await solo.deps.jobs.idle();
    const { body } = await client.json<ProjectDetail>('GET', `/api/projects/${created.body.id}`);
    expect(body).toMatchObject({ status: 'falhou', errorCode: 'DEC-501' });
    expect((await client.json('POST', `/api/projects/${created.body.id}/retry`)).status).toBe(202);
    solo.cleanup();
  });

  it('arquivo que não é vídeo falha com DEC-415 e não gasta minutos', async () => {
    const client = new TestClient(h);
    await client.register('lixo@exemplo.com', 'Conta Lixo');
    const created = await client.json<{ id: string }>('POST', '/api/projects', {
      title: 'Arquivo ruim',
      file: 'ruim.mp4',
      size: 10,
    });
    await client.call(
      'PUT',
      `/api/projects/${created.body.id}/video`,
      new Uint8Array(Buffer.from('isto não é um vídeo')),
    );
    await h.deps.jobs.idle();
    const { body } = await client.json<ProjectDetail>('GET', `/api/projects/${created.body.id}`);
    expect(body).toMatchObject({ status: 'falhou', errorCode: 'DEC-415', minutes: 0 });
  });

  it('sem minutos suficientes recusa antes de transcrever', async () => {
    const poor = makeHarness({ transcriber: fakeTranscriber(SECONDS) });
    poor.deps.config.FREE_TRIAL_MINUTES = 0;
    const client = new TestClient(poor);
    await client.call('POST', '/api/auth/register', {
      name: 'Sem Saldo',
      email: 'semsaldo@exemplo.com',
      password: 'senha1234',
    });
    poor.deps.db.run('UPDATE workspaces SET minutes_credited = 0');
    const created = await client.json<{ id: string }>('POST', '/api/projects', {
      title: 'Sem saldo',
      file: 'amostra.mp4',
      size: video.length,
    });
    await client.call('PUT', `/api/projects/${created.body.id}/video`, new Uint8Array(video));
    await poor.deps.jobs.idle();
    expect((await client.json<ProjectDetail>('GET', `/api/projects/${created.body.id}`)).body).toMatchObject({
      status: 'falhou',
      errorCode: 'DEC-402',
    });
    poor.cleanup();
  });

  it.each([
    [{ title: 'ab', file: 'a.mp4', size: 10 }, 'title'],
    [{ title: 'Título ok', file: 'a.avi', size: 10 }, 'file'],
    [{ title: 'Título ok', file: 'a.mp4', size: 5 * 1024 ** 3 }, 'size'],
  ])('valida o envio %j', async (input, field) => {
    const client = new TestClient(h);
    await client.register(`v${field}@exemplo.com`, 'Validação');
    const res = await client.json<{ fields: Record<string, string> }>('POST', '/api/projects', input);
    expect(res.status).toBe(422);
    expect(res.body.fields[field]).toBeTruthy();
  });
});

describe('bancada: decisões sobre os cortes', () => {
  let client: TestClient;
  let projectId: string;
  let cuts: Cut[];

  beforeAll(async () => {
    client = new TestClient(h);
    await client.register('bancada@exemplo.com', 'Conta Bancada');
    projectId = await ingest(client, 'Projeto da bancada');
    cuts = (await client.json<ProjectDetail>('GET', `/api/projects/${projectId}`)).body.cuts;
  });

  it('aprovar muda o estado do projeto para revisando', async () => {
    const first = cuts[0] as Cut;
    expect(
      (await client.json('PATCH', `/api/projects/${projectId}/cuts/${first.id}`, { status: 'aprovado' }))
        .status,
    ).toBe(200);
    expect((await client.json<ProjectDetail>('GET', `/api/projects/${projectId}`)).body).toMatchObject({
      status: 'revisando',
      cutsOk: 1,
    });
  });

  it('mexer nos tempos de um corte aprovado devolve para revisão', async () => {
    const first = cuts[0] as Cut;
    const res = await client.json<Cut>('PATCH', `/api/projects/${projectId}/cuts/${first.id}`, {
      end: first.end - 1,
    });
    expect(res.body.status).toBe('revisando');
  });

  it.each([
    [{ start: 0.1, end: 2 }, 'entre 5 e 90'],
    [{ start: 1, end: 200 }, 'dentro do vídeo'],
  ])('recusa tempos %j', async (patch, message) => {
    const res = await client.json<{ error: string }>(
      'PATCH',
      `/api/projects/${projectId}/cuts/${(cuts[0] as Cut).id}`,
      patch,
    );
    expect(res.status).toBe(422);
    expect(res.body.error).toContain(message);
  });

  it('cria corte manual, recusa sobreposição e edita a legenda recalculando os tempos', async () => {
    const detail = (await client.json<ProjectDetail>('GET', `/api/projects/${projectId}`)).body;
    const free = detail.cuts.map((c) => [c.start, c.end]).flat();
    expect(free.length).toBeGreaterThan(0);
    const overlap = await client.json('POST', `/api/projects/${projectId}/cuts`, {
      start: (cuts[0] as Cut).start + 1,
      end: (cuts[0] as Cut).start + 12,
    });
    expect(overlap.status).toBe(422);
    const cue = detail.cues[0];
    const edited = await client.json<{ words: unknown[] }>(
      'PUT',
      `/api/projects/${projectId}/cues/${cue?.id}`,
      { text: 'texto corrigido com cinco palavras' },
    );
    expect(edited.body.words).toHaveLength(5);
    expect(
      (await client.json('PUT', `/api/projects/${projectId}/cues/${cue?.id}`, { text: '  ' })).status,
    ).toBe(422);
  });

  it('outro workspace recebe 404 e Revisor não edita tempos', async () => {
    const stranger = new TestClient(h);
    await stranger.register('estranho@exemplo.com', 'Estranho');
    expect((await stranger.json('GET', `/api/projects/${projectId}`)).status).toBe(404);
    const owner = new TestClient(h);
    await owner.json('POST', '/api/auth/login', { email: 'bancada@exemplo.com', password: 'senha1234' });
    await owner.json('POST', '/api/team', { email: 'rev@exemplo.com', role: 'Revisor', space: 'Estúdio 04' });
    const link = /convite\/([\w-]+)/.exec(h.outbox.at(-1)?.text ?? '')?.[1] ?? '';
    const reviewer = new TestClient(h);
    await reviewer.json('POST', `/api/invites/${link}`, { name: 'Revisora', password: 'senha1234' });
    expect((await reviewer.json('GET', `/api/projects/${projectId}`)).status).toBe(200);
    expect(
      (await reviewer.json('PATCH', `/api/projects/${projectId}/cuts/${(cuts[1] as Cut).id}`, { start: 20 }))
        .status,
    ).toBe(403);
    expect(
      (
        await reviewer.json('PATCH', `/api/projects/${projectId}/cuts/${(cuts[1] as Cut).id}`, {
          status: 'descartado',
        })
      ).status,
    ).toBe(200);
    expect((await reviewer.json('DELETE', `/api/projects/${projectId}`)).status).toBe(403);
  });
});

describe('lote 9:16', () => {
  it('renderiza os clipes aprovados e entrega mp4, srt, vtt, edl, csv e ZIP', async () => {
    const client = new TestClient(h);
    await client.register('lote@exemplo.com', 'Conta Lote');
    const id = await ingest(client, 'Projeto do lote');
    const { cuts } = (await client.json<ProjectDetail>('GET', `/api/projects/${id}`)).body;
    const first = cuts[0] as Cut;
    await client.json('PATCH', `/api/projects/${id}/cuts/${first.id}`, { status: 'aprovado', crop: 0.5 });
    expect(
      (await client.json('POST', `/api/projects/${id}/render`, { cutIds: [(cuts[1] as Cut).id] })).status,
    ).toBe(422);
    const started = await client.json<RenderJob>('POST', `/api/projects/${id}/render`, {
      cutIds: [first.id],
      style: 'palavra',
      fps: 30,
    });
    expect(started.status).toBe(202);
    await h.deps.jobs.idle();
    const job = (await client.json<RenderJob>('GET', `/api/projects/${id}/render`)).body;
    expect(job).toMatchObject({ state: 'done', zipReady: true, settings: { style: 'palavra', fps: 30 } });
    expect(job.clips[0]).toMatchObject({ code: first.id && 'C01', state: 'done', pct: 100 });
    const clip = await client.call('GET', `/api/projects/${id}/render/${job.id}/clip/C01`);
    expect(clip.headers.get('content-type')).toBe('video/mp4');
    const zip = unzipSync(
      new Uint8Array(
        await (await client.call('GET', `/api/projects/${id}/render/${job.id}/zip`)).arrayBuffer(),
      ),
    );
    expect(Object.keys(zip).sort()).toEqual(['C01.mp4', 'C01.srt', 'C01.vtt', 'cortes.csv', 'cortes.edl']);
    expect((await client.json<ProjectDetail>('GET', `/api/projects/${id}`)).body.status).toBe('exportado');
    const probeOut = join(h.dir, 'projects', id, 'renders', job.id, 'C01.mp4');
    expect(readFileSync(probeOut).length).toBeGreaterThan(10_000);
  });

  it('exporta só legendas e tempos sem renderizar vídeo', async () => {
    const client = new TestClient(h);
    await client.register('texto@exemplo.com', 'Conta Texto');
    const id = await ingest(client, 'Projeto de texto');
    const { cuts } = (await client.json<ProjectDetail>('GET', `/api/projects/${id}`)).body;
    expect((await client.call('GET', `/api/projects/${id}/export/text`)).status).toBe(422);
    await client.json('PATCH', `/api/projects/${id}/cuts/${(cuts[0] as Cut).id}`, { status: 'aprovado' });
    const zip = unzipSync(
      new Uint8Array(await (await client.call('GET', `/api/projects/${id}/export/text`)).arrayBuffer()),
    );
    expect(Object.keys(zip).sort()).toEqual(['C01.srt', 'C01.vtt', 'cortes.csv', 'cortes.edl']);
  });

  it('link de revisão: o cliente aprova sem conta e só alcança o que foi aprovado', async () => {
    const client = new TestClient(h);
    await client.register('revisao@exemplo.com', 'Conta Revisão');
    const id = await ingest(client, 'Projeto da revisão');
    const { cuts } = (await client.json<ProjectDetail>('GET', `/api/projects/${id}`)).body;
    await client.json('PATCH', `/api/projects/${id}/cuts/${(cuts[0] as Cut).id}`, { status: 'revisando' });
    const link = await client.json<{ url: string }>('POST', `/api/projects/${id}/review-link`);
    const token = link.body.url.split('/revisao/')[1] ?? '';
    const anon = new TestClient(h);
    const page = await anon.json<{ cuts: Cut[] }>('GET', `/api/review/${token}`);
    expect(page.body.cuts.map((c) => c.id)).toEqual([(cuts[0] as Cut).id]);
    expect(
      (await anon.json('POST', `/api/review/${token}/cuts/${(cuts[0] as Cut).id}`, { decision: 'aprovado' }))
        .status,
    ).toBe(200);
    const unlisted = `/api/review/${token}/cuts/${(cuts[1] as Cut).id}`;
    expect((await anon.json('POST', unlisted, { decision: 'aprovado' })).status).toBe(404);
    expect((await client.json<ProjectDetail>('GET', `/api/projects/${id}`)).body.cutsOk).toBe(1);
    h.clock.now += 8 * 86_400_000;
    expect((await anon.json('GET', `/api/review/${token}`)).status).toBe(404);
    h.clock.now -= 8 * 86_400_000;
  });
});

/** Trava a fila de tarefas até `release()`: deixa o teste agir entre o pedido e a execução. */
function holdQueue(): () => void {
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  h.deps.jobs.enqueue(() => gate);
  return release;
}

describe('cancelar e retomar', () => {
  it('cancelar o processamento para o pipeline, não gasta minutos e permite nova tentativa', async () => {
    const client = new TestClient(h);
    await client.register('cancela@exemplo.com', 'Conta Cancela');
    const release = holdQueue();
    const created = await client.json<{ id: string }>('POST', '/api/projects', {
      title: 'Vídeo cancelado',
      file: 'amostra.mp4',
      size: video.length,
      client: '',
    });
    const id = created.body.id;
    await client.call('PUT', `/api/projects/${id}/video`, new Uint8Array(video));
    expect((await client.json('POST', `/api/projects/${id}/cancel`)).status).toBe(200);
    release();
    await h.deps.jobs.idle();
    const after = (await client.json<ProjectDetail>('GET', `/api/projects/${id}`)).body;
    expect(after).toMatchObject({ status: 'falhou', errorCode: 'DEC-498', minutes: 0 });
    expect((await client.json('POST', `/api/projects/${id}/cancel`)).status).toBe(409);
    expect((await client.json('POST', `/api/projects/${id}/retry`)).status).toBe(202);
    await h.deps.jobs.idle();
    expect((await client.json<ProjectDetail>('GET', `/api/projects/${id}`)).body.status).toBe('sugerido');
  });

  it('cancelar o lote preserva o que já saiu e retomar entrega o ZIP completo', async () => {
    const client = new TestClient(h);
    await client.register('cancelalote@exemplo.com', 'Conta Lote 2');
    const id = await ingest(client, 'Lote cancelado');
    const { cuts } = (await client.json<ProjectDetail>('GET', `/api/projects/${id}`)).body;
    for (const cut of cuts)
      await client.json('PATCH', `/api/projects/${id}/cuts/${cut.id}`, { status: 'aprovado' });
    const release = holdQueue();
    const started = await client.json<RenderJob>('POST', `/api/projects/${id}/render`, {
      cutIds: cuts.map((c) => c.id),
    });
    const base = `/api/projects/${id}/render/${started.body.id}`;
    expect((await client.json('POST', `${base}/cancel`)).status).toBe(200);
    release();
    await h.deps.jobs.idle();
    const cancelled = (await client.json<RenderJob>('GET', `/api/projects/${id}/render`)).body;
    expect(cancelled.state).toBe('cancelled');
    expect(cancelled.clips.every((c) => c.state === 'cancelled')).toBe(true);
    expect((await client.call('GET', `${base}/zip`)).status).toBe(409);
    expect((await client.json('POST', `${base}/cancel`)).status).toBe(409);
    expect((await client.json('POST', `${base}/resume`)).status).toBe(202);
    await h.deps.jobs.idle();
    const resumed = (await client.json<RenderJob>('GET', `/api/projects/${id}/render`)).body;
    expect(resumed).toMatchObject({ state: 'done', zipReady: true });
    const zip = unzipSync(new Uint8Array(await (await client.call('GET', `${base}/zip`)).arrayBuffer()));
    expect(Object.keys(zip)).toContain('C02.mp4');
    const other = new TestClient(h);
    await other.register('intruso@exemplo.com', 'Intruso');
    expect((await other.json('POST', `${base}/cancel`)).status).toBe(404);
  });

  it('revogar o link derruba o acesso do cliente na hora', async () => {
    const client = new TestClient(h);
    await client.register('revoga@exemplo.com', 'Conta Revoga');
    const id = await ingest(client, 'Link revogado');
    const { cuts } = (await client.json<ProjectDetail>('GET', `/api/projects/${id}`)).body;
    await client.json('PATCH', `/api/projects/${id}/cuts/${(cuts[0] as Cut).id}`, { status: 'revisando' });
    expect((await client.json('GET', `/api/projects/${id}/review-link`)).body).toMatchObject({
      active: false,
    });
    const link = await client.json<{ url: string }>('POST', `/api/projects/${id}/review-link`);
    const token = link.body.url.split('/revisao/')[1] ?? '';
    expect((await client.json('GET', `/api/projects/${id}/review-link`)).body).toMatchObject({
      active: true,
    });
    const anon = new TestClient(h);
    expect((await anon.json('GET', `/api/review/${token}`)).status).toBe(200);
    expect((await client.json('DELETE', `/api/projects/${id}/review-link`)).status).toBe(200);
    expect((await anon.json('GET', `/api/review/${token}`)).status).toBe(404);
    expect((await client.json('GET', `/api/projects/${id}/review-link`)).body).toMatchObject({
      active: false,
    });
  });
});
