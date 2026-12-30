<template>
  <section class="app-view is-active" aria-labelledby="account-heading">
    <div class="view-header">
      <div>
        <h1 id="account-heading">{{ t('nav.minutes') }}</h1>
        <p class="view-sub">
          {{ session.me?.workspace }} · <strong class="tabular">{{ state?.balance.free ?? 0 }} min</strong>
          {{ t('account.sub') }}
        </p>
      </div>
      <nav class="subnav" :aria-label="t('account.sections')">
        <a href="#conta-minutos" @click.prevent="goto('conta-minutos')">{{ t('account.minutes') }}</a>
        <a href="#conta-equipe" @click.prevent="goto('conta-equipe')">{{ t('account.team') }}</a>
        <a href="#conta-recibos" @click.prevent="goto('conta-recibos')">{{ t('account.receipts') }}</a>
        <MenuButton v-if="isOwner" :label="t('account.options')" trigger-class="btn btn-secondary btn-sm">
          <template #trigger>{{ t('account.options') }} <Icon name="chevron-down" /></template>
          <button type="button" class="menu-item menu-item--danger" role="menuitem" @click="deleteAccount">
            {{ t('account.delete') }}
          </button>
        </MenuButton>
      </nav>
    </div>

    <StateCard
      v-if="error"
      tone="err"
      :title="t('account.loadFailed')"
      :text="errorText(error, 'account.loadHint')"
    >
      <button type="button" class="btn btn-primary" @click="load">{{ t('common.retry') }}</button>
    </StateCard>
    <StateCard v-if="waiting" class="pay-wait" :title="t(waiting)" :text="t('account.waitText')" />

    <section v-if="state" id="conta-minutos" class="panel minutos" aria-labelledby="ruler-title">
      <div class="ruler-head">
        <h2 id="ruler-title">{{ t('account.ruler') }}</h2>
        <InfoPopover :label="t('account.rulerHelpLabel')" left>
          {{ t('account.rulerHelp') }}
        </InfoPopover>
        <strong class="tabular">{{
          t('account.sum', { free: state.balance.free, add, total: state.balance.free + add })
        }}</strong>
      </div>
      <Ruler :used="state.balance.usedByProject" :free="state.balance.free" :add="add" />
      <Checkout
        v-if="isOwner"
        :enabled="state.paymentsEnabled"
        :test-mode="state.pagamentoTeste"
        :provider="state.provedorPagamento"
        :open-balance="openBalance"
        @goto="goto"
        @minutes="add = $event"
      />
      <p v-else class="view-sub">{{ t('account.ownerOnly') }}</p>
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
      :pix="testCharge?.method === 'pix'"
      :provider="state?.provedorPagamento ?? null"
      @close="testCharge = null"
      @proceed="proceedCharge"
    />

    <ModalDialog
      :open="Boolean(showReceipt)"
      :title="t('receipt.title')"
      title-id="receipt-modal-title"
      @close="showReceipt = null"
    >
      <div v-if="showReceipt" class="receipt-box tabular">
        <div class="receipt-line">
          <span>{{ t('receipt.proof') }}</span><strong>{{ showReceipt.code }}</strong>
        </div>
        <div class="receipt-line">
          <span>{{ t('receipt.date') }}</span><span>{{ date(showReceipt.at) }}</span>
        </div>
        <div class="receipt-line">
          <span>{{ t('receipt.item') }}</span><span>{{ receiptWhat(showReceipt) }}</span>
        </div>
        <div class="receipt-line">
          <span>{{ t('receipt.method') }}</span><span>{{ receiptHow(showReceipt) }}</span>
        </div>
        <div class="receipt-line">
          <span>{{ t('receipt.paidValue') }}</span><strong>{{ brl(showReceipt.cents) }}</strong>
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" @click="print">{{ t('receipt.print') }}</button>
        <button type="button" class="btn btn-primary" @click="showReceipt = null">
          {{ t('common.close') }}
        </button>
      </div>
    </ModalDialog>
  </section>
</template>

