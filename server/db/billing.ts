import { randomUUID } from 'node:crypto';
import type { Db } from './client.ts';
import { BALANCE_DUE_DAYS, PLANS, quoteOrder } from '../../shared/limits.ts';
import type { PayMethod, PlanId, Receipt } from '../../shared/types.ts';

const DAY = 86_400_000;

export interface PaymentRow extends Record<string, unknown> {
  seq: number;
  id: string;
  order_id: string;
  workspace_id: string;
  kind: 'total' | 'entrada' | 'restante';
  amount_cents: number;
  due_at: number;
  status: 'pending' | 'paid' | 'failed';
  provider: string | null;
  provider_ref: string | null;
  paid_at: number | null;
  refunded_at: number | null;
  credited: number;
  plan_id: string;
  minutes: number;
  method: PayMethod;
  installments: number;
}

const SELECT = `SELECT p.*, o.plan_id, o.minutes, o.method, o.installments, o.credited
  FROM payments p JOIN orders o ON o.id = p.order_id`;

export interface OrderInput {
  workspaceId: string;
  plan: PlanId;
  method: PayMethod;
  installments: number;
  splitPart: number | null;
  now: number;
}

/** Cria o pedido e as cobranças: uma só, ou entrada agora + restante em 30 dias. */
export function createOrder(db: Db, input: OrderInput): { firstPaymentId: string } {
  const plan = PLANS[input.plan];
  const quote = quoteOrder(plan.priceCents, input.method, input.installments, input.splitPart);
  return db.transaction(() => {
    const orderId = randomUUID();
    db.run(
      'INSERT INTO orders (id, workspace_id, plan_id, minutes, total_cents, method, installments, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      orderId,
      input.workspaceId,
      plan.id,
      plan.minutes,
      plan.priceCents,
      input.method,
      quote.installments,
      input.now,
    );
    const insert = (kind: string, cents: number, dueAt: number): string => {
      const id = randomUUID();
      db.run(
        "INSERT INTO payments (id, order_id, workspace_id, kind, amount_cents, due_at, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)",
        id,
        orderId,
        input.workspaceId,
        kind,
        cents,
        dueAt,
        input.now,
      );
      return id;
    };
    if (!input.splitPart) return { firstPaymentId: insert('total', quote.totalCents, input.now) };
    const first = insert('entrada', quote.nowCents, input.now);
    insert('restante', quote.laterCents, input.now + BALANCE_DUE_DAYS * DAY);
    return { firstPaymentId: first };
  });
}

export function getPayment(db: Db, paymentId: string): PaymentRow | undefined {
  return db.get<PaymentRow>(`${SELECT} WHERE p.id = ?`, paymentId);
}

export function attachCharge(db: Db, paymentId: string, provider: string, ref: string): void {
  db.run('UPDATE payments SET provider = ?, provider_ref = ? WHERE id = ?', provider, ref, paymentId);
}

export function discardPayment(db: Db, paymentId: string): void {
  db.run("UPDATE payments SET status = 'failed' WHERE id = ? AND status = 'pending'", paymentId);
}

/** Confirma ou recusa uma cobrança. Idempotente: o provedor reenvia avisos e o saldo só entra uma vez. */
export function settlePayment(
  db: Db,
  paymentId: string,
  status: 'paid' | 'failed',
  ref: string,
  now: number,
): boolean {
  return db.transaction(() => {
    const payment = getPayment(db, paymentId);
    if (!payment || payment.status !== 'pending') return false;
    db.run(
      'UPDATE payments SET status = ?, provider_ref = ?, paid_at = ? WHERE id = ?',
      status,
      ref,
      status === 'paid' ? now : null,
      paymentId,
    );
    if (status === 'paid') {
      const credited = db.run(
        'UPDATE orders SET credited = 1 WHERE id = ? AND credited = 0',
        payment.order_id,
      ).changes;
      if (credited)
        db.run(
          'UPDATE workspaces SET minutes_credited = minutes_credited + ? WHERE id = ?',
          payment.minutes,
          payment.workspace_id,
        );
    }
    return true;
  });
}

