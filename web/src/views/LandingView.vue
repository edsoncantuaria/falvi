<template>
  <div class="landing-root">
    <a class="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <div class="band band--dark">
      <header class="landing-header">
        <RouterLink class="brand-link" to="/"><BrandMark :size="30" /><span>Falvi</span></RouterLink>
        <nav class="landing-nav" aria-label="Navegação principal">
          <a href="#prova">Regra</a>
          <a href="#entregas">Entregas</a>
          <a href="#limites">Limites</a>
          <a href="#planos">Preços</a>
          <a href="#faq">Dúvidas</a>
        </nav>
        <div class="landing-header-actions">
          <RouterLink class="btn btn-ghost" to="/entrar">Entrar</RouterLink>
          <RouterLink class="btn btn-secondary" to="/cadastro">Criar conta</RouterLink>
        </div>
      </header>

      <main id="conteudo">
        <section class="hero" aria-labelledby="hero-heading">
          <h1 id="hero-heading" class="hero-title">
            Vídeo longo entra.<br /><span>Shorts revisados saem.</span>
          </h1>
          <div class="hero-side">
            <p class="hero-sub">
              Transcreve, sugere cortes pelas pausas e entrega o lote 9:16 com legendas. Cada corte passa por
              uma pessoa antes de sair.
            </p>
            <div class="hero-cta">
              <RouterLink class="btn btn-primary btn-lg" to="/cadastro">Enviar primeiro vídeo</RouterLink>
              <a class="text-link" href="#prova">Ver a regra rodando</a>
            </div>
          </div>
        </section>
        <div id="prova" class="hero-proof"><Proof /></div>
      </main>
    </div>

    <div class="band band--paper">
      <section id="entregas" class="section" aria-labelledby="outputs-heading">
        <h2 id="outputs-heading" class="section-title">O que sai de um lote.</h2>
        <ul class="manifest">
          <li v-for="d in DELIVERABLES" :key="d.name">
            <code>{{ d.name }}</code><span>{{ d.text }}</span>
          </li>
        </ul>
      </section>

      <section id="limites" class="section" aria-labelledby="honesty-heading">
        <h2 id="honesty-heading" class="section-title">Faz e não faz.</h2>
        <div class="limits">
          <ul v-for="g in HONESTY" :key="g.title" :aria-label="g.title">
            <li class="limits-head">{{ g.title }}</li>
            <li v-for="item in g.items" :key="item">
              <Check v-if="g.does" :size="16" class="limits-yes" aria-hidden="true" /><X
                v-else
                :size="16"
                class="limits-no"
                aria-hidden="true"
              /><span>{{ item }}</span>
            </li>
          </ul>
        </div>
      </section>

      <Plans />

      <section id="faq" class="section" aria-labelledby="faq-heading">
        <h2 id="faq-heading" class="section-title">Perguntas diretas.</h2>
        <div class="faq-list">
          <details v-for="f in FAQ" :key="f.q" class="faq-item">
            <summary>{{ f.q }}<ChevronDown :size="18" aria-hidden="true" /></summary>
            <p>{{ f.a }}</p>
          </details>
        </div>
      </section>

      <footer class="landing-footer">
        <div>
          <strong>Falvi</strong> · Construído por
          <a href="https://edsondev.com.br" rel="noopener noreferrer">Edson Cantuaria</a>
        </div>
        <div class="footer-links">
          <RouterLink to="/entrar">Entrar</RouterLink>
          <RouterLink to="/cadastro">Criar conta</RouterLink>
          <RouterLink to="/recuperar">Recuperar senha</RouterLink>
        </div>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Check, ChevronDown, X } from 'lucide-vue-next';
import Plans from '../components/landing/Plans.vue';
import Proof from '../components/landing/Proof.vue';
import BrandMark from '../components/ui/BrandMark.vue';

const DELIVERABLES = [
  { name: 'C01.mp4', text: 'Clipe 1080×1920 com o recorte aprovado e a legenda queimada.' },
  { name: 'C01.srt  C01.vtt', text: 'Legendas sincronizadas por palavra, uma por clipe.' },
  { name: 'cortes.edl  cortes.csv', text: 'Tempos exatos para reabrir no editor de vídeo.' },
  { name: '/revisao/…', text: 'Link para o cliente assistir e aprovar sem conta, válido por 7 dias.' },
];

const HONESTY = [
  {
    title: 'O que o Falvi faz',
    does: true,
    items: [
      'Detecta silêncios, transcreve com tempos e sugere cortes revisáveis.',
      'Permite mover o gabarito 9:16, editar legendas e descartar trechos antes do render.',
      'Mostra os minutos gastos em cada vídeo e gera recibo por pagamento.',
    ],
  },
  {
    title: 'O que o Falvi não faz',
    does: false,
    items: [
      'Não posta automaticamente em contas de YouTube, TikTok ou Instagram.',
      'Não baixa vídeos protegidos por direitos autorais de terceiros.',
      'Não inventa “pontuação de viralização garantida”.',
    ],
  },
];

const FAQ = [
  {
    q: 'Dá para cortar um vídeo sem usar transcrição por IA?',
    a: 'Sim. Você pode importar um arquivo .vtt/.srt pronto: os cortes saem das pausas do áudio, sem chamar IA.',
  },
  {
    q: 'Como funciona o pagamento parcial e parcelado?',
    a: 'No fechamento você escolhe pagar à vista (Pix ou cartão), parcelar de 2× a 12× no cartão ou pagar uma entrada agora (30%, 50% ou 70%) e quitar o saldo em até 30 dias, com recibo para cada baixa.',
  },
  {
    q: 'Os cortes podem ser reabertos no Premiere ou no DaVinci Resolve?',
    a: 'Sim. Além dos arquivos .mp4 em 9:16, o lote inclui a lista de cortes em .edl e .csv com os tempos exatos.',
  },
];
</script>
