# Changelog

## Unreleased

- Interface, API messages and e-mails in English (default), Brazilian Portuguese and Spanish, with an EN / PT / ES switch on the public pages and in the account menu. The choice is kept in the `falvi_lang` cookie; API errors now also carry a stable `key`.
- The test-payment notice follows the app language and also covers Mercado Pago `TEST-` tokens, with its test card and holder names.
- Light slate-gray identity with a deep petrol-blue accent, Red Hat Display and Red Hat Text bundled locally, Radix Icons. The sidebar and phone tab bar give way to a two-line top bar; account lives in the avatar menu.
- New landing built around a cut sheet: numbered suggested cuts with timecodes next to a single 9:16 frame.
- Test-mode payments (Stripe `sk_test` keys) show a notice with the test cards, in Portuguese, English or Spanish, before leaving for checkout.
- Behind a trusted proxy the rate limit keys on `CF-Connecting-IP`, then `X-Forwarded-For`. A lost connection shows a retry notice without signing out, and a repeated read cancels the older one.
- The demo photo under CC BY-SA was replaced by a Pexels one.
- Renamed from Snipa to Falvi (the earlier name was too close to a crowded "snip" family of tools). Internals follow: `cli/falvi.ts`, `FALVI_PORT`, `falvi.db`, the `falvi_session` cookie and the `falvi-data` Compose volume. Existing installs: see "Migrating from Snipa" in the README.
- Cancel a video that is processing (nothing is charged) or a running batch and resume only the missing clips; revoke the public review link; cancel an open order before any minute is credited; a signed refund webhook takes the minutes back and marks the receipt.
- Drag-and-drop for video and subtitle files, own tooltip, own slider, status filter with removable chips on the video list.
- Production configuration fails loudly when a payment provider is selected without its keys; the session cookie is `Secure` by default when `APP_URL` is https.
- Reloading `/app/lote` now restores the batch state and the review-link state once the open video is back.

## 1.0.0

- On phones the content scrolls between the header and the master ruler, so neither the ruler nor the decision bar covers it.
- Review bench rows use the full width for the longest sentence and keep natural word spacing.
- Upload, silence detection, transcription (or imported .srt/.vtt) and suggested cuts.
- Review bench: sentences on a time scale with waveform, words, silences, in/out brackets and 9:16 framing.
- Batch render (1080×1920, burned-in captions) with ZIP, SRT, VTT, EDL and CSV export.
- Accounts, password recovery, team roles, public review link, minute packs with receipts.
- Command line renderer and Docker Compose setup.
