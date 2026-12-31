<a id="readme-top"></a>
<p align="center">
  <img src="web/public/favicon.svg" width="96" alt="Falvi logo">
</p>
<h1 align="center">Falvi</h1>
<p align="center">Turns a long recording into 9:16 Shorts that you review before publishing.<br>For creators, podcasters and editing agencies. It does not post anything for you.</p>
<p align="center"><a href="#quickstart">Quickstart</a> · <a href="#what-it-is">What it is</a> · <a href="#configuration">Configuration</a> · <a href="#how-to-test">Tests</a> · <a href="LICENSE">License</a></p>
<p align="center"><b>English</b> · <a href="README.pt-BR.md">Português</a> · <a href="README.es.md">Español</a></p>
<p align="center">
  <img src="https://github.com/edsoncantuaria/falvi/actions/workflows/ci.yml/badge.svg" alt="CI">
  <img src="https://img.shields.io/badge/license-MIT-0B4F6C" alt="MIT">
</p>

> [!IMPORTANT]
> Automatic cuts are suggestions based on speech density, length and pauses. A person checks the beginning, the end, the framing and every caption. The web interface and its e-mails come in English (default), Brazilian Portuguese and Spanish.

<p align="center"><img src="docs/assets/preview.gif" width="760" alt="Review bench: the 9:16 window moves across the frame and the start of a cut jumps to another word"></p>

## What it is

You upload a recording (.mp4, .mov or .mkv, up to 4 GB), optionally with your own .srt/.vtt. Falvi extracts the audio, finds silences, transcribes, and proposes cuts. On the review bench each sentence is a row with the frame, the waveform and the words on the same time scale; you drag the handles or pick a word to set start and end, slide the 9:16 window over the speaker, fix captions and approve. Approved cuts are rendered as 1080×1920 MP4 with burned-in captions and packed in a ZIP with .srt, .vtt, .edl and .csv.

## What it is not

It does not post to YouTube, TikTok or Instagram, does not download third-party videos, does not promise or score "virality", and does not follow the speaker automatically.

## Quickstart

```bash
git clone https://github.com/edsoncantuaria/falvi.git falvi && cd falvi
cp .env.example .env
docker compose up --build
```

Open http://localhost:8787 and create an account. The server prints:

```
Falvi em http://localhost:8787 (porta 8787)
```

If port 8787 is taken: `FALVI_PORT=8797 docker compose up` and set `APP_URL` to match.

## Command line

The CLI renders from a CSV of cuts (the same file the app exports), using the same ffmpeg path as the server:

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

Each cut becomes `lote/C01.mp4`, `lote/C01.srt` and `lote/C01.vtt`. A frame of the result, made from a licensed photo ([credits](web/public/demo/CREDITOS.md)):

<p align="center"><img src="docs/screenshots/clip.png" width="270" alt="9:16 clip with a burned-in caption"></p>

## Migrating from Snipa

The product was called Snipa until December 2026. A deployment that still uses the old names needs, once: the volume `snipa-data` copied to `falvi-data`, `snipa.db` renamed to `falvi.db` inside it, `SNIPA_PORT` renamed to `FALVI_PORT`. People are signed out once because the cookie is now `falvi_session`.

## Features

- Review bench with waveform, words, silences and in/out brackets; keyboard and touch.
- Three caption styles, 30 or 60 fps, loudness normalized to -14 LUFS.
- Batch render with per-clip progress and retry.
- Cancel a video that is processing (nothing is charged) or a running batch, and resume only the clips that are missing.
- Revoke the public review link at any time; orders can be cancelled before any minute is credited; a refund at the provider takes the minutes back.
- Public review link (7 days): the client approves or rejects without an account.
- Team roles (owner, editor, reviewer) restricted by client.
- Minute packs paid by Pix or card, 2–12 installments, or part now and the rest in 30 days, with receipts.
- Optional title and selection help from a language model through OpenRouter, with a fallback model; without a key the local score is used.

## What it validates

| Rule                                                                    | Test                                      |
| ----------------------------------------------------------------------- | ----------------------------------------- |
| Plan, payment method, 2–12 installments, 30/50/70% down payment         | [billing.test.ts](test/billing.test.ts)   |
| Minutes are credited only after a signed webhook                        | [billing.test.ts](test/billing.test.ts)   |
| E-mail, password rules, single-use reset link, rate limit               | [auth.test.ts](test/auth.test.ts)         |
| Roles and per-client visibility; a member never reads another workspace | [pipeline.test.ts](test/pipeline.test.ts) |
| A cut lasts 5–90 s, stays inside the video and never overlaps another   | [shared.test.ts](test/shared.test.ts)     |
| SRT, VTT, ASS, EDL and CSV output                                       | [captions.test.ts](test/captions.test.ts) |
| Suggestions start and end on speech boundaries                          | [suggest.test.ts](test/suggest.test.ts)   |
| CLI rejects a bad CSV and renders a 1080×1920 clip                      | [cli.test.ts](test/cli.test.ts)           |

## Screenshots

