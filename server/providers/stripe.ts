import type { PaymentProvider, WebhookEvent } from './types.ts';
import { hmacHex, safeEqualHex } from './signature.ts';

const API = 'https://api.stripe.com/v1';
const TOLERANCE_SECONDS = 300;

export interface StripeOptions {
  secretKey: string;
  webhookSecret: string;
}

interface StripeEvent {
  type: string;
  data: {
    object: {
      id: string;
      client_reference_id?: string | null;
      payment_status?: string;
      metadata?: { payment_id?: string };
    };
  };
}

/** Confere `t=...,v1=...` do cabeçalho Stripe-Signature: HMAC-SHA256 de "t.corpo" com a chave do webhook. */
export function verifyStripeSignature(
  header: string | null,
  rawBody: string,
  secret: string,
  nowMs: number,
): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]));
  const timestamp = Number(parts.t);
  if (!parts.v1 || !Number.isFinite(timestamp)) return false;
  if (Math.abs(nowMs / 1000 - timestamp) > TOLERANCE_SECONDS) return false;
  return safeEqualHex(parts.v1, hmacHex(secret, `${timestamp}.${rawBody}`));
}

export function createStripe(
  options: StripeOptions,
  fetchImpl: typeof fetch = fetch,
  now: () => number = Date.now,
): PaymentProvider {
  return {
    name: 'stripe',
    async createCheckout(input) {
      const form = new URLSearchParams({
        mode: 'payment',
        client_reference_id: input.paymentId,
        customer_email: input.payer.email,
        success_url: input.returnUrl,
        cancel_url: input.returnUrl,
        'line_items[0][quantity]': '1',
        'line_items[0][price_data][currency]': 'brl',
        'line_items[0][price_data][unit_amount]': String(input.amountCents),
        'line_items[0][price_data][product_data][name]': input.title,
        'payment_intent_data[metadata][payment_id]': input.paymentId,
        'payment_method_types[0]': input.method === 'pix' ? 'pix' : 'card',
      });
      if (input.method === 'card') form.set('payment_method_options[card][installments][enabled]', 'true');
      const response = await fetchImpl(`${API}/checkout/sessions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${options.secretKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form,
      });
      const body = (await response.json()) as { id?: string; url?: string; error?: { message?: string } };
      if (!response.ok || !body.id || !body.url)
        throw new Error(`Stripe recusou a cobrança: ${body.error?.message ?? response.status}`);
      return { ref: body.id, url: body.url };
    },
    async parseWebhook(headers, rawBody) {
      if (!verifyStripeSignature(headers.get('stripe-signature'), rawBody, options.webhookSecret, now())) {
        throw new Error('Assinatura do webhook inválida.');
      }
      const event = JSON.parse(rawBody) as StripeEvent;
      const object = event.data.object;
      if (event.type === 'charge.refunded' && object.metadata?.payment_id)
        return { paymentId: object.metadata.payment_id, providerRef: object.id, status: 'refunded' };
      const paymentId = object.client_reference_id;
      if (!paymentId) return null;
      const paid = event.type === 'checkout.session.completed' && object.payment_status === 'paid';
      const settled = event.type === 'checkout.session.async_payment_succeeded';
      const failed =
        event.type === 'checkout.session.async_payment_failed' || event.type === 'checkout.session.expired';
      if (paid || settled)
        return { paymentId, providerRef: object.id, status: 'paid' } satisfies WebhookEvent;
      if (failed) return { paymentId, providerRef: object.id, status: 'failed' } satisfies WebhookEvent;
      return null;
    },
  };
}
