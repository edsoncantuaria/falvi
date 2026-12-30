<template>
  <AuthLayout>
    <div class="auth-tabs" role="tablist" :aria-label="t('auth.tabs')">
      <button
        v-for="item in TABS"
        :key="item.id"
        type="button"
        class="auth-tab"
        role="tab"
        :aria-selected="tab === item.id"
        @click="router.replace(item.path)"
      >
        {{ t(item.label) }}
      </button>
    </div>
    <LoginForm v-if="tab === 'login'" />
    <RegisterForm v-else-if="tab === 'cadastro'" />
    <RecoverForm v-else />
  </AuthLayout>
</template>

<script setup lang="ts">
import { t } from '../lib/i18n/index.ts';
import { useRouter } from 'vue-router';
import AuthLayout from '../components/auth/AuthLayout.vue';
import LoginForm from '../components/auth/LoginForm.vue';
import RecoverForm from '../components/auth/RecoverForm.vue';
import RegisterForm from '../components/auth/RegisterForm.vue';

defineProps<{ tab: 'login' | 'cadastro' | 'recuperar' }>();
const router = useRouter();
const TABS = [
  { id: 'login', label: 'common.signIn' as const, path: '/entrar' },
  { id: 'cadastro', label: 'common.signUp' as const, path: '/cadastro' },
  { id: 'recuperar', label: 'auth.recover' as const, path: '/recuperar' },
];
</script>
