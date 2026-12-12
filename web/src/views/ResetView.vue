<template>
  <AuthLayout title="Crie uma nova senha para a sua bancada.">
    <form v-if="!done" class="auth-panel is-active" novalidate @submit.prevent="submit">
      <TextField
        id="new-pass"
        v-model="password"
        label="Nova senha (mín. 8 caracteres e 1 número)"
        type="password"
        autocomplete="new-password"
        :error="error"
      />
      <p v-if="failure" class="field-error is-visible" role="alert">{{ failure }}</p>
      <button type="submit" class="btn btn-primary btn-block" :disabled="busy">Salvar nova senha</button>
    </form>
    <div v-else class="state-card state-card--ok" role="status">
      <h3>Senha alterada</h3>
      <p>Você já pode entrar com a nova senha.</p>
      <RouterLink class="btn btn-primary" to="/entrar">Entrar na bancada</RouterLink>
    </div>
  </AuthLayout>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { api, ApiError } from '../api/http.ts';
import AuthLayout from '../components/auth/AuthLayout.vue';
import TextField from '../components/ui/TextField.vue';
import { checkNewPassword } from '../lib/validate.ts';

const route = useRoute();
const password = ref('');
const error = ref('');
const failure = ref('');
const done = ref(false);
const busy = ref(false);

async function submit(): Promise<void> {
  error.value = checkNewPassword(password.value);
  failure.value = '';
  if (error.value) return;
  busy.value = true;
  try {
    await api('POST', '/auth/reset', { token: String(route.query.token ?? ''), password: password.value });
    done.value = true;
  } catch (e) {
    failure.value = e instanceof ApiError ? e.message : 'Não foi possível salvar agora.';
  } finally {
    busy.value = false;
  }
}
</script>
