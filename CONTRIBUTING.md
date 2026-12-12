# Contributing / Como contribuir

1. Node 24+ and `ffmpeg`. `npm ci`.
2. Create a branch; keep changes small. Commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`).
3. Before opening a pull request: `npm run format:check && npm run check && npm test && npm run test:e2e`.
4. A new rule needs a test. A new screen needs to pass the four widths in `e2e/telas.spec.ts`.
5. Never commit `.env`, keys, uploaded videos or personal data.

Production files stay under 300 lines, without `any` or `@ts-ignore`.
