<template>
  <form class="auth-panel is-active" novalidate @submit.prevent="submit">
    <TextField
      id="rec-email"
      v-model="email"
      :label="t('auth.registeredEmail')"
      type="email"
      autocomplete="email"
      :placeholder="t('common.emailHint')"
      :error="error && t(error)"
    />
    <p class="field-hint">{{ t('auth.recoverHint') }}</p>
    <p v-if="failure" class="field-error is-visible" role="alert">
      {{ errorText(failure, 'auth.recoverFailed') }}
    </p>
    <button type="submit" class="btn btn-primary btn-block" :disabled="busy">
      {{ t('auth.sendRecovery') }}
    </button>
    <div v-if="sent" class="state-card state-card--ok state-card--tight" role="status">
      <p class="sent-note">
        {{ t('auth.recoverSent') }}
      </p>
    </div>
  </form>
</template>

<script setup lang="ts">
import { ref, shallowRef } from 'vue';
import { api, errorText } from '../../api/http.ts';
import { t } from '../../lib/i18n/index.ts';
import { checkEmail, type FieldError } from '../../lib/validate.ts';
import TextField from '../ui/TextField.vue';

const email = ref('');
const error = ref<FieldError>('');
const failure = shallowRef<unknown>(null);
const sent = ref(false);
const busy = ref(false);

async function submit(): Promise<void> {
  error.value = checkEmail(email.value);
  failure.value = null;
  sent.value = false;
  if (error.value) return;
  busy.value = true;
  try {
    await api('POST', '/auth/forgot', { email: email.value });
    sent.value = true;
  } catch (e) {
    failure.value = e;
  } finally {
    busy.value = false;
  }
}
</script>
