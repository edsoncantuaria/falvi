import { ref } from 'vue';
import { LANG_COOKIE, fill, toLang, type Lang, type Params } from '@shared/i18n.ts';
import { MESSAGES, type MessageKey } from '@shared/messages.ts';
import { en } from './en.ts';
import { enLanding } from './en.landing.ts';
import { es } from './es.ts';
import { esLanding } from './es.landing.ts';
import { ptBR } from './pt-BR.ts';
import { ptBRLanding } from './pt-BR.landing.ts';

export { LANGS, type Lang } from '@shared/i18n.ts';

type ClientKey = keyof typeof en | keyof typeof enLanding;
export type Key = ClientKey | `api.${MessageKey}`;

export const DICTIONARIES: Record<Lang, Record<ClientKey, string>> = {
  en: { ...en, ...enLanding },
  'pt-BR': { ...ptBR, ...ptBRLanding },
  es: { ...es, ...esLanding },
};

const saved = (): Lang => {
  if (typeof document === 'undefined') return toLang(null);
  const match = new RegExp(`(?:^|; )${LANG_COOKIE}=([^;]*)`).exec(document.cookie);
  return toLang(match?.[1]);
};

export const lang = ref<Lang>(saved());

/** `<html lang>`, título e descrição acompanham o idioma ativo. */
export function applyDocument(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang.value;
  document.title = t('doc.title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('doc.description'));
}

export function setLang(next: Lang): void {
  lang.value = next;
  if (typeof document !== 'undefined')
    document.cookie = `${LANG_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
  applyDocument();
}

/** Texto no idioma ativo. Lê `lang`, então telas e `computed` se atualizam sozinhos na troca. */
export function t(key: Key, params?: Params): string {
  const template = key.startsWith('api.')
    ? MESSAGES[lang.value][key.slice(4) as MessageKey]
    : DICTIONARIES[lang.value][key as ClientKey];
  return fill(template, params);
}

type Plural = ClientKey extends infer K ? (K extends `${infer Base}_other` ? Base : never) : never;

/** Singular ou plural (`chave_one` / `chave_other`). */
export function tn(base: Plural, n: number, params: Params = {}): string {
  const form = new Intl.PluralRules(lang.value).select(n) === 'one' ? 'one' : 'other';
  return t(`${base}_${form}` as Key, { n, ...params });
}
