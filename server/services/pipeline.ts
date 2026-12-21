import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { groupWords } from '../../shared/cues.ts';
import type { Cue, Word } from '../../shared/types.ts';
import type { Db } from '../db/client.ts';
import { minutesCredited, minutesSpent } from '../db/billing.ts';
import * as projects from '../db/projects.ts';
import type { Curator, Transcriber } from '../providers/types.ts';
import { analyzeAudio } from './audio.ts';
import { MediaError, probe, runFfmpeg } from './ffmpeg.ts';
import { buildProxy, buildThumbs } from './previews.ts';
import { ProjectFiles } from './storage.ts';
import {
  buildCandidates,
  pickNonOverlapping,
  suggestionCount,
  suggestCuts,
  titleFromText,
  CENTERED_CROP,
  type Pick,
} from '../../shared/suggest.ts';
import { parseSubtitles } from './subtitle-import.ts';

const CHUNK_SECONDS = 1200;

/** Código gravado quando a pessoa cancela o processamento; a tela mostra como cancelado, não como erro. */
export const CANCELLED_CODE = 'DEC-498';

class Cancelled extends Error {}

export interface PipelineDeps {
  db: Db;
  dataDir: string;
  transcriber: Transcriber | null;
  curator: Curator | null;
  log: (message: string, error?: unknown) => void;
}

/** Progresso do pipeline: cada etapa ocupa uma faixa de 25 pontos, como nas quatro marcas da tela. */
const STAGE = { audio: 25, transcript: 50, cuts: 75, done: 100 } as const;

async function extractAudioChunks(
  source: string,
  dir: string,
  onSeconds: (s: number) => void,
): Promise<string[]> {
  mkdirSync(dir, { recursive: true });
  await runFfmpeg(
    [
      '-i',
      source,
      '-vn',
      '-ac',
      '1',
      '-ar',
      '16000',
      '-b:a',
      '32k',
      '-f',
      'segment',
      '-segment_time',
      String(CHUNK_SECONDS),
      join(dir, 'part-%03d.mp3'),
    ],
    onSeconds,
  );
  return readdirSync(dir)
    .filter((f) => f.startsWith('part-'))
    .sort()
    .map((f) => join(dir, f));
}

async function transcribeChunks(
  transcriber: Transcriber,
  parts: string[],
  report: (done: number) => void,
): Promise<Word[]> {
  const words: Word[] = [];
  for (const [index, part] of parts.entries()) {
    const offset = index * CHUNK_SECONDS;
    const chunk = await transcriber.transcribe(part);
    words.push(...chunk.map((w) => ({ ...w, start: w.start + offset, end: w.end + offset })));
    report((index + 1) / parts.length);
  }
  return words;
}

async function loadCues(
  deps: PipelineDeps,
  files: ProjectFiles,
  source: string,
  report: (fraction: number) => void,
): Promise<Cue[]> {
  if (existsSync(files.subtitleImport)) return parseSubtitles(readFileSync(files.subtitleImport, 'utf8'));
  if (!deps.transcriber) {
    throw new MediaError(
      'DEC-501',
      'A transcrição automática não está configurada neste servidor. Envie também a legenda .srt ou .vtt do vídeo.',
    );
  }
  const audioDir = join(files.root, 'audio');
  try {
    const parts = await extractAudioChunks(source, audioDir, (s) => report(Math.min(0.5, s / 600)));
    return groupWords(await transcribeChunks(deps.transcriber, parts, (f) => report(0.5 + f / 2)));
  } finally {
    rmSync(audioDir, { recursive: true, force: true });
  }
}

/** Escolhe os cortes: critérios determinísticos primeiro; o modelo, se houver, só refina a escolha. */
async function chooseCuts(
  deps: PipelineDeps,
  cues: Cue[],
  silences: { start: number; ms: number }[],
  durationS: number,
): Promise<{ picks: Pick[]; tokens: number }> {
  const count = suggestionCount(durationS);
  const base = suggestCuts(cues, silences, durationS);
  if (!deps.curator) return { picks: base, tokens: 0 };
  const pool = pickNonOverlapping(buildCandidates(cues, silences), count * 2);
  try {
    const result = await deps.curator.curate(
      pool.map((c, index) => ({ index, text: c.text, start: c.start, end: c.end })),
      count,
    );
    const picks = result.picks
      .map((p) => ({ pick: pool[p.index], title: p.title }))
      .flatMap(({ pick, title }) =>
        pick
          ? [
              {
                title: title || titleFromText(pick.text),
                start: pick.start,
                end: pick.end,
                crop: CENTERED_CROP,
              },
            ]
          : [],
      )
      .sort((a, b) => a.start - b.start);
    return picks.length ? { picks, tokens: result.tokens } : { picks: base, tokens: result.tokens };
  } catch (error) {
    deps.log('curadoria por modelo indisponível; mantendo critérios determinísticos', error);
    return { picks: base, tokens: 0 };
  }
}

