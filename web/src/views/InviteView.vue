<template>
  <AuthLayout title="invite.title">
    <StateCard
      v-if="missing"
      tone="err"
      :title="t('invite.unavailable')"
      :text="errorText(missing, 'invite.openFailed')"
    />
    <form v-else class="auth-panel is-active" novalidate @submit.prevent="submit">
      <p class="field-hint">
        {{ info ? t('invite.info', { ...info }) : t('invite.loading') }}
      </p>
      <TextField
        id="inv-name"
        v-model="name"
        :label="t('invite.name')"
        autocomplete="name"
        :error="errors.name && t(errors.name)"
      />
      <TextField
        id="inv-pass"
        v-model="password"
        :label="t('invite.password')"
        type="password"
        autocomplete="new-password"
        :error="errors.password && t(errors.password)"
      />
      <p v-if="failure" class="field-error is-visible" role="alert">
        {{ errorText(failure, 'invite.joinFailed') }}
      </p>
      <button type="submit" class="btn btn-primary btn-block" :disabled="busy || !info">
        {{ t('invite.join') }}
      </button>
    </form>
  </AuthLayout>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';
import { api, errorText } from '../api/http.ts';
import { t } from '../lib/i18n/index.ts';
import AuthLayout from '../components/auth/AuthLayout.vue';
import StateCard from '../components/ui/StateCard.vue';
import TextField from '../components/ui/TextField.vue';
import { checkName, checkNewPassword, hasErrors, type FieldError } from '../lib/validate.ts';
import { loadMe } from '../state/session.ts';

const props = defineProps<{ token: string }>();
const router = useRouter();
const info = ref<{ email: string; workspace: string } | null>(null);
const missing = shallowRef<unknown>(null);
const name = ref('');
const password = ref('');
const failure = shallowRef<unknown>(null);
const busy = ref(false);
const errors = reactive<{ name: FieldError; password: FieldError }>({ name: '', password: '' });

onMounted(async () => {
  try {
    info.value = await api('GET', `/invites/${props.token}`);
  } catch (e) {
    missing.value = e;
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
    failure.value = e;
  } finally {
    busy.value = false;
  }
}
</script>
