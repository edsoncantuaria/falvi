<template>
  <AuthLayout title="reset.title">
    <form v-if="!done" class="auth-panel is-active" novalidate @submit.prevent="submit">
      <TextField
        id="new-pass"
        v-model="password"
        :label="t('reset.label')"
        type="password"
        autocomplete="new-password"
        :error="error && t(error)"
      />
      <p v-if="failure" class="field-error is-visible" role="alert">
        {{ errorText(failure, 'reset.failed') }}
      </p>
      <button type="submit" class="btn btn-primary btn-block" :disabled="busy">
        {{ t('reset.save') }}
      </button>
    </form>
    <div v-else class="state-card state-card--ok" role="status">
      <h3>{{ t('reset.doneTitle') }}</h3>
      <p>{{ t('reset.doneText') }}</p>
      <RouterLink class="btn btn-primary" to="/entrar">{{ t('common.signInBench') }}</RouterLink>
    </div>
  </AuthLayout>
</template>

<script setup lang="ts">
import { ref, shallowRef } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { api, errorText } from '../api/http.ts';
import { t } from '../lib/i18n/index.ts';
import AuthLayout from '../components/auth/AuthLayout.vue';
import TextField from '../components/ui/TextField.vue';
import { checkNewPassword, type FieldError } from '../lib/validate.ts';

const route = useRoute();
const password = ref('');
const error = ref<FieldError>('');
const failure = shallowRef<unknown>(null);
const done = ref(false);
const busy = ref(false);

async function submit(): Promise<void> {
  error.value = checkNewPassword(password.value);
  failure.value = null;
  if (error.value) return;
  busy.value = true;
  try {
    await api('POST', '/auth/reset', { token: String(route.query.token ?? ''), password: password.value });
    done.value = true;
  } catch (e) {
    failure.value = e;
  } finally {
    busy.value = false;
  }
}
</script>
