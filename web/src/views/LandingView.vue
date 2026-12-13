<template>
  <div class="landing-root">
    <a class="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <header class="landing-header">
      <div class="landing-header-inner">
        <RouterLink class="brand-link" to="/"><BrandMark /><span>Snipa</span></RouterLink>
        <nav class="landing-nav" aria-label="Navegação principal">
          <a href="#como-funciona">Como funciona</a>
          <a href="#formatos">Arquivos exportados</a>
          <a href="#limites">O que não faz</a>
          <a href="#planos">Preços</a>
          <a href="#faq">Dúvidas</a>
        </nav>
        <div class="landing-header-actions">
          <RouterLink class="btn btn-ghost" to="/entrar">Entrar</RouterLink>
          <RouterLink class="btn btn-secondary" to="/cadastro">Criar conta</RouterLink>
        </div>
      </div>
    </header>

    <main id="conteudo" class="landing-main">
      <section class="hero" aria-labelledby="hero-heading">
        <div class="hero-inner">
          <div class="hero-head">
            <h1 id="hero-heading" class="hero-title">Corte vídeo longo em Shorts sem caixa-preta.</h1>
            <div class="hero-line">
              <p class="hero-sub">Transcreva, revise cada corte 9:16 e exporte o lote com legendas.</p>
              <RouterLink class="btn btn-primary" to="/cadastro">Enviar meu primeiro vídeo</RouterLink>
              <a class="text-link" href="#como-funciona">Ver como funciona</a>
            </div>
          </div>
          <HeroBench />
        </div>
      </section>

      <StoryScroll />

      <section id="formatos" class="section" aria-labelledby="outputs-heading">
        <div class="section-inner">
          <div class="section-head">
            <h2 id="outputs-heading" class="section-title">
              Um ZIP pronto para publicar e para o cliente aprovar.
            </h2>
            <p class="section-lead">Escolha o estilo da legenda, baixe o lote ou mande um link de revisão.</p>
          </div>
          <ul class="deliver">
            <li v-for="d in DELIVERABLES" :key="d.name" :style="{ flexGrow: d.grow }">
              <b>{{ d.name }}</b><span>{{ d.text }}</span>
            </li>
          </ul>
        </div>
      </section>

      <section id="limites" class="section" style="padding-top: 0" aria-labelledby="honesty-heading">
        <div class="section-inner">
          <div class="section-head">
            <h2 id="honesty-heading" class="section-title">Escopo honesto, sem promessa mágica.</h2>
            <p class="section-lead">
              Ferramenta de produção feita para quem revisa o corte antes de publicar.
            </p>
          </div>
          <div class="honesty-grid">
            <div v-for="g in HONESTY" :key="g.title" class="honesty-card">
              <h3>{{ g.title }}</h3>
              <ul class="honesty-list">
                <li v-for="item in g.items" :key="item">
                  <span class="honesty-dot" :class="{ 'honesty-dot--no': !g.does }" aria-hidden="true"></span
                  ><span>{{ item }}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <Plans />

      <section id="faq" class="section" aria-labelledby="faq-heading">
        <div class="section-inner">
          <div class="section-head"><h2 id="faq-heading" class="section-title">Perguntas diretas.</h2></div>
          <div class="faq-list">
            <details v-for="f in FAQ" :key="f.q" class="faq-item">
              <summary>{{ f.q }}</summary>
              <p>{{ f.a }}</p>
            </details>
          </div>
        </div>
      </section>
    </main>

    <footer class="landing-footer">
      <div class="footer-inner">
        <div>
          <strong>Snipa</strong> · Construído por
          <a href="https://edsondev.com.br" rel="noopener noreferrer">Edson Cantuaria</a>
        </div>
        <div class="footer-links">
          <RouterLink to="/entrar">Entrar</RouterLink>
          <RouterLink to="/cadastro">Criar conta</RouterLink>
          <RouterLink to="/recuperar">Recuperar senha</RouterLink>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import BrandMark from '../components/ui/BrandMark.vue';
import HeroBench from '../components/landing/HeroBench.vue';
import Plans from '../components/landing/Plans.vue';
import StoryScroll from '../components/landing/StoryScroll.vue';

const DELIVERABLES = [
  { name: '.mp4', text: 'Clipes 1080×1920 com o recorte aprovado', grow: 5 },
  { name: '.srt · .vtt', text: 'Legendas sincronizadas por palavra', grow: 3 },
  { name: '.edl · .csv', text: 'Tempos para abrir no editor de vídeo', grow: 3 },
  { name: 'Link de revisão', text: 'O cliente assiste e aprova sem instalar nada', grow: 3 },
];

const HONESTY = [
  {
    title: 'O que o Snipa faz',
    does: true,
    items: [
      'Detecta silêncios, transcreve com tempos e sugere cortes revisáveis.',
      'Permite mover o gabarito 9:16, editar legendas e descartar trechos antes do render.',
      'Mostra os minutos gastos em cada vídeo e gera recibo por pagamento.',
    ],
  },
  {
    title: 'O que o Snipa não faz',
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
    q: 'Posso cortar um vídeo sem usar transcrição por IA?',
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
