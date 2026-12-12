<template>
  <form class="auth-panel is-active" novalidate @submit.prevent="submit">
    <TextField
      id="login-email"
      v-model="email"
      label="E-mail"
      type="email"
      autocomplete="email"
      placeholder="voce@estudio.com.br"
      :error="errors.email"
    />
    <TextField
      id="login-pass"
      v-model="password"
      label="Senha"
      type="password"
      autocomplete="current-password"
      placeholder="Sua senha"
      :error="errors.password"
    />
    <p v-if="failure" class="field-error is-visible" role="alert">{{ failure }}</p>
    <button type="submit" class="btn btn-primary btn-block" :disabled="busy">Entrar na bancada</button>
  </form>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, ApiError } from '../../api/http.ts';
import { checkEmail, hasErrors } from '../../lib/validate.ts';
import { loadMe } from '../../state/session.ts';
import TextField from '../ui/TextField.vue';

const router = useRouter();
const route = useRoute();
const email = ref('');
const password = ref('');
const busy = ref(false);
const failure = ref('');
const errors = reactive({ email: '', password: '' });

async function submit(): Promise<void> {
  errors.email = checkEmail(email.value);
  errors.password = password.value ? '' : 'Informe a senha.';
  failure.value = '';
  if (hasErrors(errors)) return;
  busy.value = true;
  try {
    await api('POST', '/auth/login', { email: email.value, password: password.value });
    await loadMe();
    await router.push(typeof route.query.next === 'string' ? route.query.next : '/app');
  } catch (error) {
    failure.value = error instanceof ApiError ? error.message : 'Não foi possível entrar agora.';
  } finally {
    busy.value = false;
  }
}
</script>