/** Estorno confirmado pelo provedor: o saldo perde os minutos do pedido, uma única vez. */
export function refundPayment(db: Db, paymentId: string, now: number): boolean {
  return db.transaction(() => {
    const payment = getPayment(db, paymentId);
    if (!payment || payment.status !== 'paid' || payment.refunded_at) return false;
    db.run('UPDATE payments SET refunded_at = ? WHERE id = ?', now, paymentId);
    const reverted = db.run(
      'UPDATE orders SET credited = 2 WHERE id = ? AND credited = 1',
      payment.order_id,
    ).changes;
    if (reverted)
      db.run(
        'UPDATE workspaces SET minutes_credited = minutes_credited - ? WHERE id = ?',
        payment.minutes,
        payment.workspace_id,
      );
    return true;
  });
}

/** Cancela um pedido que ainda não creditou minutos: a cobrança aberta e as demais partes dele. */
export function cancelOrderOf(db: Db, paymentId: string, workspaceId: string): boolean {
  return db.transaction(() => {
    const payment = getPayment(db, paymentId);
    if (!payment || payment.workspace_id !== workspaceId) return false;
    if (payment.status !== 'pending' || payment.credited !== 0) return false;
    db.run(
      "UPDATE payments SET status = 'failed' WHERE order_id = ? AND status = 'pending'",
      payment.order_id,
    );
    return true;
  });
}

export function minutesCredited(db: Db, workspaceId: string): number {
  return (
    db.get<{ n: number }>('SELECT minutes_credited AS n FROM workspaces WHERE id = ?', workspaceId)?.n ?? 0
  );
}

export function minutesSpent(db: Db, workspaceId: string): number {
  return (
    db.get<{ n: number }>(
      'SELECT COALESCE(SUM(minutes_charged), 0) AS n FROM projects WHERE workspace_id = ?',
      workspaceId,
    )?.n ?? 0
  );
}

const formatDate = (ms: number): string =>
  new Date(ms).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const pad = (n: number): string => String(n).padStart(4, '0');

export function toReceipt(p: PaymentRow): Receipt {
  const plan = PLANS[p.plan_id as PlanId]?.name ?? p.plan_id;
  const part = p.kind === 'entrada' ? ' · primeira parte' : p.kind === 'restante' ? ' · restante' : '';
  const paid = p.status === 'paid';
  const refunded = paid && p.refunded_at !== null;
  const how =
    paid || p.kind !== 'restante'
      ? p.method === 'pix'
        ? 'Pix'
        : `Cartão ${p.installments}×`
      : `vence em ${formatDate(p.due_at).slice(0, 5)}`;
  return {
    id: p.id,
    code: `${paid ? 'REC' : 'COB'}-${pad(p.seq)}`,
    date: formatDate(paid && p.paid_at ? p.paid_at : p.due_at),
    planId: p.plan_id as PlanId,
    minutes: p.minutes,
    kind: p.kind,
    method: p.method,
    installments: p.installments,
    at: paid && p.paid_at ? p.paid_at : p.due_at,
    dueAt: p.due_at,
    what: `${plan} · ${p.minutes} min${part}`,
    how: refunded
      ? `${how} · estornado`
      : paid || p.kind === 'restante'
        ? how
        : `${how} · aguardando pagamento`,
    cents: p.amount_cents,
    pending: !paid,
    refunded,
    cancellable: !paid && p.status === 'pending' && p.credited === 0,
    dueDate: paid ? null : formatDate(p.due_at),
  };
}

export function listReceipts(db: Db, workspaceId: string): Receipt[] {
  return db
    .all<PaymentRow>(
      `${SELECT} WHERE p.workspace_id = ? AND p.status != 'failed' ORDER BY p.seq DESC`,
      workspaceId,
    )
    .map(toReceipt);
}
