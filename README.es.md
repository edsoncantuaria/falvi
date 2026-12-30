<a id="readme-top"></a>
<p align="center">
  <img src="web/public/favicon.svg" width="96" alt="Falvi logo">
</p>
<h1 align="center">Falvi</h1>
<p align="center">Convierte una grabación larga en Shorts 9:16 que usted revisa antes de publicar.<br>Para creadores, podcasters y agencias de edición. No publica nada por usted.</p>
<p align="center"><a href="#inicio-rápido">Inicio rápido</a> · <a href="#qué-es">Qué es</a> · <a href="#configuración">Configuración</a> · <a href="#cómo-probar">Pruebas</a> · <a href="LICENSE">Licencia</a></p>
<p align="center"><a href="README.md">English</a> · <a href="README.pt-BR.md">Português</a> · <b>Español</b></p>
<p align="center">
  <img src="https://github.com/edsoncantuaria/falvi/actions/workflows/ci.yml/badge.svg" alt="CI">
  <img src="https://img.shields.io/badge/license-MIT-4B33F0" alt="MIT">
</p>

> [!IMPORTANT]
> El corte automático es una sugerencia basada en densidad de habla, duración y pausas. Una persona revisa el inicio, el final, el encuadre y cada subtítulo. La interfaz web y sus correos están en inglés (por defecto), portugués de Brasil y español.

<p align="center"><img src="docs/assets/preview.gif" width="760" alt="Mesa de revisión: la ventana 9:16 se desliza por el cuadro y el inicio del corte salta a otra palabra"></p>

## Qué es

Usted sube la grabación (.mp4, .mov o .mkv, hasta 4 GB), con su .srt/.vtt si quiere. Falvi extrae el audio, busca silencios, transcribe y propone cortes. En la mesa de revisión cada frase es una fila con cuadro, onda y palabras en la misma escala de tiempo; arrastra los tiradores o toca una palabra para marcar entrada y salida, mueve la ventana 9:16 sobre quien habla, corrige el subtítulo y aprueba. Los cortes aprobados salen en MP4 1080×1920 con subtítulo incrustado, en un ZIP con .srt, .vtt, .edl y .csv.

## Qué no es

No publica en YouTube, TikTok ni Instagram, no descarga videos de terceros, no promete ni puntúa "viralidad" y no sigue automáticamente a quien habla.

## Inicio rápido

```bash
git clone https://github.com/edsoncantuaria/falvi.git falvi && cd falvi
cp .env.example .env
docker compose up --build
```

Abra http://localhost:8787 y cree una cuenta. El servidor muestra:

```
Falvi em http://localhost:8787 (porta 8787)
```

Si el puerto 8787 está ocupado: `FALVI_PORT=8797 docker compose up` y ajuste `APP_URL`.

## Línea de comandos

La CLI genera los clips a partir de un CSV de cortes (el mismo que exporta la app), con el mismo camino de ffmpeg del servidor:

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

Cada corte produce `lote/C01.mp4`, `lote/C01.srt` y `lote/C01.vtt`. Un cuadro del resultado, hecho con una foto con licencia ([créditos](web/public/demo/CREDITOS.md)):

<p align="center"><img src="docs/screenshots/clip.png" width="270" alt="Clip 9:16 con subtítulo incrustado"></p>

## Migrar desde Snipa

El producto se llamó Snipa hasta diciembre de 2026. Una instalación con los nombres antiguos necesita, una sola vez: copiar el volumen `snipa-data` a `falvi-data`, renombrar `snipa.db` a `falvi.db` dentro de él y cambiar `SNIPA_PORT` por `FALVI_PORT`. Todas las personas cierran sesión una vez, porque la cookie ahora es `falvi_session`.

## Funciones

- Mesa de revisión con onda, palabras, silencios y corchetes de entrada y salida; teclado y táctil.
- Tres estilos de subtítulo, 30 o 60 fps, audio nivelado a -14 LUFS.
- Generación por lote con progreso por clip y reintento.
- Cancela el video en proceso (no se cobra nada) o el lote en marcha y retoma solo los clips que faltan.
- Revoca el enlace público de revisión cuando quiera; el pedido se puede cancelar antes de acreditar minutos; el reembolso en el proveedor devuelve los minutos.
- Enlace público de revisión (7 días): el cliente aprueba o rechaza sin cuenta.
- Equipo con roles (dueña, editor, revisor) limitado por cliente.
- Paquetes de minutos por Pix o tarjeta, 2–12 cuotas, o una parte ahora y el resto en 30 días, con recibo.
- Ayuda opcional de un modelo de lenguaje (OpenRouter) para elegir y titular fragmentos, con modelo de respaldo; sin clave vale la puntuación local.

## Qué valida

| Regla                                                                   | Prueba                                    |
| ----------------------------------------------------------------------- | ----------------------------------------- |
| Plan, forma de pago, 2–12 cuotas, entrada de 30/50/70%                  | [billing.test.ts](test/billing.test.ts)   |
| Los minutos solo entran tras un webhook firmado                         | [billing.test.ts](test/billing.test.ts)   |
| Correo, reglas de contraseña, enlace de un solo uso, límite de intentos | [auth.test.ts](test/auth.test.ts)         |
| Roles y visibilidad por cliente; nadie lee otro espacio                 | [pipeline.test.ts](test/pipeline.test.ts) |
| Corte de 5–90 s, dentro del video y sin solaparse                       | [shared.test.ts](test/shared.test.ts)     |
| Salida SRT, VTT, ASS, EDL y CSV                                         | [captions.test.ts](test/captions.test.ts) |
| Las sugerencias empiezan y terminan en límites de habla                 | [suggest.test.ts](test/suggest.test.ts)   |
| La CLI rechaza un CSV inválido y genera un clip 1080×1920               | [cli.test.ts](test/cli.test.ts)           |