<script setup lang="ts">
import Icon from '../components/ui/Icon.vue';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { MinutesBalance, Receipt } from '@shared/types.ts';
import { api, errorText } from '../api/http.ts';
import { t, type Key } from '../lib/i18n/index.ts';
import { receiptHow, receiptWhat } from '../lib/receipt.ts';
import Checkout from '../components/conta/Checkout.vue';
import Receipts from '../components/conta/Receipts.vue';
import Ruler from '../components/conta/Ruler.vue';
import Team from '../components/conta/Team.vue';
import TestPaymentDialog from '../components/conta/TestPaymentDialog.vue';
import InfoPopover from '../components/ui/InfoPopover.vue';
import MenuButton from '../components/ui/MenuButton.vue';
import ModalDialog from '../components/ui/ModalDialog.vue';
import StateCard from '../components/ui/StateCard.vue';
import { brl, date } from '../lib/format.ts';
import { confirmDialog } from '../state/confirm.ts';
import { logout, session } from '../state/session.ts';
import { showToast } from '../state/toast.ts';

interface BillingState {
  balance: MinutesBalance;
  receipts: Receipt[];
  paymentsEnabled: boolean;
  pagamentoTeste: boolean;
  provedorPagamento: string | null;
}

const route = useRoute();
const router = useRouter();
const state = ref<BillingState | null>(null);
const error = shallowRef<unknown>(null);
const add = ref(0);
const waiting = ref<Key | ''>('');
const showReceipt = ref<Receipt | null>(null);
const testCharge = ref<Receipt | null>(null);
let poll: ReturnType<typeof setTimeout> | null = null;

const isOwner = computed(() => session.me?.role === 'Dona');
const openBalance = computed(() =>
  (state.value?.receipts ?? [])
    .filter((r) => r.pending && r.kind === 'restante')
    .map((r) => t('account.openBalance', { value: brl(r.cents), code: r.code, how: receiptHow(r) }))
    .join(' '),
);

async function load(): Promise<void> {
  try {
    state.value = await api<BillingState>('GET', '/billing');
    error.value = null;
  } catch (e) {
    error.value = e;
  }
}

const goto = (id: string): void => document.getElementById(id)?.scrollIntoView({ block: 'start' });
const print = (): void => window.print();

/** Quando a pessoa volta do provedor, a confirmação chega por webhook: consulta até aparecer (ou desiste com aviso). */
async function watchPayment(id: string, tries = 0): Promise<void> {
  waiting.value = 'account.confirming';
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
      return showToast(t('account.rejected'), 'err');
    }
  } catch {
    waiting.value = '';
    return;
  }
  if (tries < 30) poll = setTimeout(() => void watchPayment(id, tries + 1), 2000);
  else waiting.value = 'account.unconfirmed';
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
    showToast(errorText(e, 'account.chargeFailed'), 'err');
  }
}

function payRest(r: Receipt): void {
  // na demonstração, o aviso com os cartões de teste já é a confirmação
  if (state.value?.pagamentoTeste) return void (testCharge.value = r);
  confirmDialog({
    title: t('account.payRestTitle'),
    message: t('account.payRestText', { what: receiptWhat(r), value: brl(r.cents) }),
    confirmLabel: t('account.pay', { value: brl(r.cents) }),
    danger: false,
    onConfirm: () => openCharge(r),
  });
}

function cancelOrder(r: Receipt): void {
  confirmDialog({
    title: t('account.cancelTitle'),
    message: t('account.cancelText', { what: receiptWhat(r), value: brl(r.cents) }),
    confirmLabel: t('account.cancelOrder'),
    danger: true,
    onConfirm: async () => {
      try {
        await api('POST', `/billing/payments/${r.id}/cancel`);
        waiting.value = '';
        showToast(t('account.cancelled'), 'warn');
      } catch (e) {
        showToast(errorText(e, 'account.cancelFailed'), 'err');
      }
      await load();
    },
  });
}

function deleteAccount(): void {
  confirmDialog({
    title: t('account.deleteTitle'),
    message: t('account.deleteText'),
    confirmLabel: t('account.delete'),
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
