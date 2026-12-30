import type { Params } from '@shared/i18n.ts';
import { lang, t, type Key } from '../lib/i18n/index.ts';
import { network } from '../state/network.ts';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** Chaves do texto de cada campo recusado. */
    readonly fields: Record<string, Key> = {},
    readonly key?: Key,
    readonly params?: Params,
  ) {
    super(message);
  }
}

/** O erro no idioma ativo: pela chave do servidor; sem chave, o texto alternativo. */
export function errorText(error: unknown, fallback: Key): string {
  if (!(error instanceof ApiError)) return t(fallback);
  if (error.key) return t(error.key, error.params);
  return lang.value === 'pt-BR' ? error.message : t(fallback);
}

/** Erro criado no próprio navegador: mensagem e chave são a mesma frase. */
const local = (status: number, code: string, key: Key): ApiError =>
  new ApiError(status, code, t(key), {}, key);

/** Código local do envio cancelado pela própria pessoa: não é erro para exibir. */
export const ABORTED = 'DEC-ABORT';

interface ErrorBody {
  error?: string;
  code?: string;
  fields?: Record<string, string>;
  key?: string;
  params?: Params;
  fieldKeys?: Record<string, string>;
}

function fromBody(status: number, body: ErrorBody, fallback: Key): ApiError {
  const fields = Object.fromEntries(
    Object.keys(body.fields ?? {}).map((name): [string, Key] => {
      const key = body.fieldKeys?.[name];
      return [name, key ? (`api.${key}` as Key) : 'http.invalidField'];
    }),
  );
  return new ApiError(
    status,
    body.code ?? 'DEC-500',
    body.error ?? t(fallback),
    fields,
    body.key ? (`api.${body.key}` as Key) : body.error ? undefined : fallback,
    body.params,
  );
}

async function toError(res: Response): Promise<ApiError> {
  const body = (await res.json().catch(() => ({}))) as ErrorBody;
  return fromBody(res.status, body, 'http.generic');
}

async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  const text = typeof body === 'string';
  try {
    res = await fetch(`/api${path}`, {
      method,
      signal,
      headers: body === undefined || text ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : text ? body : JSON.stringify(body),
    });
  } catch {
    if (!signal?.aborted) network.down = true;
    throw local(0, 'DEC-0', 'http.offline');
  }
  network.down = false;
  if (!res.ok) throw await toError(res);
  return (await res.json()) as T;
}

interface Flight {
  controller: AbortController;
  result: Promise<unknown>;
  /** Pedido mais novo da mesma leitura: quem esperava o antigo recebe o resultado dele. */
  next?: Flight;
}

const flights = new Map<string, Flight>();

/** Leituras refeitas cancelam a anterior, para resposta velha nunca sobrescrever a mais recente. */
function latest<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const flight: Flight = { controller, result: Promise.resolve() };
  const previous = flights.get(path);
  if (previous) {
    previous.next = flight;
    previous.controller.abort();
  }
  flights.set(path, flight);
  const settle = (own: () => T): T | Promise<T> => {
    if (flight.next) return flight.next.result as Promise<T>;
    flights.delete(path);
    return own();
  };
  const result = request<T>('GET', path, undefined, controller.signal).then(
    (value) => settle(() => value),
    (error: unknown) =>
      settle(() => {
        throw error;
      }),
  );
  flight.result = result;
  return result;
}

export function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  return method === 'GET' ? latest<T>(path) : request<T>(method, path, body);
}

/** Envia o vídeo em fluxo, com progresso: o corpo é o próprio arquivo, sem multipart nem cópia na memória. */
export function uploadFile(
  path: string,
  file: File,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', `/api${path}`);
    xhr.upload.onprogress = (e): void => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onerror = (): void => reject(local(0, 'DEC-0', 'http.uploadInterrupted'));
    xhr.onload = (): void => {
      if (xhr.status < 300) return resolve();
      reject(fromBody(xhr.status, safeParse(xhr.responseText), 'http.uploadFailed'));
    };
    xhr.onabort = (): void => reject(local(0, ABORTED, 'http.uploadCancelled'));
    signal?.addEventListener('abort', () => xhr.abort());
    xhr.send(file);
  });
}

function safeParse(text: string): ErrorBody {
  try {
    return JSON.parse(text) as ErrorBody;
  } catch {
    return {};
  }
}

export function mediaUrl(path: string): string {
  return `/api${path}`;
}
