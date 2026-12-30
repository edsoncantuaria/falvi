<template>
  <div id="conta-equipe" class="team acc-lane">
    <div class="lane-head">
      <h2>{{ t('team.title') }}</h2>
      <p>{{ t('team.sub') }}</p>
      <button type="button" class="btn btn-secondary btn-sm lane-action" @click="inviteOpen = true">
        {{ t('team.invite') }}
      </button>
    </div>
    <div class="lane-body">
      <ul class="members">
        <li v-for="m in members" :key="m.id" class="member">
          <div>
            <strong>{{ m.name }}</strong>
            <span>{{ m.email }} · {{ spaceName(m.space) }}{{ m.pending ? t('team.pending') : '' }}</span>
          </div>
          <span class="member-role">{{ t(`role.${m.role}`) }}</span>
          <span v-if="m.role === 'Dona'"></span>
          <MenuButton
            v-else
            :label="t('team.actions', { name: m.name })"
            trigger-class="btn btn-ghost btn-icon"
          >
            <button type="button" class="menu-item" role="menuitem" @click="toggleRole(m)">
              {{ t(m.role === 'Editor' ? 'team.toReviewer' : 'team.toEditor') }}
            </button>
            <div class="menu-sep"></div>
            <button type="button" class="menu-item menu-item--danger" role="menuitem" @click="remove(m)">
              {{ t('team.remove') }}
            </button>
          </MenuButton>
        </li>
      </ul>
    </div>

    <ModalDialog
      :open="inviteOpen"
      :title="t('team.modal')"
      title-id="invite-modal-title"
      @close="closeInvite"
    >
      <form class="form-stack" novalidate @submit.prevent="invite">
        <TextField
          id="invite-email"
          v-model="email"
          :label="t('common.email')"
          type="email"
          :error="error ? t(error) : failure ? errorText(failure, 'team.inviteFailed') : ''"
        />
        <div class="aj-group">
          <span id="lbl-space" class="aj-label">{{ t('team.space') }}</span>
          <SelectBox v-model="space" :options="spaceOptions" labelledby="lbl-space" />
        </div>
        <div class="aj-group">
          <span id="lbl-role" class="aj-label">{{ t('team.role') }}</span>
          <ChoiceGroup v-model="role" :options="ROLES" labelledby="lbl-role" />
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" @click="closeInvite">
            {{ t('common.cancel') }}
          </button>
          <button type="submit" class="btn btn-primary" :disabled="busy">{{ t('team.send') }}</button>
        </div>
      </form>
    </ModalDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue';
import type { Member } from '@shared/types.ts';
import { api, ApiError, errorText } from '../../api/http.ts';
import { t } from '../../lib/i18n/index.ts';
import { checkEmail, type FieldError } from '../../lib/validate.ts';
import { confirmDialog } from '../../state/confirm.ts';
import { showToast } from '../../state/toast.ts';
import ChoiceGroup, { type ChoiceOption } from '../ui/ChoiceGroup.vue';
import MenuButton from '../ui/MenuButton.vue';
import ModalDialog from '../ui/ModalDialog.vue';
import SelectBox from '../ui/SelectBox.vue';
import TextField from '../ui/TextField.vue';

const ROLES = computed<ChoiceOption[]>(() => [
  { value: 'Editor', label: t('role.Editor') },
  { value: 'Revisor', label: t('role.Revisor') },
]);
const members = ref<Member[]>([]);
const spaces = ref<string[]>(['Todos os clientes']);
const inviteOpen = ref(false);
const email = ref('');
const space = ref('Todos os clientes');
const role = ref('Editor');
const error = ref<FieldError>('');
const failure = shallowRef<unknown>(null);
const busy = ref(false);
/** "Todos os clientes" é o valor gravado; os outros são nomes dados pelo usuário. */
const spaceName = (s: string): string => (s === 'Todos os clientes' ? t('space.all') : s);
const spaceOptions = computed<ChoiceOption[]>(() =>
  spaces.value.map((s) => ({ value: s, label: spaceName(s) })),
);

function closeInvite(): void {
  inviteOpen.value = false;
  error.value = '';
  failure.value = null;
}

async function load(): Promise<void> {
  [members.value, spaces.value] = await Promise.all([
    api<Member[]>('GET', '/team'),
    api<string[]>('GET', '/team/spaces'),
  ]);
}
onMounted(load);

async function invite(): Promise<void> {
  error.value = checkEmail(email.value);
  failure.value = null;
  if (error.value) return;
  busy.value = true;
  try {
    await api('POST', '/team', { email: email.value, role: role.value, space: space.value });
    email.value = '';
    inviteOpen.value = false;
    showToast(t('team.sent'));
    await load();
  } catch (e) {
    if (e instanceof ApiError && e.fields.email) error.value = e.fields.email;
    else failure.value = e;
  } finally {
    busy.value = false;
  }
}

async function toggleRole(m: Member): Promise<void> {
  await api('PATCH', `/team/${m.id}`, { role: m.role === 'Editor' ? 'Revisor' : 'Editor' });
  await load();
}

function remove(m: Member): void {
  confirmDialog({
    title: t('team.removeTitle', { name: m.name }),
    message: t('team.removeText'),
    confirmLabel: t('team.remove'),
    onConfirm: async () => {
      await api('DELETE', `/team/${m.id}`);
      showToast(t('team.removed'), 'warn');
      await load();
    },
  });
}
</script>
