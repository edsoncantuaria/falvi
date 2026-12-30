import { getConnInfo } from '@hono/node-server/conninfo';
import type { Context, MiddlewareHandler } from 'hono';
import type { Deps } from '../deps.ts';
import { errorBody } from '../http.ts';

interface Bucket {
  hits: number[];
}

/** Endereço informado pelo proxy: CF-Connecting-IP ou o último item de X-Forwarded-For, o que ele acrescentou. */
function proxiedAddress(c: Context): string | undefined {
  return (
    c.req.header('cf-connecting-ip')?.trim() || c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim()
  );
}

/**
 * Quem está chamando: o endereço da conexão. Os cabeçalhos só valem atrás de um proxy seu
 * (TRUST_PROXY=1); sem ele são texto livre do cliente.
 */
export function clientAddress(c: Context, trustProxy: boolean): string {
  const forwarded = trustProxy ? proxiedAddress(c) : undefined;
  if (forwarded) return forwarded;
  try {
    return getConnInfo(c).remote.address ?? 'local';
  } catch {
    // app.request() dos testes não abre conexão
    return 'local';
  }
}

export interface LimitOptions {
  perMinute: number;
  now?: () => number;
  trustProxy?: boolean;
}

/** Opções de limite a partir da configuração do servidor; `factor` afrouxa rotas de uso legítimo intenso. */
export function limits(deps: Deps, factor = 1): LimitOptions {
  return {
    perMinute: deps.config.RATE_LIMIT_PER_MINUTE * factor,
    now: deps.now,
    trustProxy: deps.config.TRUST_PROXY,
  };
}

/** Janela deslizante em memória: suficiente para um processo só; em vários, mover para Redis. */
export function rateLimit(
  name: string,
  { perMinute, now = Date.now, trustProxy = false }: LimitOptions,
): MiddlewareHandler {
  const buckets = new Map<string, Bucket>();
  return async (c, next) => {
    const key = `${name}:${clientAddress(c, trustProxy)}`;
    const at = now();
    const bucket = buckets.get(key) ?? { hits: [] };
    bucket.hits = bucket.hits.filter((t) => at - t < 60_000);
    if (bucket.hits.length >= perMinute) {
      const wait = Math.ceil((60_000 - (at - (bucket.hits[0] ?? at))) / 1000);
      c.header('Retry-After', String(wait));
      return c.json(errorBody('Muitas tentativas. Aguarde um instante e tente de novo.', 'DEC-429'), 429);
    }
    bucket.hits.push(at);
    buckets.set(key, bucket);
    await next();
  };
}
