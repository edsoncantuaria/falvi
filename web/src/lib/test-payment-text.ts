/** Textos do aviso de pagamento de demonstração, no idioma do navegador (padrão pt-BR). */
const TEXTS = {
  'pt-BR': {
    title: 'Pagamento de demonstração',
    intro: 'Nenhum valor é cobrado. Para simular o pagamento, use um cartão de teste:',
    approve: 'Cartão aprovado',
    decline: 'Cartão recusado',
    any: 'Qualquer validade futura e qualquer CVC.',
    pix: 'No Pix de teste, o Stripe mostra botões para simular a aprovação ou a falha.',
    proceed: 'Continuar para o pagamento',
    cancel: 'Cancelar',
  },
  en: {
    title: 'Demo payment',
    intro: 'No money is charged. To simulate the payment, use a test card:',
    approve: 'Approved card',
    decline: 'Declined card',
    any: 'Any future expiry date and any CVC.',
    pix: 'For test Pix, Stripe shows buttons to simulate approval or failure.',
    proceed: 'Continue to payment',
    cancel: 'Cancel',
  },
  es: {
    title: 'Pago de demostración',
    intro: 'No se cobra ningún valor. Para simular el pago, use una tarjeta de prueba:',
    approve: 'Tarjeta aprobada',
    decline: 'Tarjeta rechazada',
    any: 'Cualquier fecha de vencimiento futura y cualquier CVC.',
    pix: 'En el Pix de prueba, Stripe muestra botones para simular la aprobación o el fallo.',
    proceed: 'Continuar al pago',
    cancel: 'Cancelar',
  },
} as const;

export const TEST_CARDS = { approve: '4242 4242 4242 4242', decline: '4000 0000 0000 0002' } as const;

export function testPaymentText(language: string): (typeof TEXTS)[keyof typeof TEXTS] {
  const prefix = language.slice(0, 2).toLowerCase();
  if (prefix === 'en') return TEXTS.en;
  if (prefix === 'es') return TEXTS.es;
  return TEXTS['pt-BR'];
}
