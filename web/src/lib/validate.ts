import type { Key } from './i18n/index.ts';

/** Validação do cliente: espelha o servidor (que é quem decide) para o erro aparecer ao lado do campo, sem ida à rede. */
const EMAIL = /^\S+@\S+\.\S+$/;

/** Chave do texto a mostrar; vazio quando o campo está certo. */
export type FieldError = Key | '';

export const checkEmail = (value: string): FieldError => (EMAIL.test(value.trim()) ? '' : 'valid.email');

export const checkName = (value: string): FieldError => (value.trim().length >= 2 ? '' : 'valid.name');

export function checkNewPassword(value: string): FieldError {
  if (value.length < 8) return 'valid.passwordShort';
  return /\d/.test(value) ? '' : 'valid.passwordDigit';
}

export const checkTitle = (value: string): FieldError => (value.trim().length >= 4 ? '' : 'valid.title');

export type Errors<T extends string> = Partial<Record<T, string>>;

export const hasErrors = (errors: Record<string, string | undefined>): boolean =>
  Object.values(errors).some(Boolean);
