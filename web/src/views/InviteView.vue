<template>
  <AuthLayout title="Você foi convidado para uma bancada de cortes.">
    <StateCard v-if="missing" tone="err" title="Convite indisponível" :text="missing" />
    <form v-else class="auth-panel is-active" novalidate @submit.prevent="submit">
      <p class="field-hint">
        {{ info ? `Convite de ${info.workspace} para ${info.email}.` : 'Carregando convite…' }}
      </p>
      <TextField id="inv-name" v-model="name" label="Seu nome" autocomplete="name" :error="errors.name" />
      <TextField
        id="inv-pass"
        v-model="password"
        label="Crie uma senha (mín. 8 caracteres e 1 número)"
        type="password"
        autocomplete="new-password"
        :error="errors.password"
      />
      <p v-if="failure" class="field-error is-visible" role="alert">{{ failure }}</p>
      <button type="submit" class="btn btn-primary btn-block" :disabled="busy || !info">
        Entrar na equipe
      </button>
    </form>
  </AuthLayout>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api, ApiError } from '../api/http.ts';
import AuthLayout from '../components/auth/AuthLayout.vue';
import StateCard from '../components/ui/StateCard.vue';
import TextField from '../components/ui/TextField.vue';
import { checkName, checkNewPassword, hasErrors } from '../lib/validate.ts';
import { loadMe } from '../state/session.ts';

const props = defineProps<{ token: string }>();
const router = useRouter();
const info = ref<{ email: string; workspace: string } | null>(null);
const missing = ref('');
const name = ref('');
const password = ref('');
const failure = ref('');
const busy = ref(false);
const errors = reactive({ name: '', password: '' });

onMounted(async () => {
  try {
    info.value = await api('GET', `/invites/${props.token}`);
  } catch (e) {
    missing.value = e instanceof ApiError ? e.message : 'Não foi possível abrir o convite.';
  }
});

async function submit(): Promise<void> {
  Object.assign(errors, { name: checkName(name.value), password: checkNewPassword(password.value) });
  if (hasErrors(errors)) return;
  busy.value = true;
  try {
    await api('POST', `/invites/${props.token}`, { name: name.value, password: password.value });
    await loadMe();
    await router.push('/app/projetos');
  } catch (e) {
    failure.value = e instanceof ApiError ? e.message : 'Não foi possível entrar na equipe agora.';
  } finally {
    busy.value = false;
  }
}
</script>
