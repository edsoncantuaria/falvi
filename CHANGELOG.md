# Changelog

## Unreleased

- Renamed from Decupa to Falvi: new blue cutting-mat identity, black monitor and blade-orange action, new cyan / yellow / magenta status trio, new landing built around the cutting bench.
- Status is shown with an icon besides the color; the landing bench uses the full width; master ruler labels are readable on phones.
- Renamed internals: `cli/falvi.ts`, `FALVI_PORT`, `falvi.db`, the `falvi_session` cookie and the `falvi-data` Compose volume. Existing installs: rename `decupa.db` to `falvi.db` inside the data directory (the old cookie simply asks for a new sign-in).

## 1.0.0

- On phones the content scrolls between the header and the master ruler, so neither the ruler nor the decision bar covers it.
- Review bench rows use the full width for the longest sentence and keep natural word spacing.
- Upload, silence detection, transcription (or imported .srt/.vtt) and suggested cuts.
- Review bench: sentences on a time scale with waveform, words, silences, in/out brackets and 9:16 framing.
- Batch render (1080×1920, burned-in captions) with ZIP, SRT, VTT, EDL and CSV export.
- Accounts, password recovery, team roles, public review link, minute packs with receipts.
- Command line renderer and Docker Compose setup.
