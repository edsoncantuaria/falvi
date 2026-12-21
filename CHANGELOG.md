# Changelog

## Unreleased

- Renamed from Snipa to Falvi (the earlier name was too close to a crowded "snip" family of tools). Internals follow: `cli/falvi.ts`, `FALVI_PORT`, `falvi.db`, the `falvi_session` cookie and the `falvi-data` Compose volume. Existing installs: see "Migrating from Snipa" in the README.
- New identity: warm concrete field, black monitor, ultraviolet as the cut color; Onest and Martian Mono bundled locally. Collapsible sidebar navigation (tab bar on phones) with Lucide icons; no counters in navigation.
- New landing with an interactive proof that runs the server's real suggestion rule on a labelled example excerpt (pause threshold, suggested cuts, sliding 9:16 window, word-by-word caption, batch).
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
