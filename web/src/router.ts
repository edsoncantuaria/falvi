import { createRouter, createWebHistory } from 'vue-router';
import { loadMe, session } from './state/session.ts';

export const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: (to) => (to.hash ? { el: to.hash } : { top: 0 }),
  routes: [
    { path: '/', component: () => import('./views/LandingView.vue') },
    {
      path: '/entrar',
      component: () => import('./views/AuthView.vue'),
      props: { tab: 'login' },
      meta: { guest: true },
    },
    {
      path: '/cadastro',
      component: () => import('./views/AuthView.vue'),
      props: { tab: 'cadastro' },
      meta: { guest: true },
    },
    {
      path: '/recuperar',
      component: () => import('./views/AuthView.vue'),
      props: { tab: 'recuperar' },
      meta: { guest: true },
    },
    { path: '/redefinir', component: () => import('./views/ResetView.vue') },
    { path: '/convite/:token', component: () => import('./views/InviteView.vue'), props: true },
    { path: '/revisao/:token', component: () => import('./views/ReviewView.vue'), props: true },
    {
      path: '/app',
      component: () => import('./views/AppShell.vue'),
      meta: { auth: true },
      children: [
        { path: '', redirect: '/app/bancada' },
        { path: 'projetos', component: () => import('./views/ProjetosView.vue') },
        { path: 'bancada', component: () => import('./views/BancadaView.vue') },
        { path: 'lote', component: () => import('./views/LoteView.vue') },
        { path: 'conta', component: () => import('./views/ContaView.vue') },
      ],
    },
    { path: '/:rest(.*)*', component: () => import('./views/NotFoundView.vue') },
  ],
});

router.beforeEach(async (to) => {
  if (!session.loaded) {
    try {
      await loadMe();
    } catch {
      // sem resposta do servidor não se conclui que a pessoa saiu: a tela abre com o aviso de rede
      return true;
    }
  }
  if (to.meta.auth && !session.me) return { path: '/entrar', query: { next: to.fullPath } };
  if (to.meta.guest && session.me) return '/app';
  return true;
});
