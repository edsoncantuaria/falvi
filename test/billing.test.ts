import { afterEach, describe, expect, it } from 'vitest';
import { hmacHex } from '../server/providers/signature.ts';
import { verifyStripeSignature } from '../server/providers/stripe.ts';
import { verifyMercadoPagoSignature } from '../server/providers/mercadopago.ts';
import type { Receipt } from '../shared/types.ts';
import { WEBHOOK_SECRET, makeHarness, TestClient, type Harness } from './support/harness.ts';

let h: Harness;
afterEach(() => h.cleanup());

interface BillingState {
  balance: { free: number };
  receipts: Receipt[];
}

async function webhook(
  paymentId: string,
  status: 'paid' | 'failed' | 'refunded',
  signature?: string,
): Promise<Response> {
  const body = JSON.stringify({ paymentId, status });
  return h.app.request('/api/webhooks/fake', {
    method: 'POST',
    body,
    headers: { 'x-test-signature': signature ?? hmacHex(WEBHOOK_SECRET, body) },
  });
}

async function buy(client: TestClient, input: Record<string, unknown>): Promise<string> {
  const res = await client.json<{ paymentId: string; url: string }>('POST', '/api/billing/checkout', input);
  expect(res.status).toBe(201);
  return res.body.paymentId;
}

describe('compra de minutos', () => {
  it('Pix à vista: os minutos só entram quando o provedor confirma, e o recibo nasce nesse momento', async () => {
    h = makeHarness();
    const client = new TestClient(h);
    await client.register();
    const id = await buy(client, { plan: 'estudio', method: 'pix' });
    expect((await client.json<BillingState>('GET', '/api/billing')).body.balance.free).toBe(30);
    expect((await webhook(id, 'paid')).status).toBe(200);
    const state = (await client.json<BillingState>('GET', '/api/billing')).body;
    expect(state.balance.free).toBe(330);
    expect(state.receipts[0]).toMatchObject({ code: 'REC-0001', cents: 14900, pending: false, how: 'Pix' });
  });

  it('o aviso repetido do provedor não credita duas vezes', async () => {
    h = makeHarness();
    const client = new TestClient(h);
    await client.register();
    const id = await buy(client, { plan: 'criador', method: 'pix' });
    await webhook(id, 'paid');
    await webhook(id, 'paid');
    expect((await client.json<BillingState>('GET', '/api/billing')).body.balance.free).toBe(150);
  });

  it('cartão em 6 vezes registra as parcelas no recibo', async () => {
    h = makeHarness();
    const client = new TestClient(h);
    await client.register();
    await webhook(await buy(client, { plan: 'estudio', method: 'card', installments: 6 }), 'paid');
    expect((await client.json<BillingState>('GET', '/api/billing')).body.receipts[0]?.how).toBe('Cartão 6×');
  });

  it('metade agora e o resto em 30 dias: o restante fica em aberto e pode ser pago depois', async () => {
    h = makeHarness();
    const client = new TestClient(h);
    await client.register();
    const first = await buy(client, { plan: 'estudio', method: 'pix', splitPart: 0.5 });
    await webhook(first, 'paid');
    const state = (await client.json<BillingState>('GET', '/api/billing')).body;
    const open = state.receipts.find((r) => r.pending);
    expect(open).toMatchObject({ code: 'COB-0002', cents: 7450, what: 'Estúdio · 300 min · restante' });
    expect(state.balance.free).toBe(330);
    const charge = await client.json<{ url: string }>('POST', `/api/billing/payments/${open?.id}/charge`);
    expect(charge.status).toBe(200);
    await webhook(open?.id ?? '', 'paid');
    const after = (await client.json<BillingState>('GET', '/api/billing')).body;
    expect(after.receipts.every((r) => !r.pending)).toBe(true);
    expect(after.balance.free).toBe(330);
  });

  it('recusa aviso com assinatura errada e não mexe no saldo', async () => {
    h = makeHarness();
    const client = new TestClient(h);
    await client.register();
    const id = await buy(client, { plan: 'estudio', method: 'pix' });
    expect((await webhook(id, 'paid', 'ff'.repeat(32))).status).toBe(401);
    expect((await client.json<BillingState>('GET', '/api/billing')).body.balance.free).toBe(30);
  });

  it.each([
    [{ plan: 'ouro', method: 'pix' }, 'plan'],
    [{ plan: 'estudio', method: 'boleto' }, 'method'],
    [{ plan: 'estudio', method: 'card', installments: 13 }, 'installments'],
    [{ plan: 'estudio', method: 'card', installments: 1 }, 'installments'],
    [{ plan: 'estudio', method: 'pix', splitPart: 0.9 }, 'splitPart'],
  ])('valida a compra %j', async (input, field) => {
    h = makeHarness();
    const client = new TestClient(h);
    await client.register();
    const res = await client.json<{ fields: Record<string, string> }>('POST', '/api/billing/checkout', input);
    expect(res.status).toBe(422);
    expect(res.body.fields[field]).toBeTruthy();
  });

  it('sem provedor configurado a compra falha de forma visível', async () => {
    h = makeHarness({ activePayment: null, payments: new Map() });
    const client = new TestClient(h);
    await client.register();
    expect(
      (await client.json('POST', '/api/billing/checkout', { plan: 'estudio', method: 'pix' })).status,
    ).toBe(503);
  });

  it('um workspace não enxerga a cobrança de outro', async () => {
    h = makeHarness();
    const marina = new TestClient(h);
    await marina.register();
    const id = await buy(marina, { plan: 'estudio', method: 'pix' });
    const other = new TestClient(h);
    await other.register('outra@exemplo.com', 'Outra Conta');
    expect((await other.json('GET', `/api/billing/payments/${id}`)).status).toBe(404);
  });
});

