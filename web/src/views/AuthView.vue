<template>
  <AuthLayout>
    <div class="auth-tabs" role="tablist" aria-label="Tipo de acesso">
      <button
        v-for="t in TABS"
        :key="t.id"
        type="button"
        class="auth-tab"
        role="tab"
        :aria-selected="tab === t.id"
        @click="router.replace(t.path)"
      >
        {{ t.label }}
      </button>
    </div>
    <LoginForm v-if="tab === 'login'" />
    <RegisterForm v-else-if="tab === 'cadastro'" />
    <RecoverForm v-else />
  </AuthLayout>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import AuthLayout from '../components/auth/AuthLayout.vue';
import LoginForm from '../components/auth/LoginForm.vue';
import RecoverForm from '../components/auth/RecoverForm.vue';
import RegisterForm from '../components/auth/RegisterForm.vue';

defineProps<{ tab: 'login' | 'cadastro' | 'recuperar' }>();
const router = useRouter();
const TABS = [
  { id: 'login', label: 'Entrar', path: '/entrar' },
  { id: 'cadastro', label: 'Criar conta', path: '/cadastro' },
  { id: 'recuperar', label: 'Recuperar', path: '/recuperar' },
];
</script>