export async function runPipeline(deps: PipelineDeps, projectId: string): Promise<void> {
  const { db } = deps;
  const row = projects.getProject(db, projectId);
  if (!row) return;
  const files = new ProjectFiles(deps.dataDir, projectId);
  const source = files.source(row.file_name);
  const cancelled = (): boolean => projects.getProject(db, projectId)?.error_code === CANCELLED_CODE;
  // cancelar marca o projeto como falho; a etapa em curso termina e o pipeline para na marca seguinte
  const progress = (value: number): void => {
    if (cancelled()) throw new Cancelled();
    projects.setProgress(db, projectId, 'processando', Math.round(value));
  };
  // chamado de dentro de eventos do ffmpeg: nunca lança, senão vira exceção não tratada do processo
  const tick = (value: number): void => {
    if (!cancelled()) projects.setProgress(db, projectId, 'processando', Math.round(value));
  };
  try {
    progress(STAGE.audio);
    const media = await probe(source);
    if (!media.hasAudio) throw new MediaError('DEC-422', 'Não há fala na trilha de áudio deste arquivo.');
    const minutes = Math.ceil(media.durationS / 60);
    const free = minutesCredited(db, row.workspace_id) - minutesSpent(db, row.workspace_id);
    if (minutes > free)
      throw new MediaError(
        'DEC-402',
        `Este vídeo usa ${minutes} min e restam ${Math.max(0, free)} min. Compre minutos na conta e tente de novo.`,
      );
    projects.setMedia(db, projectId, {
      durationS: media.durationS,
      width: media.width,
      height: media.height,
    });

    const audio = await analyzeAudio(source, (s) =>
      tick(STAGE.audio + Math.min(1, s / media.durationS) * 25),
    );
    writeFileSync(files.peaks, JSON.stringify(audio.peaks));
    projects.saveTranscript(db, projectId, [], audio.silences);

    progress(STAGE.transcript);
    const cues = await loadCues(deps, files, source, (f) => tick(STAGE.transcript + f * 25));
    if (!cues.length) throw new MediaError('DEC-422', 'Não há fala reconhecível neste arquivo.');
    projects.saveTranscript(db, projectId, cues, audio.silences);

    progress(STAGE.cuts);
    const { picks, tokens } = await chooseCuts(deps, cues, audio.silences, media.durationS);
    if (!picks.length)
      throw new MediaError('DEC-422', 'Nenhum trecho que sirva como Short foi encontrado neste vídeo.');
    projects.replaceCuts(db, projectId, picks);
    await buildThumbs(source, files.thumbsDir, (s) =>
      tick(STAGE.cuts + Math.min(1, s / media.durationS) * 24),
    );
    if (cancelled()) throw new Cancelled();
    projects.finishProject(db, projectId, { proxy: false, minutes, aiTokens: tokens });
  } catch (error) {
    if (error instanceof Cancelled) return;
    const known =
      error instanceof MediaError
        ? error
        : new MediaError('DEC-500', 'O processamento falhou por um erro interno. Tente de novo.');
    if (!(error instanceof MediaError)) deps.log('pipeline falhou', error);
    projects.setFailure(db, projectId, known.code, known.message);
    return;
  }
  try {
    await buildProxy(source, files.proxy);
    db.run('UPDATE projects SET has_proxy = 1 WHERE id = ?', projectId);
  } catch (error) {
    deps.log('proxy de reprodução não gerado; a bancada usa as miniaturas', error);
  }
}

/** Projetos que estavam em andamento quando o servidor caiu não têm como continuar: pedem nova tentativa. */
export function failInterrupted(db: Db): void {
  db.run(
    "UPDATE projects SET status = 'falhou', error_code = 'DEC-499', error_message = 'O processamento foi interrompido. Tente de novo.' WHERE status IN ('processando','enviando')",
  );
}
