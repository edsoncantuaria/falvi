/** Textos do aviso de pagamento de demonstração, no idioma ativo do app (padrão inglês). */
const TEXTS = {
  'pt-BR': {
    title: 'Pagamento de demonstração',
    intro: 'Nenhum valor é cobrado. Para simular o pagamento, use um cartão de teste:',
    approve: 'Cartão aprovado',
    decline: 'Cartão recusado',
    any: 'Qualquer validade futura e qualquer CVC.',
    pix: 'No Pix de teste, o Stripe mostra botões para simular a aprovação ou a falha.',
    mpCard: 'Mastercard de teste',
    mpHolderApprove: 'Titular que aprova',
    mpHolderDecline: 'Titular que recusa',
    mpAny: 'Qualquer validade futura e CVV 123.',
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
    mpCard: 'Test Mastercard',
    mpHolderApprove: 'Cardholder that approves',
    mpHolderDecline: 'Cardholder that declines',
    mpAny: 'Any future expiry date and CVV 123.',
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
    mpCard: 'Mastercard de prueba',
    mpHolderApprove: 'Titular que aprueba',
    mpHolderDecline: 'Titular que rechaza',
    mpAny: 'Cualquier fecha de vencimiento futura y CVV 123.',
    proceed: 'Continuar al pago',
    cancel: 'Cancelar',
  },
} as const;

export const TEST_CARDS = { approve: '4242 4242 4242 4242', decline: '4000 0000 0000 0002' } as const;
export const MP_TEST_CARD = { number: '5031 4332 1540 6351', approve: 'APRO', decline: 'OTHE' } as const;

export function testPaymentText(language: string): (typeof TEXTS)[keyof typeof TEXTS] {
  const prefix = language.slice(0, 2).toLowerCase();
  if (prefix === 'pt') return TEXTS['pt-BR'];
  if (prefix === 'es') return TEXTS.es;
  return TEXTS.en;
}
