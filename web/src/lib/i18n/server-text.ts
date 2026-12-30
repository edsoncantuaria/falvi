import { identify } from '@shared/messages.ts';
import { t } from './index.ts';

/**
 * Traduz uma mensagem que o servidor grava ou devolve em pt-BR (erro de projeto, de clipe, limite de
 * corte). Texto desconhecido aparece como veio.
 */
export function serverMessage(text: string): string {
  const known = identify(text);
  return known ? t(`api.${known.key}`, known.params) : text;
}
