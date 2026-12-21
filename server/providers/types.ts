import type { Word } from '../../shared/types.ts';

export interface Transcriber {
  /** Palavras com tempo, em segundos desde o começo do arquivo de áudio. */
  transcribe(audioPath: string, signal?: AbortSignal): Promise<Word[]>;
}

export interface CurationInput {
  index: number;
  text: string;
  start: number;
  end: number;
}

export interface CurationResult {
  picks: { index: number; title: string }[];
  tokens: number;
}

export interface Curator {
  /** Escolhe até `count` trechos e dá um título a cada um; falha se nenhum modelo responder. */
  curate(candidates: CurationInput[], count: number): Promise<CurationResult>;
}

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  send(mail: Mail): Promise<void>;
}

export type PaymentMethodKind = 'pix' | 'card';

export interface CheckoutInput {
  paymentId: string;
  title: string;
  amountCents: number;
  method: PaymentMethodKind;
  installments: number;
  payer: { email: string; name: string };
  returnUrl: string;
  notifyUrl: string;
}

export interface WebhookEvent {
  paymentId: string;
  providerRef: string;
  status: 'paid' | 'failed' | 'refunded';
}

export interface PaymentProvider {
  readonly name: string;
  createCheckout(input: CheckoutInput): Promise<{ ref: string; url: string }>;
  /** Valida a assinatura do aviso e devolve o que ele diz; null quando o aviso não interessa. */
  parseWebhook(headers: Headers, rawBody: string, url: URL): Promise<WebhookEvent | null>;
}
