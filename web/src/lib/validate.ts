/** Validação do cliente: espelha o servidor (que é quem decide) para o erro aparecer ao lado do campo, sem ida à rede. */
const EMAIL = /^\S+@\S+\.\S+$/;

export const checkEmail = (value: string): string =>
  EMAIL.test(value.trim()) ? '' : 'Informe um e-mail válido.';

export const checkName = (value: string): string =>
  value.trim().length >= 2 ? '' : 'Informe pelo menos 2 caracteres.';

export function checkNewPassword(value: string): string {
  if (value.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
  return /\d/.test(value) ? '' : 'A senha precisa ter pelo menos 1 número.';
}

export const checkTitle = (value: string): string =>
  value.trim().length >= 4 ? '' : 'Informe um título com pelo menos 4 caracteres.';

export type Errors<T extends string> = Partial<Record<T, string>>;

export const hasErrors = (errors: Record<string, string | undefined>): boolean =>
  Object.values(errors).some(Boolean);
