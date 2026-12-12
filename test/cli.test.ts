import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseCutsCsv } from '../cli/cuts-csv.ts';
import { toCsv } from '../server/services/captions.ts';
import { makeSampleVideo } from './support/media.ts';

describe('cortes.csv da linha de comando', () => {
  it('lê de volta o que o servidor exporta, com aspas e vírgulas no título', () => {
    const exported = toCsv([
      {
        id: 'x',
        code: 'C01',
        title: 'A regra, "dos" 600 ms',
        start: 62,
        end: 109,
        status: 'aprovado',
        crop: 0.684,
      },
    ]);
    expect(parseCutsCsv(exported)).toEqual([
      { code: 'C01', title: 'A regra, "dos" 600 ms', start: 62, end: 109, crop: 0.684 },
    ]);
  });

  it('recusa cabeçalho errado, tempo inválido e saída antes da entrada', () => {
    expect(() => parseCutsCsv('a,b\n1,2')).toThrow(/cabeçalho/);
    const head = 'codigo,entrada,saida,duracao_s,recorte,titulo';
    expect(() => parseCutsCsv(`${head}\nC01,1:2,00:00:09,5,0.1,"t"`)).toThrow(/HH:MM:SS/);
    expect(() => parseCutsCsv(`${head}\nC01,00:00:09,00:00:05,5,0.1,"t"`)).toThrow(/depois da entrada/);
    expect(() => parseCutsCsv(`${head}\nC01,00:00:01,00:00:05,5,2,"t"`)).toThrow(/recorte/);
  });
});

describe('npm run cli -- cut', () => {
  let dir = '';
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'decupa-cli-'));
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('renderiza o clipe 9:16 com legenda a partir do vídeo, do csv e da legenda', () => {
    const video = makeSampleVideo(dir, 20);
    writeFileSync(
      join(dir, 'cortes.csv'),
      toCsv([{ id: 'x', code: 'C01', title: 'Teste', start: 2, end: 9, status: 'aprovado', crop: 0.3 }]),
    );
    writeFileSync(join(dir, 'legenda.srt'), '1\n00:00:02,000 --> 00:00:08,000\nolá mundo da decupagem\n');
    const out = join(dir, 'lote');
    const run = spawnSync(
      'npx',
      [
        'tsx',
        'cli/decupa.ts',
        'cut',
        '--input',
        video,
        '--cuts',
        join(dir, 'cortes.csv'),
        '--captions',
        join(dir, 'legenda.srt'),
        '--out',
        out,
      ],
      { encoding: 'utf8' },
    );
    expect(run.status, run.stderr).toBe(0);
    expect(readFileSync(join(out, 'C01.srt'), 'utf8')).toContain('olá mundo');
    const probe = spawnSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', join(out, 'C01.mp4')],
      { encoding: 'utf8' },
    );
    expect(probe.stdout).toContain('1080,1920');
  }, 60_000);

  it('sai com erro claro quando falta o vídeo', () => {
    const run = spawnSync(
      'npx',
      ['tsx', 'cli/decupa.ts', 'cut', '--input', join(dir, 'nao-existe.mp4'), '--cuts', 'x.csv'],
      { encoding: 'utf8' },
    );
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('--input');
  }, 30_000);
});
