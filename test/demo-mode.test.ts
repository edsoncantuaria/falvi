import { Hono } from 'hono';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clientAddress } from '../server/auth/rate-limit.ts';
import { isTestPayment } from '../server/providers/payments.ts';
import { api } from '../web/src/api/http.ts';
import { testPaymentText } from '../web/src/lib/test-payment-text.ts';
import { network } from '../web/src/state/network.ts';

describe('aviso de pagamento de demonstração', () => {
  it('só existe com chave de teste do Stripe ou com o dublê', () => {
    expect(isTestPayment('stripe', 'sk_test_abc')).toBe(true);
    expect(isTestPayment('stripe', 'sk_live_abc')).toBe(false);
    expect(isTestPayment('mercadopago', 'sk_test_abc')).toBe(false);
    expect(isTestPayment('mercadopago', undefined, 'TEST-123')).toBe(true);
    expect(isTestPayment('mercadopago', 'sk_test_abc', 'APP_USR-123')).toBe(false);
    expect(isTestPayment(null, 'sk_test_abc')).toBe(false);
    expect(isTestPayment('fake', undefined)).toBe(true);
  });

  it('segue o idioma do app, com inglês como padrão', () => {
    expect(testPaymentText('en-US').title).toBe('Demo payment');
    expect(testPaymentText('es-AR').title).toBe('Pago de demostración');
    expect(testPaymentText('pt-BR').title).toBe('Pagamento de demonstração');
    expect(testPaymentText('fr-FR').title).toBe('Demo payment');
  });
});

describe('endereço de quem chama', () => {
  const app = new Hono()
    .get('/proxy', (c) => c.text(clientAddress(c, true)))
    .get('/direto', (c) => c.text(clientAddress(c, false)));
  const ask = async (path: string, headers: Record<string, string>): Promise<string> =>
    (await app.request(path, { headers })).text();
  const both = { 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '10.0.0.1, 198.51.100.2' };

  it('atrás do proxy, CF-Connecting-IP vem primeiro', async () => {
    expect(await ask('/proxy', both)).toBe('203.0.113.7');
  });
  it('sem CF-Connecting-IP, vale o último item de X-Forwarded-For', async () => {
    expect(await ask('/proxy', { 'x-forwarded-for': both['x-forwarded-for'] })).toBe('198.51.100.2');
  });
  it('sem proxy confiável, nenhum cabeçalho vale', async () => {
    expect(await ask('/direto', both)).toBe('local');
  });
});

describe('cliente da API', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    network.down = false;
  });

  it('a resposta antiga de uma leitura refeita não sobrescreve a nova', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', (_url: string, init: RequestInit) => {
      calls += 1;
      const value = calls;
      return new Promise<Response>((resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError')));
        setTimeout(() => resolve(Response.json({ value })), 5);
      });
    });
    const [first, second] = await Promise.all([api('GET', '/x'), api('GET', '/x')]);
    expect(first).toEqual({ value: 2 });
    expect(second).toEqual({ value: 2 });
    expect(network.down).toBe(false);
  });

  it('falha de rede liga o aviso sem virar 401', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
    await expect(api('GET', '/y')).rejects.toMatchObject({ status: 0 });
    expect(network.down).toBe(true);
  });
});
