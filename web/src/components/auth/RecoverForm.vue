<template>
  <form class="auth-panel is-active" novalidate @submit.prevent="submit">
    <TextField
      id="rec-email"
      v-model="email"
      label="E-mail cadastrado"
      type="email"
      autocomplete="email"
      placeholder="voce@estudio.com.br"
      :error="error"
    />
    <p class="field-hint">
      Enviamos por e-mail um link de redefinição que vale uma vez e expira em 30 minutos.
    </p>
    <p v-if="failure" class="field-error is-visible" role="alert">{{ failure }}</p>
    <button type="submit" class="btn btn-primary btn-block" :disabled="busy">
      Enviar link de recuperação
    </button>
    <div v-if="sent" class="state-card state-card--ok state-card--tight" role="status">
      <p class="sent-note">
        Se esse e-mail tiver conta, o link acabou de ser enviado. Confira também o spam.
      </p>
    </div>
  </form>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { api, ApiError } from '../../api/http.ts';
import { checkEmail } from '../../lib/validate.ts';
import TextField from '../ui/TextField.vue';

const email = ref('');
const error = ref('');
const failure = ref('');
const sent = ref(false);
const busy = ref(false);

async function submit(): Promise<void> {
  error.value = checkEmail(email.value);
  failure.value = '';
  sent.value = false;
  if (error.value) return;
  busy.value = true;
  try {
    await api('POST', '/auth/forgot', { email: email.value });
    sent.value = true;
  } catch (e) {
    failure.value = e instanceof ApiError ? e.message : 'Não foi possível enviar o e-mail agora.';
  } finally {
    busy.value = false;
  }
}
</script>
