import type { MiddlewareHandler } from 'hono';

interface Bucket {
  hits: number[];
}

/** Janela deslizante em memória: suficiente para um processo só; em vários, mover para Redis. */
export function rateLimit(
  name: string,
  limitPerMinute: number,
  now: () => number = Date.now,
): MiddlewareHandler {
  const buckets = new Map<string, Bucket>();
  return async (c, next) => {
    const forwarded = c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
    const key = `${name}:${forwarded ?? c.req.header('host') ?? 'local'}:${c.req.header('user-agent') ?? ''}`;
    const at = now();
    const bucket = buckets.get(key) ?? { hits: [] };
    bucket.hits = bucket.hits.filter((t) => at - t < 60_000);
    if (bucket.hits.length >= limitPerMinute) {
      const wait = Math.ceil((60_000 - (at - (bucket.hits[0] ?? at))) / 1000);
      c.header('Retry-After', String(wait));
      return c.json(
        { error: 'Muitas tentativas. Aguarde um instante e tente de novo.', code: 'DEC-429' },
        429,
      );
    }
    bucket.hits.push(at);
    buckets.set(key, bucket);
    await next();
  };
}
