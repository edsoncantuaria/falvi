<template>
  <section class="app-view is-active" aria-labelledby="account-heading">
    <div class="view-header">
      <div>
        <h1 id="account-heading">Minutos e equipe</h1>
        <p class="view-sub">
          {{ session.me?.workspace }} ·
          <strong class="tabular">{{ state?.balance.free ?? 0 }} min</strong> livres neste ciclo.
        </p>
      </div>
      <nav class="subnav" aria-label="Seções da conta">
        <a href="#conta-minutos" @click.prevent="goto('conta-minutos')">Minutos</a>
        <a href="#conta-equipe" @click.prevent="goto('conta-equipe')">Equipe</a>
        <a href="#conta-recibos" @click.prevent="goto('conta-recibos')">Recibos</a>
        <MenuButton v-if="isOwner" label="Opções da conta" trigger-class="btn btn-secondary btn-sm">
          <template #trigger>Opções da conta <Icon name="chevron-down" /></template>
          <button type="button" class="menu-item menu-item--danger" role="menuitem" @click="deleteAccount">
            Apagar conta
          </button>
        </MenuButton>
      </nav>
    </div>

    <StateCard v-if="error" tone="err" title="Não foi possível carregar a conta" :text="error">
      <button type="button" class="btn btn-primary" @click="load">Tentar novamente</button>
    </StateCard>
    <StateCard
      v-if="waiting"
      class="pay-wait"
      :title="waiting"
      text="Assim que o provedor confirmar, os minutos entram sozinhos e o recibo aparece abaixo."
    />

    <section v-if="state" id="conta-minutos" class="panel minutos" aria-labelledby="ruler-title">
      <div class="ruler-head">
        <h2 id="ruler-title">Régua de minutos</h2>
        <InfoPopover label="Como ler a régua" left>
          A régua está em escala real. O bloco que você escolhe é anexado ao fim do saldo atual e o eixo se
          estende até o novo total. Os minutos só valem depois que o pagamento for confirmado pelo provedor.
        </InfoPopover>
        <strong class="tabular"
          >{{ state.balance.free }} + {{ add }} = {{ state.balance.free + add }} min livres depois do
          pagamento</strong
        >
      </div>
      <Ruler :used="state.balance.usedByProject" :free="state.balance.free" :add="add" />
      <Checkout
        v-if="isOwner"
        :enabled="state.paymentsEnabled"
        :test-mode="state.pagamentoTeste"
        :open-balance="openBalance"
        @goto="goto"
        @minutes="add = $event"
      />
      <p v-else class="view-sub">Só a dona da conta compra minutos.</p>
    </section>

    <Team v-if="isOwner" />
    <Receipts
      v-if="state"
      :receipts="state.receipts"
      @receipt="showReceipt = $event"
      @pay="payRest"
      @cancel="cancelOrder"
    />

    <TestPaymentDialog
      :open="Boolean(testCharge)"
      :pix="Boolean(testCharge?.how.includes('Pix'))"
      @close="testCharge = null"
      @proceed="proceedCharge"
    />

    <ModalDialog
      :open="Boolean(showReceipt)"
      title="Recibo de pagamento"
      title-id="receipt-modal-title"
      @close="showReceipt = null"
    >
      <div v-if="showReceipt" class="receipt-box tabular">
        <div class="receipt-line">
          <span>Comprovante</span><strong>{{ showReceipt.code }}</strong>
        </div>
        <div class="receipt-line">
          <span>Data</span><span>{{ showReceipt.date }}</span>
        </div>
        <div class="receipt-line">
          <span>Item</span><span>{{ showReceipt.what }}</span>
        </div>
        <div class="receipt-line">
          <span>Forma</span><span>{{ showReceipt.how }}</span>
        </div>
        <div class="receipt-line">
          <span>Valor pago</span><strong>{{ brl(showReceipt.cents) }}</strong>
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" @click="print">Imprimir</button>
        <button type="button" class="btn btn-primary" @click="showReceipt = null">Fechar</button>
      </div>
    </ModalDialog>
  </section>
</template>

<script setup lang="ts">
import Icon from '../components/ui/Icon.vue';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { MinutesBalance, Receipt } from '@shared/types.ts';
import { api, ApiError } from '../api/http.ts';
import Checkout from '../components/conta/Checkout.vue';
import Receipts from '../components/conta/Receipts.vue';
import Ruler from '../components/conta/Ruler.vue';
import Team from '../components/conta/Team.vue';
import TestPaymentDialog from '../components/conta/TestPaymentDialog.vue';
import InfoPopover from '../components/ui/InfoPopover.vue';
import MenuButton from '../components/ui/MenuButton.vue';
import ModalDialog from '../components/ui/ModalDialog.vue';
import StateCard from '../components/ui/StateCard.vue';
import { brl } from '../lib/format.ts';
import { confirmDialog } from '../state/confirm.ts';
import { logout, session } from '../state/session.ts';
import { showToast } from '../state/toast.ts';

