import { fill, type Lang, type Params } from '../../shared/i18n.ts';
import type { MemberRole } from '../../shared/types.ts';

const PT = {
  resetSubject: 'Redefinir sua senha do Falvi',
  resetBody:
    'Use o link abaixo para criar uma nova senha. Ele vale uma vez e expira em 30 minutos.\n\n{link}\n\nSe não foi você, ignore esta mensagem.',
  inviteSubject: '{inviter} convidou você para o Falvi',
  inviteBody: 'Você foi convidado(a) para {workspace} como {role}. Crie sua senha em até 7 dias:\n\n{link}',
  roleDona: 'Dona',
  roleEditor: 'Editor',
  roleRevisor: 'Revisor',
};

type MailKey = keyof typeof PT;

export const MAIL_TEXTS: Record<Lang, Record<MailKey, string>> = {
  'pt-BR': PT,
  en: {
    resetSubject: 'Reset your Falvi password',
    resetBody:
      'Use the link below to create a new password. It works once and expires in 30 minutes.\n\n{link}\n\nIf this was not you, ignore this message.',
    inviteSubject: '{inviter} invited you to Falvi',
    inviteBody: 'You were invited to {workspace} as {role}. Create your password within 7 days:\n\n{link}',
    roleDona: 'Owner',
    roleEditor: 'Editor',
    roleRevisor: 'Reviewer',
  },
  es: {
    resetSubject: 'Restablezca su contraseña de Falvi',
    resetBody:
      'Use el enlace de abajo para crear una contraseña nueva. Sirve una sola vez y vence en 30 minutos.\n\n{link}\n\nSi no fue usted, ignore este mensaje.',
    inviteSubject: '{inviter} le invitó a Falvi',
    inviteBody:
      'Recibió una invitación a {workspace} como {role}. Cree su contraseña en un plazo de 7 días:\n\n{link}',
    roleDona: 'Dueña',
    roleEditor: 'Editor',
    roleRevisor: 'Revisor',
  },
};

export interface MailContent {
  subject: string;
  text: string;
}

const write = (lang: Lang, key: MailKey, params: Params): string => fill(MAIL_TEXTS[lang][key], params);

export function resetMail(lang: Lang, link: string): MailContent {
  return { subject: write(lang, 'resetSubject', {}), text: write(lang, 'resetBody', { link }) };
}

export function inviteMail(
  lang: Lang,
  data: { inviter: string; workspace: string; role: MemberRole; link: string },
): MailContent {
  const role = MAIL_TEXTS[lang][`role${data.role}`];
  return {
    subject: write(lang, 'inviteSubject', data),
    text: write(lang, 'inviteBody', { ...data, role }),
  };
}
