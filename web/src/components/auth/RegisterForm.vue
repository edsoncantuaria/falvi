<template>
  <form class="auth-panel is-active" novalidate @submit.prevent="submit">
    <TextField
      id="reg-name"
      v-model="name"
      label="Nome ou estúdio"
      autocomplete="name"
      placeholder="Seu nome"
      :error="errors.name"
    />
    <TextField
      id="reg-email"
      v-model="email"
      label="E-mail"
      type="email"
      autocomplete="email"
      placeholder="voce@estudio.com.br"
      :error="errors.email"
    />
    <TextField
      id="reg-pass"
      v-model="password"
      label="Senha (mín. 8 caracteres e 1 número)"
      type="password"
      autocomplete="new-password"
      placeholder="Crie uma senha forte"
      :error="errors.password"
    />
    <p v-if="failure" class="field-error is-visible" role="alert">{{ failure }}</p>
    <button type="submit" class="btn btn-primary btn-block" :disabled="busy">Abrir minha bancada</button>
  </form>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api, ApiError } from '../../api/http.ts';
import { checkEmail, checkName, checkNewPassword, hasErrors } from '../../lib/validate.ts';
import { loadMe } from '../../state/session.ts';
import TextField from '../ui/TextField.vue';

const router = useRouter();
const name = ref('');
const email = ref('');
const password = ref('');
const busy = ref(false);
const failure = ref('');
const errors = reactive({ name: '', email: '', password: '' });

async function submit(): Promise<void> {
  Object.assign(errors, {
    name: checkName(name.value),
    email: checkEmail(email.value),
    password: checkNewPassword(password.value),
  });
  failure.value = '';
  if (hasErrors(errors)) return;
  busy.value = true;
  try {
    await api('POST', '/auth/register', { name: name.value, email: email.value, password: password.value });
    await loadMe();
    await router.push('/app/projetos');
  } catch (error) {
    if (error instanceof ApiError && Object.keys(error.fields).length) Object.assign(errors, error.fields);
    else failure.value = error instanceof ApiError ? error.message : 'Não foi possível criar a conta agora.';
  } finally {
    busy.value = false;
  }
}
</script>
