<template>
  <form class="auth-panel is-active" novalidate @submit.prevent="submit">
    <TextField
      id="reg-name"
      v-model="name"
      :label="t('auth.nameLabel')"
      autocomplete="name"
      :placeholder="t('auth.namePlaceholder')"
      :error="errors.name && t(errors.name)"
    />
    <TextField
      id="reg-email"
      v-model="email"
      :label="t('common.email')"
      type="email"
      autocomplete="email"
      :placeholder="t('common.emailHint')"
      :error="errors.email && t(errors.email)"
    />
    <TextField
      id="reg-pass"
      v-model="password"
      :label="t('auth.newPasswordLabel')"
      type="password"
      autocomplete="new-password"
      :placeholder="t('auth.newPasswordPlaceholder')"
      :error="errors.password && t(errors.password)"
    />
    <p v-if="failure" class="field-error is-visible" role="alert">
      {{ errorText(failure, 'auth.registerFailed') }}
    </p>
    <button type="submit" class="btn btn-primary btn-block" :disabled="busy">
      {{ t('auth.openAccount') }}
    </button>
  </form>
</template>

<script setup lang="ts">
import { reactive, ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';
import { api, ApiError, errorText } from '../../api/http.ts';
import { t } from '../../lib/i18n/index.ts';
import { checkEmail, checkName, checkNewPassword, hasErrors, type FieldError } from '../../lib/validate.ts';
import { loadMe } from '../../state/session.ts';
import TextField from '../ui/TextField.vue';

const router = useRouter();
const name = ref('');
const email = ref('');
const password = ref('');
const busy = ref(false);
const failure = shallowRef<unknown>(null);
const errors = reactive<{ name: FieldError; email: FieldError; password: FieldError }>({
  name: '',
  email: '',
  password: '',
});

async function submit(): Promise<void> {
  Object.assign(errors, {
    name: checkName(name.value),
    email: checkEmail(email.value),
    password: checkNewPassword(password.value),
  });
  failure.value = null;
  if (hasErrors(errors)) return;
  busy.value = true;
  try {
    await api('POST', '/auth/register', { name: name.value, email: email.value, password: password.value });
    await loadMe();
    await router.push('/app/projetos');
  } catch (error) {
    if (error instanceof ApiError && Object.keys(error.fields).length) Object.assign(errors, error.fields);
    else failure.value = error;
  } finally {
    busy.value = false;
  }
}
</script>
