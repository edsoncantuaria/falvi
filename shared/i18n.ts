export const LANGS = ['en', 'pt-BR', 'es'] as const;
export type Lang = (typeof LANGS)[number];

export const DEFAULT_LANG: Lang = 'en';
export const LANG_COOKIE = 'falvi_lang';

/** Só a preferência salva muda o idioma; o idioma do navegador não conta. */
export function toLang(value: string | null | undefined): Lang {
  return LANGS.find((l) => l === value) ?? DEFAULT_LANG;
}

export type Params = Record<string, string | number>;

/** Troca `{nome}` pelo valor; o que não veio em `params` fica como está. */
export function fill(template: string, params: Params = {}): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => String(params[name] ?? whole));
}
