import { Hono } from 'hono';
import { z } from 'zod';
import { MAX_INSTALLMENTS, MIN_INSTALLMENTS, PLANS, SPLIT_PARTS } from '../../shared/limits.ts';
import type { MinutesBalance, PlanId } from '../../shared/types.ts';
import type { Principal } from '../auth/policy.ts';
import { requireAuth, requireCan } from '../auth/middleware.ts';
import { limits, rateLimit } from '../auth/rate-limit.ts';
import type { Lang } from '../../shared/i18n.ts';
import { planName } from '../../shared/plans.ts';
import * as billing from '../db/billing.ts';
import * as projects from '../db/projects.ts';
import type { Deps } from '../deps.ts';
import { isTestPayment } from '../providers/payments.ts';
import { HttpError, appUrl, langOf, notFound, readBody, type Env } from '../http.ts';

const checkoutSchema = z
  .object({
    plan: z.enum(['criador', 'estudio', 'agencia'], 'Escolha um bloco de minutos.'),
    method: z.enum(['pix', 'card'], 'Escolha Pix ou cartão.'),
    installments: z.number().int().min(MIN_INSTALLMENTS).max(MAX_INSTALLMENTS).default(MIN_INSTALLMENTS),
    splitPart: z.number().nullable().default(null),
  })
  .refine((v) => v.splitPart === null || (SPLIT_PARTS as readonly number[]).includes(v.splitPart), {
    message: 'Escolha 30%, metade ou 70%.',
    path: ['splitPart'],
  });

export function billingRoutes(deps: Deps): Hono<Env> {
  const app = new Hono<Env>();
  app.use(requireAuth(deps));

  app.get('/', (c) => {
    const p = c.get('principal');
    const used = billing.minutesSpent(deps.db, p.workspaceId);
    const balance: MinutesBalance = {
      free: Math.max(0, billing.minutesCredited(deps.db, p.workspaceId) - used),
      used,
      usedByProject: projects.minutesUsed(deps.db, p.workspaceId),
    };
    return c.json({
      balance,
      receipts: billing.listReceipts(deps.db, p.workspaceId),
      plans: Object.values(PLANS),
      paymentsEnabled: deps.activePayment !== null,
      pagamentoTeste: isTestPayment(
        deps.activePayment,
        deps.config.STRIPE_SECRET_KEY,
        deps.config.MERCADOPAGO_ACCESS_TOKEN,
      ),
      provedorPagamento: deps.activePayment,
    });
  });

  /** Abre a cobrança no provedor configurado e devolve o endereço onde a pessoa conclui o pagamento. */
  async function openCheckout(
    p: Principal,
    paymentId: string,
    lang: Lang,
  ): Promise<{ url: string; paymentId: string }> {
    const provider = deps.activePayment ? deps.payments.get(deps.activePayment) : undefined;
    if (!provider)
      throw new HttpError(
        503,
        'DEC-503',
        'O pagamento não está configurado neste servidor. Fale com quem administra o Falvi.',
      );
    const payment = billing.getPayment(deps.db, paymentId);
    if (!payment || payment.workspace_id !== p.workspaceId) throw notFound('Cobrança');
    const plan = PLANS[payment.plan_id as PlanId];
    try {
      const charge = await provider.createCheckout({
        paymentId,
        title: `Falvi · ${planName(lang, plan.id)} · ${plan.minutes} min`,
        amountCents: payment.amount_cents,
        method: payment.method,
        installments: payment.installments,
        payer: { email: p.email, name: p.name },
        returnUrl: appUrl(deps, `/app/conta?pagamento=${paymentId}`),
        notifyUrl: appUrl(deps, `/api/webhooks/${provider.name}`),
      });
      billing.attachCharge(deps.db, paymentId, provider.name, charge.ref);
      return { url: charge.url, paymentId };
    } catch (error) {
      console.error('falha ao abrir cobrança', error);
      throw new HttpError(
        502,
        'DEC-502',
        'O provedor de pagamento não aceitou a cobrança agora. Tente de novo em instantes.',
      );
    }
  }

  app.post('/checkout', requireCan('billing'), rateLimit('checkout', limits(deps)), async (c) => {
    const body = await readBody(c, checkoutSchema);
    if (!deps.activePayment)
      throw new HttpError(
        503,
        'DEC-503',
        'O pagamento não está configurado neste servidor. Fale com quem administra o Falvi.',
      );
    const { firstPaymentId } = billing.createOrder(deps.db, {
      ...body,
      workspaceId: c.get('principal').workspaceId,
      now: deps.now(),
    });
    try {
      return c.json(await openCheckout(c.get('principal'), firstPaymentId, langOf(c)), 201);
    } catch (error) {
      billing.discardPayment(deps.db, firstPaymentId);
      throw error;
    }
  });

  /** Paga uma cobrança que já existe (o restante de uma compra em partes, ou uma tentativa abandonada). */
  app.post('/payments/:id/charge', requireCan('billing'), async (c) =>
    c.json(await openCheckout(c.get('principal'), c.req.param('id'), langOf(c))),
  );

  /** Desiste de um pedido aberto antes de qualquer minuto ser creditado. */
  app.post('/payments/:id/cancel', requireCan('billing'), (c) => {
    const p = c.get('principal');
    const payment = billing.getPayment(deps.db, c.req.param('id'));
    if (!payment || payment.workspace_id !== p.workspaceId) throw notFound('Cobrança');
    if (!billing.cancelOrderOf(deps.db, payment.id, p.workspaceId))
      throw new HttpError(
        409,
        'DEC-409',
        'Só dá para cancelar uma cobrança aberta que ainda não creditou minutos.',
      );
    return c.json({ ok: true });
  });

  app.get('/payments/:id', (c) => {
    const payment = billing.getPayment(deps.db, c.req.param('id'));
    if (!payment || payment.workspace_id !== c.get('principal').workspaceId) throw notFound('Cobrança');
    return c.json({ status: payment.status, receipt: billing.toReceipt(payment) });
  });

  return app;
}

export function webhookRoutes(deps: Deps): Hono<Env> {
  const app = new Hono<Env>();
  app.post('/:provider', async (c) => {
    const provider = deps.payments.get(c.req.param('provider'));
    if (!provider) throw notFound('Provedor');
    const raw = await c.req.text();
    let event;
    try {
      event = await provider.parseWebhook(c.req.raw.headers, raw, new URL(c.req.url));
    } catch {
      throw new HttpError(401, 'DEC-401', 'Assinatura do webhook inválida.');
    }
    if (event?.status === 'refunded') billing.refundPayment(deps.db, event.paymentId, deps.now());
    else if (event)
      billing.settlePayment(deps.db, event.paymentId, event.status, event.providerRef, deps.now());
    return c.json({ ok: true });
  });
  return app;
}
