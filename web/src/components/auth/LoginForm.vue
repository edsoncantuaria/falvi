<template>
  <form class="auth-panel is-active" novalidate @submit.prevent="submit">
    <TextField
      id="login-email"
      v-model="email"
      :label="t('common.email')"
      type="email"
      autocomplete="email"
      :placeholder="t('common.emailHint')"
      :error="errors.email && t(errors.email)"
    />
    <TextField
      id="login-pass"
      v-model="password"
      :label="t('auth.password')"
      type="password"
      autocomplete="current-password"
      :placeholder="t('auth.passwordPlaceholder')"
      :error="errors.password && t(errors.password)"
    />
    <p v-if="failure" class="field-error is-visible" role="alert">
      {{ errorText(failure, 'auth.loginFailed') }}
    </p>
    <button type="submit" class="btn btn-primary btn-block" :disabled="busy">
      {{ t('common.signInBench') }}
    </button>
  </form>
</template>

<script setup lang="ts">
import { reactive, ref, shallowRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, errorText } from '../../api/http.ts';
import { t } from '../../lib/i18n/index.ts';
import { checkEmail, hasErrors, type FieldError } from '../../lib/validate.ts';
import { loadMe } from '../../state/session.ts';
import TextField from '../ui/TextField.vue';

const router = useRouter();
const route = useRoute();
const email = ref('');
const password = ref('');
const busy = ref(false);
const failure = shallowRef<unknown>(null);
const errors = reactive<{ email: FieldError; password: FieldError }>({ email: '', password: '' });

async function submit(): Promise<void> {
  errors.email = checkEmail(email.value);
  errors.password = password.value ? '' : 'valid.password';
  failure.value = null;
  if (hasErrors(errors)) return;
  busy.value = true;
  try {
    await api('POST', '/auth/login', { email: email.value, password: password.value });
    await loadMe();
    await router.push(typeof route.query.next === 'string' ? route.query.next : '/app');
  } catch (error) {
    failure.value = error;
  } finally {
    busy.value = false;
  }
}
</script>
