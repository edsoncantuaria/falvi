import nodemailer from 'nodemailer';
import type { Config } from '../config.ts';
import type { Mailer } from './types.ts';

export class MailNotConfigured extends Error {
  constructor() {
    super('O envio de e-mail não está configurado neste servidor (SMTP_HOST, SMTP_FROM).');
  }
}

/** Sem SMTP configurado o envio falha de forma visível: nunca devolvemos o link na resposta. */
export function createMailer(config: Config): Mailer {
  const { SMTP_HOST, SMTP_FROM } = config;
  if (!SMTP_HOST || !SMTP_FROM) {
    return {
      send: () => Promise.reject(new MailNotConfigured()),
    };
  }
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_PORT === 465,
    auth: config.SMTP_USER ? { user: config.SMTP_USER, pass: config.SMTP_PASS ?? '' } : undefined,
  });
  return {
    async send(mail) {
      await transport.sendMail({ from: SMTP_FROM, to: mail.to, subject: mail.subject, text: mail.text });
    },
  };
}