describe('assinaturas dos provedores', () => {
  it('Stripe: aceita t.v1 válido e recusa corpo alterado ou relógio fora da tolerância', () => {
    const body = '{"type":"checkout.session.completed"}';
    const t = 1_800_000_000;
    const header = `t=${t},v1=${hmacHex('whsec', `${t}.${body}`)}`;
    expect(verifyStripeSignature(header, body, 'whsec', t * 1000)).toBe(true);
    expect(verifyStripeSignature(header, `${body} `, 'whsec', t * 1000)).toBe(false);
    expect(verifyStripeSignature(header, body, 'whsec', (t + 3600) * 1000)).toBe(false);
    expect(verifyStripeSignature(null, body, 'whsec', t * 1000)).toBe(false);
  });

  it('Mercado Pago: confere o manifesto id;request-id;ts', () => {
    const manifest = 'id:123;request-id:req-1;ts:1700000000;';
    const headers = new Headers({
      'x-signature': `ts=1700000000,v1=${hmacHex('seg', manifest)}`,
      'x-request-id': 'req-1',
    });
    expect(verifyMercadoPagoSignature(headers, '123', 'seg')).toBe(true);
    expect(verifyMercadoPagoSignature(headers, '124', 'seg')).toBe(false);
  });
});

describe('cancelar pedido e estorno', () => {
  it('cancelar um pedido aberto remove a cobrança e nada é creditado depois', async () => {
    h = makeHarness();
    const client = new TestClient(h);
    await client.register();
    const id = await buy(client, { plan: 'estudio', method: 'pix' });
    const open = (await client.json<BillingState>('GET', '/api/billing')).body.receipts[0];
    expect(open).toMatchObject({ pending: true, cancellable: true });
    expect((await client.json('POST', `/api/billing/payments/${id}/cancel`)).status).toBe(200);
    expect((await client.json<BillingState>('GET', '/api/billing')).body.receipts).toHaveLength(0);
    await webhook(id, 'paid');
    expect((await client.json<BillingState>('GET', '/api/billing')).body.balance.free).toBe(30);
  });

  it('cobrança paga não pode ser cancelada e outro workspace recebe 404', async () => {
    h = makeHarness();
    const client = new TestClient(h);
    await client.register();
    const id = await buy(client, { plan: 'criador', method: 'pix' });
    await webhook(id, 'paid');
    expect((await client.json('POST', `/api/billing/payments/${id}/cancel`)).status).toBe(409);
    const other = new TestClient(h);
    await other.register('outra@exemplo.com', 'Outra');
    expect((await other.json('POST', `/api/billing/payments/${id}/cancel`)).status).toBe(404);
  });

  it('estorno assinado devolve os minutos uma única vez e marca o recibo', async () => {
    h = makeHarness();
    const client = new TestClient(h);
    await client.register();
    const id = await buy(client, { plan: 'estudio', method: 'pix' });
    await webhook(id, 'paid');
    expect((await client.json<BillingState>('GET', '/api/billing')).body.balance.free).toBe(330);
    expect((await webhook(id, 'refunded', 'ff'.repeat(32))).status).toBe(401);
    expect((await webhook(id, 'refunded')).status).toBe(200);
    expect((await webhook(id, 'refunded')).status).toBe(200);
    const state = (await client.json<BillingState>('GET', '/api/billing')).body;
    expect(state.balance.free).toBe(30);
    expect(state.receipts[0]).toMatchObject({ refunded: true });
    expect(state.receipts[0]?.how).toContain('estornado');
  });
});