interface BillingState {
  balance: MinutesBalance;
  receipts: Receipt[];
  paymentsEnabled: boolean;
  pagamentoTeste: boolean;
}

const route = useRoute();
const router = useRouter();
const state = ref<BillingState | null>(null);
const error = ref('');
const add = ref(0);
const waiting = ref('');
const showReceipt = ref<Receipt | null>(null);
const testCharge = ref<Receipt | null>(null);
let poll: ReturnType<typeof setTimeout> | null = null;

const isOwner = computed(() => session.me?.role === 'Dona');
const openBalance = computed(() =>
  (state.value?.receipts ?? [])
    .filter((r) => r.pending && r.what.endsWith('restante'))
    .map((r) => `Compra anterior em 2 partes: ${brl(r.cents)} em aberto (${r.code}, ${r.how}).`)
    .join(' '),
);

async function load(): Promise<void> {
  try {
    state.value = await api<BillingState>('GET', '/billing');
    error.value = '';
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'Tente de novo em instantes.';
  }
}

const goto = (id: string): void => document.getElementById(id)?.scrollIntoView({ block: 'start' });
const print = (): void => window.print();

/** Quando a pessoa volta do provedor, a confirmação chega por webhook: consulta até aparecer (ou desiste com aviso). */
async function watchPayment(id: string, tries = 0): Promise<void> {
  waiting.value = 'Confirmando o seu pagamento…';
  try {
    const result = await api<{ status: string; receipt: Receipt }>('GET', `/billing/payments/${id}`);
    if (result.status === 'paid') {
      waiting.value = '';
      await load();
      showReceipt.value = result.receipt;
      return void router.replace({ query: {} });
    }
    if (result.status === 'failed') {
      waiting.value = '';
      return showToast('O pagamento não foi aprovado. Tente de novo ou escolha outra forma.', 'err');
    }
  } catch {
    waiting.value = '';
    return;
  }
  if (tries < 30) poll = setTimeout(() => void watchPayment(id, tries + 1), 2000);
  else waiting.value = 'O provedor ainda não confirmou o pagamento';
}

function proceedCharge(): void {
  const r = testCharge.value;
  testCharge.value = null;
  if (r) void openCharge(r);
}

async function openCharge(r: Receipt): Promise<void> {
  try {
    const { url } = await api<{ url: string }>('POST', `/billing/payments/${r.id}/charge`);
    window.location.assign(url);
  } catch (e) {
    showToast(e instanceof ApiError ? e.message : 'Não foi possível abrir o pagamento.', 'err');
  }
}

function payRest(r: Receipt): void {
  // na demonstração, o aviso com os cartões de teste já é a confirmação
  if (state.value?.pagamentoTeste) return void (testCharge.value = r);
  confirmDialog({
    title: 'Pagar o restante agora?',
    message: `${r.what}: ${brl(r.cents)}. O recibo é emitido após a confirmação do provedor.`,
    confirmLabel: `Pagar ${brl(r.cents)}`,
    danger: false,
    onConfirm: () => openCharge(r),
  });
}

function cancelOrder(r: Receipt): void {
  confirmDialog({
    title: 'Cancelar este pedido?',
    message: `${r.what}: ${brl(r.cents)}. Nada foi cobrado e nenhum minuto será creditado. Dá para comprar de novo depois.`,
    confirmLabel: 'Cancelar pedido',
    danger: true,
    onConfirm: async () => {
      try {
        await api('POST', `/billing/payments/${r.id}/cancel`);
        waiting.value = '';
        showToast('Pedido cancelado.', 'warn');
      } catch (e) {
        showToast(e instanceof ApiError ? e.message : 'Não foi possível cancelar o pedido.', 'err');
      }
      await load();
    },
  });
}

function deleteAccount(): void {
  confirmDialog({
    title: 'Apagar conta e todos os projetos?',
    message: 'Vídeos, roteiros, cortes e acessos da equipe serão apagados. Não dá para desfazer.',
    confirmLabel: 'Apagar conta',
    onConfirm: async () => {
      await api('DELETE', '/auth/account');
      await logout().catch(() => undefined);
      await router.push('/');
    },
  });
}

onMounted(async () => {
  await load();
  if (typeof route.query.pagamento === 'string') void watchPayment(route.query.pagamento);
});
onBeforeUnmount(() => poll && clearTimeout(poll));
</script>
