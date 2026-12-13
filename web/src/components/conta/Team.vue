<template>
  <div id="conta-equipe" class="team acc-lane">
    <div class="lane-head">
      <h2>Equipe e clientes</h2>
      <p>Cada pessoa vê só o cliente e o projeto escolhidos.</p>
      <button type="button" class="btn btn-secondary btn-sm lane-action" @click="inviteOpen = true">
        Convidar pessoa
      </button>
    </div>
    <div class="lane-body">
      <ul class="members">
        <li v-for="m in members" :key="m.id" class="member">
          <div>
            <strong>{{ m.name }}</strong>
            <span>{{ m.email }} · {{ m.space }}{{ m.pending ? ' · convite enviado' : '' }}</span>
          </div>
          <span class="member-role">{{ m.role }}</span>
          <span v-if="m.role === 'Dona'"></span>
          <MenuButton v-else :label="`Ações de ${m.name}`" trigger-class="btn btn-ghost btn-icon">
            <button type="button" class="menu-item" role="menuitem" @click="toggleRole(m)">
              {{ m.role === 'Editor' ? 'Tornar revisor' : 'Tornar editor' }}
            </button>
            <div class="menu-sep"></div>
            <button type="button" class="menu-item menu-item--danger" role="menuitem" @click="remove(m)">
              Remover da equipe
            </button>
          </MenuButton>
        </li>
      </ul>
    </div>

    <ModalDialog
      :open="inviteOpen"
      title="Convidar pessoa para a equipe"
      title-id="invite-modal-title"
      @close="closeInvite"
    >
      <form class="form-stack" novalidate @submit.prevent="invite">
        <TextField id="invite-email" v-model="email" label="E-mail" type="email" :error="error" />
        <div class="aj-group">
          <span id="lbl-space" class="aj-label">Cliente / projeto</span>
          <SelectBox v-model="space" :options="spaceOptions" labelledby="lbl-space" />
        </div>
        <div class="aj-group">
          <span id="lbl-role" class="aj-label">Papel</span>
          <ChoiceGroup v-model="role" :options="ROLES" labelledby="lbl-role" />
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" @click="closeInvite">Cancelar</button>
          <button type="submit" class="btn btn-primary" :disabled="busy">Enviar convite</button>
        </div>
      </form>
    </ModalDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { Member } from '@shared/types.ts';
import { api, ApiError } from '../../api/http.ts';
import { checkEmail } from '../../lib/validate.ts';
import { confirmDialog } from '../../state/confirm.ts';
import { showToast } from '../../state/toast.ts';
import ChoiceGroup, { type ChoiceOption } from '../ui/ChoiceGroup.vue';
import MenuButton from '../ui/MenuButton.vue';
import ModalDialog from '../ui/ModalDialog.vue';
import SelectBox from '../ui/SelectBox.vue';
import TextField from '../ui/TextField.vue';

const ROLES: ChoiceOption[] = [
  { value: 'Editor', label: 'Editor' },
  { value: 'Revisor', label: 'Revisor' },
];
const members = ref<Member[]>([]);
const spaces = ref<string[]>(['Todos os clientes']);
const inviteOpen = ref(false);
const email = ref('');
const space = ref('Todos os clientes');
const role = ref('Editor');
const error = ref('');
const busy = ref(false);
const spaceOptions = computed<ChoiceOption[]>(() => spaces.value.map((s) => ({ value: s, label: s })));

function closeInvite(): void {
  inviteOpen.value = false;
  error.value = '';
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
  if (error.value) return;
  busy.value = true;
  try {
    await api('POST', '/team', { email: email.value, role: role.value, space: space.value });
    email.value = '';
    inviteOpen.value = false;
    showToast('Convite enviado por e-mail.');
    await load();
  } catch (e) {
    error.value = e instanceof ApiError ? (e.fields.email ?? e.message) : 'Não foi possível convidar agora.';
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
    title: `Remover ${m.name}?`,
    message: 'A pessoa perde o acesso aos projetos dos clientes. Os cortes que ela revisou continuam salvos.',
    confirmLabel: 'Remover da equipe',
    onConfirm: async () => {
      await api('DELETE', `/team/${m.id}`);
      showToast('Pessoa removida.', 'warn');
      await load();
    },
  });
}
</script>
