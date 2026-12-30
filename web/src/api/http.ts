import { network } from '../state/network.ts';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

/** Código local do envio cancelado pela própria pessoa: não é erro para exibir. */
export const ABORTED = 'DEC-ABORT';

interface ErrorBody {
  error?: string;
  code?: string;
  fields?: Record<string, string>;
}

async function toError(res: Response): Promise<ApiError> {
  const body = (await res.json().catch(() => ({}))) as ErrorBody;
  return new ApiError(
    res.status,
    body.code ?? 'DEC-500',
    body.error ?? 'Algo deu errado. Tente de novo.',
    body.fields ?? {},
  );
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
    throw new ApiError(0, 'DEC-0', 'Sem conexão com o servidor. Verifique sua rede e tente de novo.');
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
    xhr.onerror = (): void =>
      reject(new ApiError(0, 'DEC-0', 'O envio foi interrompido. Verifique sua rede e tente de novo.'));
    xhr.onload = (): void => {
      if (xhr.status < 300) return resolve();
      const body = safeParse(xhr.responseText);
      reject(new ApiError(xhr.status, body.code ?? 'DEC-500', body.error ?? 'O envio falhou.'));
    };
    xhr.onabort = (): void => reject(new ApiError(0, ABORTED, 'Envio cancelado.'));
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
