import type { Context } from 'hono';
import { getCookie } from 'hono/cookie';
import type { ZodType } from 'zod';
import type { Deps } from './deps.ts';
import type { Principal } from './auth/policy.ts';
import { LANG_COOKIE, toLang, type Lang } from '../shared/i18n.ts';
import { identify } from '../shared/messages.ts';

export interface Env {
  Variables: { principal: Principal };
}

export class HttpError extends Error {
  constructor(
    readonly status: 400 | 401 | 402 | 403 | 404 | 409 | 413 | 422 | 429 | 500 | 502 | 503,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

/** Idioma salvo por quem fez o pedido (cookie `falvi_lang`); sem ele, inglês. */
export const langOf = (c: Context): Lang => toLang(getCookie(c, LANG_COOKIE));

/** Corpo de erro da API: a mensagem de sempre, mais a chave estável que o cliente traduz. */
export function errorBody(error: string, code: string, fields?: Record<string, string>): object {
  const known = identify(error);
  const fieldKeys = Object.fromEntries(
    Object.entries(fields ?? {}).flatMap(([name, text]) => {
      const field = identify(text);
      return field ? [[name, field.key]] : [];
    }),
  );
  return { error, code, ...known, fields, ...(fields && { fieldKeys }) };
}

export const notFound = (what: string): HttpError => new HttpError(404, 'DEC-404', `${what} não encontrado.`);

/** Valida o corpo JSON; cada campo inválido volta com a mensagem em português para aparecer ao lado do campo. */
export async function readBody<T>(c: Context, schema: ZodType<T>): Promise<T> {
  const raw: unknown = await c.req.json().catch(() => null);
  const parsed = schema.safeParse(raw);
  if (parsed.success) return parsed.data;
  const fields: Record<string, string> = {};
  for (const issue of parsed.error.issues) fields[String(issue.path[0] ?? 'corpo')] ??= issue.message;
  throw new HttpError(422, 'DEC-422', 'Confira os campos destacados.', fields);
}

export function appUrl(deps: Deps, path: string): string {
  return `${deps.config.APP_URL.replace(/\/$/, '')}${path}`;
}