| Review bench                                              | 9:16 batch                                    |
| --------------------------------------------------------- | --------------------------------------------- |
| ![Review bench](docs/screenshots/bancada.png)             | ![9:16 batch](docs/screenshots/lote.png)      |
| Minutes, team and receipts                                | Landing page                                  |
| ![Minutes, team and receipts](docs/screenshots/conta.png) | ![Landing page](docs/screenshots/landing.png) |

<p align="center"><img src="docs/screenshots/bancada-mobile.png" width="260" alt="Bench on a phone"><br>Bench on a phone</p>

## Configuration

Every setting is an environment variable; a payment provider selected without its keys stops the server at startup, and an `https://` `APP_URL` turns the session cookie `Secure` by default; the list with comments is in [.env.example](.env.example).

| Feature       | Variables                                                       | Without them                                    |
| ------------- | --------------------------------------------------------------- | ----------------------------------------------- |
| Transcription | `TRANSCRIBE_BASE_URL`, `TRANSCRIBE_API_KEY`, `TRANSCRIBE_MODEL` | only uploads with a .srt/.vtt are processed     |
| E-mail        | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | password recovery and invites fail visibly      |
| Payments      | `PAYMENT_PROVIDER` plus provider keys                           | checkout answers that payment is not configured |
| AI titles     | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`                        | local scoring                                   |

Transcription works with any server that implements `POST /audio/transcriptions` with word timestamps.

## Deploy

1. A Linux server with Docker. Clone, create `.env` with `APP_URL=https://your.domain`, `COOKIE_SECURE=1` and `TRUST_PROXY=1`.
2. `docker compose up -d --build`. Data lives in the `falvi-data` volume.
3. Put a reverse proxy with HTTPS in front (Caddy, Nginx or a tunnel) that sets `CF-Connecting-IP` or appends `X-Forwarded-For` and accepts uploads up to 4 GB. Do not expose port 8787 directly while `TRUST_PROXY=1`.
4. Register the webhook at the payment provider:
   - Mercado Pago: `https://your.domain/api/webhooks/mercadopago`, topic _payments_; copy the secret to `MERCADOPAGO_WEBHOOK_SECRET`.
   - Stripe: `https://your.domain/api/webhooks/stripe`, events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`. Card installments depend on your Stripe account; Mercado Pago is the safer choice for Brazil.
5. Back up the volume (`falvi.db` and `projects/`).

One process only: the render queue and the rate limit live in memory.

## Run from source

Node 24 or newer and `ffmpeg` on the PATH (tested with Node 24.22 and ffmpeg 8.0.1).

```bash
npm ci
npm run build
npm start          # http://localhost:8787
npm run dev        # server and Vite with reload
```

## How to test

Tests use stand-ins for payment, e-mail and transcription and need no network or secret. CI runs these commands:

```bash
npm run check
npm test
npx playwright install chromium   # once
npm run test:e2e
```

## Time and cost

Measured here, not a benchmark: one 35 s clip from a 1080p source rendered in about 4 s on an AMD Ryzen 5 5500 (ffmpeg 8.0.1). Higher resolutions and slower CPUs take longer. Money cost is your transcription provider (per audio minute) and, if enabled, the language model; Falvi stores the token count of each curation.

## Decisions

| Folder          | Role                                                         |
| --------------- | ------------------------------------------------------------ |
| `server/`       | Hono API, SQLite (`node:sqlite`), ffmpeg pipeline, providers |
| `web/`          | Vue 3 + Vite interface                                       |
| `shared/`       | types and rules used by both                                 |
| `cli/`          | command line renderer                                        |
| `test/`, `e2e/` | Vitest and Playwright                                        |

Reasons and trade-offs: [docs/decisions.md](docs/decisions.md).

## Troubleshooting

- _"Só vídeos com legenda…"_ at startup: no transcription service configured.
- Captions look different from the preview: the server has no Arial-compatible font; install `fonts-liberation` (the Docker image already has it).
- The recovery e-mail returns an error: check `SMTP_HOST` and `SMTP_FROM`.

## Roadmap

- [x] Upload, transcription, suggested cuts, review, batch, billing, team, review link
- [x] Interface, API messages and e-mails in English, Portuguese and Spanish
- [ ] Dark theme
- [ ] Versioned database migrations
- [ ] Activity log per user
- [ ] Speaker tracking for the 9:16 window

## Contributing and license

[CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [CHANGELOG.md](CHANGELOG.md) · [MIT](LICENSE). Demo photos keep their own licenses ([credits](web/public/demo/CREDITOS.md)). Uploaded videos stay on your server; audio is sent to the transcription provider you configure and transcript excerpts to OpenRouter if enabled.

<p align="center"><a href="https://edsondev.com.br">Edson Cantuaria</a> · <a href="#readme-top">↑</a></p>

## Ecosystem

Complete on its own. Declared integration is narrow on purpose: there is no
lead/customer flow, so no conversation-hub (Ostiva) integration is planned.
The real cross-product flow is publishing: a finished Short can be scheduled
by the posts product (Crenvo). Today the product is connectable through its
HTTP API; that connector is not implemented yet and no screen depends on it.
