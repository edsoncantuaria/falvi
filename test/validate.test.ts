import { describe, expect, it } from 'vitest';
import { checkEmail, checkNewPassword } from '../web/src/lib/validate.ts';

describe('validação do cliente', () => {
  it('recusa e-mail vazio ou malformado e aceita um válido', () => {
    expect(checkEmail('')).not.toBe('');
    expect(checkEmail('sem-arroba')).not.toBe('');
    expect(checkEmail('ana@estudio.com.br')).toBe('');
  });

  it('exige 8 caracteres e ao menos um número na senha nova', () => {
    expect(checkNewPassword('curta1')).not.toBe('');
    expect(checkNewPassword('somente-letras')).not.toBe('');
    expect(checkNewPassword('senha-forte-1')).toBe('');
  });
});
