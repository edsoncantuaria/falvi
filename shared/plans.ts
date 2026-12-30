import type { Lang } from './i18n.ts';
import type { PlanId } from './types.ts';

/** Nome do pacote em cada idioma; o preço e os minutos ficam em `limits.ts`. */
export const PLAN_NAMES: Record<Lang, Record<PlanId, string>> = {
  'pt-BR': { criador: 'Criador', estudio: 'Estúdio', agencia: 'Agência' },
  en: { criador: 'Creator', estudio: 'Studio', agencia: 'Agency' },
  es: { criador: 'Creador', estudio: 'Estudio', agencia: 'Agencia' },
};

export const planName = (lang: Lang, id: PlanId): string => PLAN_NAMES[lang][id];
