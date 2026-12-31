<a id="readme-top"></a>
<p align="center">
  <img src="web/public/favicon.svg" width="96" alt="Falvi logo">
</p>
<h1 align="center">Falvi</h1>
<p align="center">Transforma uma gravação longa em Shorts 9:16 que você revisa antes de publicar.<br>Para criadores, podcasters e agências de cortes. Ele não publica nada por você.</p>
<p align="center"><a href="#começo-rápido">Começo rápido</a> · <a href="#o-que-é">O que é</a> · <a href="#configuração">Configuração</a> · <a href="#como-testar">Testes</a> · <a href="LICENSE">Licença</a></p>
<p align="center"><a href="README.md">English</a> · <b>Português</b> · <a href="README.es.md">Español</a></p>
<p align="center">
  <img src="https://github.com/edsoncantuaria/falvi/actions/workflows/ci.yml/badge.svg" alt="CI">
  <img src="https://img.shields.io/badge/license-MIT-0B4F6C" alt="MIT">
</p>

> [!IMPORTANT]
> O corte automático é sugestão, baseada em densidade de fala, duração e pausas. Uma pessoa confere o começo, o fim, o enquadramento e cada legenda. A interface web e os e-mails saem em inglês (padrão), português do Brasil e espanhol.

<p align="center"><img src="docs/assets/preview.gif" width="760" alt="Bancada de revisão: a janela 9:16 desliza pelo quadro e a entrada do corte pula para outra palavra"></p>

## O que é

Você envia a gravação (.mp4, .mov ou .mkv, até 4 GB), com sua .srt/.vtt se quiser. O Falvi extrai o áudio, acha os silêncios, transcreve e sugere cortes. Na bancada, cada fala é uma fiada com quadro, onda e palavras na mesma escala de tempo; você arrasta as alças ou toca numa palavra para marcar entrada e saída, desliza a janela 9:16 sobre quem fala, corrige a legenda e aprova. Os cortes aprovados saem em MP4 1080×1920 com legenda queimada, num ZIP com .srt, .vtt, .edl e .csv.

## O que não é

Não publica no YouTube, TikTok ou Instagram, não baixa vídeo de terceiros, não promete nem pontua "viralização" e não acompanha quem fala sozinho.

## Começo rápido

```bash
git clone https://github.com/edsoncantuaria/falvi.git falvi && cd falvi
cp .env.example .env
docker compose up --build
```

Abra http://localhost:8787 e crie uma conta. O servidor mostra:

```
Falvi em http://localhost:8787 (porta 8787)
```

Se a porta 8787 estiver ocupada: `FALVI_PORT=8797 docker compose up` e ajuste `APP_URL`.

## Linha de comando

A CLI renderiza a partir de um CSV de cortes (o mesmo que o app exporta), pelo mesmo caminho de ffmpeg do servidor:

```bash
mkdir -p exemplos-locais && cp examples/cortes.csv examples/legenda.srt exemplos-locais/
ffmpeg -loop 1 -t 20 -i web/public/demo/q1.jpg -f lavfi -i sine=duration=20 \
  -vf scale=1280:720,format=yuv420p -c:v libx264 -c:a aac -shortest exemplos-locais/entrada.mp4
docker compose run --rm cli cut --input entrada.mp4 --cuts cortes.csv --captions legenda.srt --out lote
```

```
C01 · Quem fala no centro do quadro
C02 · O outro lado da mesa
2 clipe(s) em /work/lote
```

Cada corte vira `lote/C01.mp4`, `lote/C01.srt` e `lote/C01.vtt`. Um quadro do resultado, feito de uma foto licenciada ([créditos](web/public/demo/CREDITOS.md)):

<p align="center"><img src="docs/screenshots/clip.png" width="270" alt="Clipe 9:16 com legenda queimada"></p>

## Migrando do Snipa

