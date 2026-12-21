import type { PaymentProvider } from './types.ts';
import { hmacHex, safeEqualHex } from './signature.ts';

const API = 'https://api.mercadopago.com';

export interface MercadoPagoOptions {
  accessToken: string;
  webhookSecret: string;
}

/** Manifesto assinado pelo Mercado Pago: `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`. */
export function verifyMercadoPagoSignature(headers: Headers, dataId: string, secret: string): boolean {
  const parts = Object.fromEntries(
    (headers.get('x-signature') ?? '').split(',').map((p) => p.trim().split('=') as [string, string]),
  );
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${headers.get('x-request-id') ?? ''};ts:${parts.ts};`;
  return safeEqualHex(parts.v1, hmacHex(secret, manifest));
}

interface PaymentBody {
  status?: string;
  external_reference?: string;
}

export function createMercadoPago(
  options: MercadoPagoOptions,
  fetchImpl: typeof fetch = fetch,
): PaymentProvider {
  const auth = { Authorization: `Bearer ${options.accessToken}` };
  return {
    name: 'mercadopago',
    async createCheckout(input) {
      const excluded =
        input.method === 'pix'
          ? [{ id: 'credit_card' }, { id: 'debit_card' }]
          : [{ id: 'bank_transfer' }, { id: 'ticket' }];
      const response = await fetchImpl(`${API}/checkout/preferences`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [
            { title: input.title, quantity: 1, currency_id: 'BRL', unit_price: input.amountCents / 100 },
          ],
          payer: { email: input.payer.email, name: input.payer.name },
          external_reference: input.paymentId,
          notification_url: input.notifyUrl,
          back_urls: { success: input.returnUrl, failure: input.returnUrl, pending: input.returnUrl },
          auto_return: 'approved',
          payment_methods: {
            excluded_payment_types: excluded,
            installments: input.method === 'card' ? input.installments : 1,
            default_installments: input.method === 'card' ? input.installments : 1,
          },
        }),
      });
      const body = (await response.json()) as { id?: string; init_point?: string; message?: string };
      if (!response.ok || !body.id || !body.init_point)
        throw new Error(`Mercado Pago recusou a cobrança: ${body.message ?? response.status}`);
      return { ref: body.id, url: body.init_point };
    },
    async parseWebhook(headers, _rawBody, url) {
      const dataId = url.searchParams.get('data.id') ?? url.searchParams.get('id');
      if (!dataId) return null;
      if (!verifyMercadoPagoSignature(headers, dataId, options.webhookSecret))
        throw new Error('Assinatura do webhook inválida.');
      if ((url.searchParams.get('type') ?? url.searchParams.get('topic')) !== 'payment') return null;
      // o aviso só diz "algo mudou": o estado verdadeiro vem da API, com o nosso token
      const response = await fetchImpl(`${API}/v1/payments/${encodeURIComponent(dataId)}`, { headers: auth });
      if (!response.ok) throw new Error(`Não foi possível consultar o pagamento ${dataId}.`);
      const payment = (await response.json()) as PaymentBody;
      if (!payment.external_reference) return null;
      if (payment.status === 'approved')
        return { paymentId: payment.external_reference, providerRef: dataId, status: 'paid' };
      if (payment.status === 'refunded' || payment.status === 'charged_back')
        return { paymentId: payment.external_reference, providerRef: dataId, status: 'refunded' };
      if (payment.status === 'rejected' || payment.status === 'cancelled')
        return { paymentId: payment.external_reference, providerRef: dataId, status: 'failed' };
      return null;
    },
  };
}
