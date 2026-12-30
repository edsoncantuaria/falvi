import { createReadStream, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import type { Context } from 'hono';
import { errorBody } from '../http.ts';

/** Entrega um arquivo com suporte a Range, que é o que o <video> precisa para avançar e voltar. */
export function serveFile(c: Context, path: string, type: string, download?: string): Response {
  let size: number;
  try {
    size = statSync(path).size;
  } catch {
    return c.json(errorBody('Arquivo não encontrado.', 'DEC-404'), 404);
  }
  const headers: Record<string, string> = {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=60',
  };
  if (download) headers['Content-Disposition'] = `attachment; filename="${download}"`;
  const range = /^bytes=(\d*)-(\d*)$/.exec(c.req.header('range') ?? '');
  if (!range || size === 0) {
    return new Response(Readable.toWeb(createReadStream(path)) as ReadableStream, {
      headers: { ...headers, 'Content-Length': String(size) },
    });
  }
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start > end || start >= size)
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream, {
    status: 206,
    headers: {
      ...headers,
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
    },
  });
}