O produto se chamava Snipa até dezembro de 2026. Uma instalação com os nomes antigos precisa, uma vez: copiar o volume `snipa-data` para `falvi-data`, renomear `snipa.db` para `falvi.db` dentro dele e trocar `SNIPA_PORT` por `FALVI_PORT`. Todos saem da sessão uma vez, porque o cookie agora é `falvi_session`.

## Recursos

- Bancada com onda, palavras, silêncios e colchetes de entrada e saída; teclado e toque.
- Três estilos de legenda, 30 ou 60 fps, áudio nivelado em -14 LUFS.
- Render em lote com progresso por clipe e nova tentativa.
- Cancela o vídeo em processamento (nada é cobrado) ou o lote em andamento e retoma só os clipes que faltam.
- Revoga o link público de revisão quando quiser; o pedido pode ser cancelado antes de creditar minutos; o estorno no provedor devolve os minutos.
- Link público de revisão (7 dias): o cliente aprova ou recusa sem conta.
- Equipe com papéis (dona, editor, revisor) restrita por cliente.
- Blocos de minutos por Pix ou cartão, 2–12 parcelas, ou uma parte agora e o resto em 30 dias, com recibo.
- Ajuda opcional de um modelo de linguagem (OpenRouter) para escolher e intitular trechos, com modelo reserva; sem chave vale a pontuação local.

## O que ele valida

| Regra                                                                           | Teste                                     |
| ------------------------------------------------------------------------------- | ----------------------------------------- |
| Plano, forma de pagamento, 2–12 parcelas, entrada de 30/50/70%                  | [billing.test.ts](test/billing.test.ts)   |
| Minutos só entram depois de um webhook assinado                                 | [billing.test.ts](test/billing.test.ts)   |
| E-mail, regras de senha, link de recuperação de uso único, limite de tentativas | [auth.test.ts](test/auth.test.ts)         |
| Papéis e visibilidade por cliente; ninguém lê outro espaço                      | [pipeline.test.ts](test/pipeline.test.ts) |
| Corte de 5–90 s, dentro do vídeo e sem invadir outro                            | [shared.test.ts](test/shared.test.ts)     |
| Saída SRT, VTT, ASS, EDL e CSV                                                  | [captions.test.ts](test/captions.test.ts) |
| Sugestões começam e terminam em fronteira de fala                               | [suggest.test.ts](test/suggest.test.ts)   |
| CLI recusa CSV inválido e gera clipe 1080×1920                                  | [cli.test.ts](test/cli.test.ts)           |

## Telas

| Bancada de revisão                                       | Lote 9:16                                       |
| -------------------------------------------------------- | ----------------------------------------------- |
| ![Bancada de revisão](docs/screenshots/bancada.png)      | ![Lote 9:16](docs/screenshots/lote.png)         |
| Minutos, equipe e recibos                                | Página inicial                                  |
| ![Minutos, equipe e recibos](docs/screenshots/conta.png) | ![Página inicial](docs/screenshots/landing.png) |

<p align="center"><img src="docs/screenshots/bancada-mobile.png" width="260" alt="Bancada no celular"><br>Bancada no celular</p>

## Configuração

Tudo é variável de ambiente (provedor de pagamento escolhido sem as chaves derruba o servidor na partida, e `APP_URL` com `https://` liga o cookie de sessão `Secure` por padrão); a lista comentada está em [.env.example](.env.example).

