<template>
  <div class="landing-root">
    <a class="skip-link" href="#conteudo">{{ t('common.skip') }}</a>
    <header class="landing-header">
      <RouterLink class="brand-link" to="/"><BrandMark :size="28" /><span>Falvi</span></RouterLink>
      <nav class="landing-nav" :aria-label="t('landing.mainNav')">
        <a href="#regra">{{ t('landing.rule') }}</a>
        <a href="#entregas">{{ t('landing.outputs') }}</a>
        <a href="#limites">{{ t('landing.limits') }}</a>
        <a href="#planos">{{ t('landing.prices') }}</a>
        <a href="#faq">{{ t('landing.faq') }}</a>
      </nav>
      <div class="landing-header-actions">
        <LangSwitch />
        <RouterLink class="btn btn-ghost" to="/entrar">{{ t('common.signIn') }}</RouterLink>
        <RouterLink class="btn" to="/cadastro">{{ t('common.signUp') }}</RouterLink>
      </div>
    </header>

    <main id="conteudo">
      <section class="hero" aria-labelledby="hero-heading">
        <div class="hero-text">
          <p class="hero-tag">{{ t('landing.tag') }}</p>
          <h1 id="hero-heading" class="hero-title">{{ t('landing.title') }}</h1>
          <p class="hero-sub">
            {{ t('landing.sub') }}
          </p>
          <div class="hero-cta">
            <RouterLink class="btn btn-primary" to="/cadastro">{{ t('landing.cta') }}</RouterLink>
            <a class="text-link" href="#prova" @click="proof?.play()">{{ t('landing.watch') }}</a>
          </div>
        </div>
        <div id="prova" class="hero-proof"><Proof ref="proof" /></div>
      </section>

      <section id="regra" class="section" aria-labelledby="rule-heading">
        <h2 id="rule-heading" class="section-title">{{ t('landing.ruleTitle') }}</h2>
        <ol class="steps">
          <li v-for="(s, i) in STEPS" :key="s.title">
            <span class="steps-n tabular">{{ i + 1 }}</span>
            <h3>{{ s.title }}</h3>
            <p>{{ s.text }}</p>
          </li>
        </ol>
      </section>

      <section id="entregas" class="section" aria-labelledby="outputs-heading">
        <h2 id="outputs-heading" class="section-title">{{ t('landing.outputsTitle') }}</h2>
        <ul class="manifest">
          <li v-for="d in DELIVERABLES" :key="d.name">
            <code>{{ d.name }}</code><span>{{ d.text }}</span>
          </li>
        </ul>
      </section>

      <section id="limites" class="section" aria-labelledby="honesty-heading">
        <h2 id="honesty-heading" class="section-title">{{ t('landing.limitsTitle') }}</h2>
        <div class="limits">
          <ul v-for="g in HONESTY" :key="g.title" :aria-label="g.title">
            <li class="limits-head">{{ g.title }}</li>
            <li v-for="item in g.items" :key="item">
              <Icon
                :name="g.does ? 'check' : 'cross-2'"
                :class="g.does ? 'limits-yes' : 'limits-no'"
              /><span>{{ item }}</span>
            </li>
          </ul>
        </div>
      </section>

      <Plans />

      <section id="faq" class="section" aria-labelledby="faq-heading">
        <h2 id="faq-heading" class="section-title">{{ t('landing.faqTitle') }}</h2>
        <div class="faq-list">
          <details v-for="f in FAQ" :key="f.q" class="faq-item">
            <summary>{{ f.q }}<Icon name="chevron-down" :size="18" /></summary>
            <p>{{ f.a }}</p>
          </details>
        </div>
      </section>
    </main>

    <footer class="landing-footer">
      <div class="landing-footer-in">
        <div>
          <strong>Falvi</strong> · {{ t('landing.builtBy') }}
          <a href="https://edsondev.com.br" rel="noopener noreferrer">Edson Cantuaria</a>
        </div>
        <div class="footer-links">
          <RouterLink to="/entrar">{{ t('common.signIn') }}</RouterLink>
          <RouterLink to="/cadastro">{{ t('common.signUp') }}</RouterLink>
          <RouterLink to="/recuperar">{{ t('landing.recover') }}</RouterLink>
          <a href="/demo/CREDITOS.md" target="_blank" rel="noopener">{{ t('landing.credits') }}</a>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { t } from '../lib/i18n/index.ts';
import LangSwitch from '../components/ui/LangSwitch.vue';
import Plans from '../components/landing/Plans.vue';
import Proof from '../components/landing/Proof.vue';
import BrandMark from '../components/ui/BrandMark.vue';
import Icon from '../components/ui/Icon.vue';

const proof = ref<InstanceType<typeof Proof> | null>(null);

const STEPS = computed(() =>
  ([1, 2, 3] as const).map((n) => ({ title: t(`landing.step${n}`), text: t(`landing.step${n}Text`) })),
);

const DELIVERABLES = computed(() => [
  { name: 'C01.mp4', text: t('landing.outMp4') },
  { name: 'C01.srt  C01.vtt', text: t('landing.outSubs') },
  { name: 'cortes.edl  cortes.csv', text: t('landing.outEdl') },
  { name: '/revisao/…', text: t('landing.outReview') },
]);

const HONESTY = computed(() => [
  {
    title: t('landing.does'),
    does: true,
    items: [t('landing.does1'), t('landing.does2'), t('landing.does3')],
  },
  {
    title: t('landing.not'),
    does: false,
    items: [t('landing.not1'), t('landing.not2'), t('landing.not3')],
  },
]);

const FAQ = computed(() =>
  ([1, 2, 3] as const).map((n) => ({ q: t(`landing.q${n}`), a: t(`landing.a${n}`) })),
);
</script>
