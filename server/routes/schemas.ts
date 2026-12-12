import { z } from 'zod';

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Informe o e-mail.')
  .email('Informe um e-mail válido.')
  .max(200);

export const newPassword = z
  .string()
  .min(8, 'A senha precisa ter pelo menos 8 caracteres.')
  .max(200, 'A senha é longa demais.')
  .refine((v) => /\d/.test(v), 'A senha precisa ter pelo menos 1 número.');

export const personName = z
  .string()
  .trim()
  .min(2, 'Informe pelo menos 2 caracteres.')
  .max(80, 'Use até 80 caracteres.');