| Função         | Variáveis                                                       | Sem elas                                            |
| -------------- | --------------------------------------------------------------- | --------------------------------------------------- |
| Transcrição    | `TRANSCRIBE_BASE_URL`, `TRANSCRIBE_API_KEY`, `TRANSCRIBE_MODEL` | só processa vídeo enviado com .srt/.vtt             |
| E-mail         | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | recuperação de senha e convites falham na tela      |
| Pagamento      | `PAYMENT_PROVIDER` e as chaves do provedor                      | a compra avisa que o pagamento não está configurado |
| Títulos por IA | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`                        | pontuação local                                     |

A transcrição funciona com qualquer serviço que implemente `POST /audio/transcriptions` com tempo por palavra.

## Publicação

1. Servidor Linux com Docker. Clone e crie o `.env` com `APP_URL=https://seu.dominio`, `COOKIE_SECURE=1` e `TRUST_PROXY=1`.
2. `docker compose up -d --build`. Os dados ficam no volume `falvi-data`.
3. Coloque na frente um proxy reverso com HTTPS (Caddy, Nginx ou túnel) que envie `CF-Connecting-IP` ou acrescente `X-Forwarded-For` e aceite envio de até 4 GB. Com `TRUST_PROXY=1`, não exponha a porta 8787 direto.
4. Cadastre o webhook no provedor de pagamento:
   - Mercado Pago: `https://seu.dominio/api/webhooks/mercadopago`, tópico _pagamentos_; copie o segredo para `MERCADOPAGO_WEBHOOK_SECRET`.
   - Stripe: `https://seu.dominio/api/webhooks/stripe`, eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`. Parcelamento no cartão depende da conta Stripe; para o Brasil, o Mercado Pago é o caminho seguro.
5. Faça backup do volume (`falvi.db` e `projects/`).

Um processo só: a fila de render e o limite de tentativas ficam em memória.

## Rodar do código

Node 24 ou mais novo e `ffmpeg` no PATH (testado com Node 24.22 e ffmpeg 8.0.1).

```bash
npm ci
npm run build
npm start          # http://localhost:8787
npm run dev        # servidor e Vite com recarga
```

## Como testar

Os testes usam dublês de pagamento, e-mail e transcrição, sem rede nem segredo. O CI roda estes comandos:

```bash
npm run check
npm test
npx playwright install chromium   # uma vez
npm run test:e2e
```

## Tempo e custo

Medido aqui, não é benchmark: um clipe de 35 s a partir de um vídeo 1080p levou cerca de 4 s num AMD Ryzen 5 5500 (ffmpeg 8.0.1). Resolução maior e processador mais fraco demoram mais. O custo em dinheiro é o do provedor de transcrição (por minuto de áudio) e, se ligado, o do modelo de linguagem; o Falvi guarda a contagem de tokens de cada curadoria.

## Decisões

| Pasta           | Papel                                                         |
| --------------- | ------------------------------------------------------------- |
| `server/`       | API Hono, SQLite (`node:sqlite`), pipeline ffmpeg, provedores |
| `web/`          | interface Vue 3 + Vite                                        |
| `shared/`       | tipos e regras usados pelos dois                              |
| `cli/`          | render por linha de comando                                   |
| `test/`, `e2e/` | Vitest e Playwright                                           |

Motivos e trocas: [docs/decisions.md](docs/decisions.md).

## Problemas comuns

- _"Só vídeos com legenda…"_ na subida: não há serviço de transcrição configurado.
- Legenda diferente da prévia: o servidor não tem fonte compatível com Arial; instale `fonts-liberation` (a imagem Docker já traz).
- O e-mail de recuperação dá erro: confira `SMTP_HOST` e `SMTP_FROM`.

## Próximos passos

- [x] Envio, transcrição, cortes sugeridos, revisão, lote, cobrança, equipe, link de revisão
- [x] Interface, mensagens da API e e-mails em inglês, português e espanhol
- [ ] Tema escuro
- [ ] Migrações versionadas do banco
- [ ] Registro de atividade por pessoa
- [ ] Acompanhar quem fala com a janela 9:16

## Contribuição e licença

[CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [CHANGELOG.md](CHANGELOG.md) · [MIT](LICENSE). As fotos de demonstração têm licença própria ([créditos](web/public/demo/CREDITOS.md)). Os vídeos ficam no seu servidor; o áudio vai para o provedor de transcrição que você configurar e trechos da transcrição para o OpenRouter, se ligado.

<p align="center"><a href="https://edsondev.com.br">Edson Cantuaria</a> · <a href="#readme-top">↑</a></p>
