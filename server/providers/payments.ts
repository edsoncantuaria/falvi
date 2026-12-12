import type { Config } from '../config.ts';
import { createMercadoPago } from './mercadopago.ts';
import { createStripe } from './stripe.ts';
import type { PaymentProvider } from './types.ts';

/** Provedores habilitados pelo ambiente, indexados pelo nome usado na rota do webhook. */
export function createPaymentProviders(config: Config): Map<string, PaymentProvider> {
  const providers = new Map<string, PaymentProvider>();
  if (
    config.PAYMENT_PROVIDER === 'mercadopago' &&
    config.MERCADOPAGO_ACCESS_TOKEN &&
    config.MERCADOPAGO_WEBHOOK_SECRET
  ) {
    providers.set(
      'mercadopago',
      createMercadoPago({
        accessToken: config.MERCADOPAGO_ACCESS_TOKEN,
        webhookSecret: config.MERCADOPAGO_WEBHOOK_SECRET,
      }),
    );
  }
  if (config.PAYMENT_PROVIDER === 'stripe' && config.STRIPE_SECRET_KEY && config.STRIPE_WEBHOOK_SECRET) {
    providers.set(
      'stripe',
      createStripe({ secretKey: config.STRIPE_SECRET_KEY, webhookSecret: config.STRIPE_WEBHOOK_SECRET }),
    );
  }
  return providers;
}