## Pantallas

| Mesa de revisión                                         | Lote 9:16                                         |
| -------------------------------------------------------- | ------------------------------------------------- |
| ![Mesa de revisión](docs/screenshots/bancada.png)        | ![Lote 9:16](docs/screenshots/lote.png)           |
| Minutos, equipo y recibos                                | Página de inicio                                  |
| ![Minutos, equipo y recibos](docs/screenshots/conta.png) | ![Página de inicio](docs/screenshots/landing.png) |

<p align="center"><img src="docs/screenshots/bancada-mobile.png" width="260" alt="Mesa de revisión en el móvil"><br>Mesa de revisión en el móvil</p>

## Configuración

Todo son variables de entorno (un proveedor de pago elegido sin sus claves detiene el servidor al arrancar, y un `APP_URL` con `https://` activa la cookie de sesión `Secure` por defecto); la lista comentada está en [.env.example](.env.example).

| Función        | Variables                                                       | Sin ellas                                                   |
| -------------- | --------------------------------------------------------------- | ----------------------------------------------------------- |
| Transcripción  | `TRANSCRIBE_BASE_URL`, `TRANSCRIBE_API_KEY`, `TRANSCRIBE_MODEL` | solo procesa videos subidos con .srt/.vtt                   |
| Correo         | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | recuperación de contraseña e invitaciones fallan a la vista |
| Pagos          | `PAYMENT_PROVIDER` y las claves del proveedor                   | la compra avisa que el pago no está configurado             |
| Títulos con IA | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`                        | puntuación local                                            |

La transcripción funciona con cualquier servicio que implemente `POST /audio/transcriptions` con tiempos por palabra.

## Despliegue

1. Servidor Linux con Docker. Clone y cree `.env` con `APP_URL=https://su.dominio`, `COOKIE_SECURE=1` y `TRUST_PROXY=1`.
2. `docker compose up -d --build`. Los datos quedan en el volumen `falvi-data`.
3. Ponga delante un proxy inverso con HTTPS que envíe `CF-Connecting-IP` o agregue `X-Forwarded-For` y acepte subidas de hasta 4 GB. Con `TRUST_PROXY=1` no exponga el puerto 8787 directamente.
4. Registre el webhook en el proveedor de pagos: `https://su.dominio/api/webhooks/mercadopago` (tema pagos) o `https://su.dominio/api/webhooks/stripe` (eventos `checkout.session.*` y `charge.refunded`), y guarde el secreto en la variable correspondiente.
5. Haga copia de seguridad del volumen.

Un solo proceso: la cola y el límite de intentos viven en memoria.

## Ejecutar desde el código

Node 24 o superior y `ffmpeg` en el PATH (probado con Node 24.22 y ffmpeg 8.0.1).

```bash
npm ci
npm run build
npm start          # http://localhost:8787
npm run dev        # servidor y Vite con recarga
```

## Cómo probar

Las pruebas usan dobles de pago, correo y transcripción, sin red ni secretos. La CI ejecuta estos comandos:

```bash
npm run check
npm test
npx playwright install chromium   # una vez
npm run test:e2e
```

## Tiempo y costo

Medido aquí, no es un benchmark: un clip de 35 s desde un video 1080p tardó unos 4 s en un AMD Ryzen 5 5500 (ffmpeg 8.0.1). El costo en dinero es el del proveedor de transcripción y, si se activa, el del modelo de lenguaje.

## Decisiones

`server/` (Hono, SQLite, ffmpeg), `web/` (Vue 3), `shared/`, `cli/`, `test/` y `e2e/`. Motivos en [docs/decisions.md](docs/decisions.md).

## Problemas comunes

- Aviso de transcripción al iniciar: no hay servicio configurado.
- Subtítulo distinto de la vista previa: instale `fonts-liberation` (la imagen Docker ya la incluye).
- Error en el correo de recuperación: revise `SMTP_HOST` y `SMTP_FROM`.

## Hoja de ruta

- [x] Subida, transcripción, cortes sugeridos, revisión, lote, cobro, equipo, enlace de revisión
- [x] Interfaz, mensajes de la API y correos en inglés, portugués y español
- [ ] Tema oscuro
- [ ] Migraciones versionadas
- [ ] Registro de actividad por persona
- [ ] Seguimiento automático de quien habla

## Contribución y licencia

[CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [CHANGELOG.md](CHANGELOG.md) · [MIT](LICENSE). Las fotos de demostración tienen su propia licencia ([créditos](web/public/demo/CREDITOS.md)). Los videos quedan en su servidor; el audio va al proveedor de transcripción que configure y fragmentos a OpenRouter si está activado.

<p align="center"><a href="https://edsondev.com.br">Edson Cantuaria</a> · <a href="#readme-top">↑</a></p>
