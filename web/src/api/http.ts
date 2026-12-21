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

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  const text = typeof body === 'string';
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined || text ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : text ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'DEC-0', 'Sem conexão com o servidor. Verifique sua rede e tente de novo.');
  }
  if (!res.ok) throw await toError(res);
  return (await res.json()) as T;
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
