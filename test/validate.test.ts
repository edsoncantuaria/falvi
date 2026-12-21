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

describe('configuração de produção', () => {
  it('provedor de pagamento sem chaves falha alto na partida', async () => {
    const { loadConfig } = await import('../server/config.ts');
    expect(() => loadConfig({ PAYMENT_PROVIDER: 'stripe' })).toThrow(/STRIPE_SECRET_KEY/);
    expect(() => loadConfig({ PAYMENT_PROVIDER: 'mercadopago', MERCADOPAGO_ACCESS_TOKEN: 'x' })).toThrow(
      /MERCADOPAGO_WEBHOOK_SECRET/,
    );
    expect(loadConfig({ PAYMENT_PROVIDER: 'none' }).PAYMENT_PROVIDER).toBe('none');
  });

  it('APP_URL https liga o cookie Secure por padrão; http local não', async () => {
    const { loadConfig } = await import('../server/config.ts');
    expect(loadConfig({ APP_URL: 'https://falvi.exemplo' }).COOKIE_SECURE).toBe(true);
    expect(loadConfig({ APP_URL: 'http://localhost:8787' }).COOKIE_SECURE).toBe(false);
    expect(loadConfig({ APP_URL: 'https://falvi.exemplo', COOKIE_SECURE: '0' }).COOKIE_SECURE).toBe(false);
  });
});
