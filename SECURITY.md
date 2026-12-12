# Security

Report vulnerabilities privately through GitHub's _Report a vulnerability_ button on this repository. Do not open a public issue. Include steps to reproduce; you will get an answer within 7 days.

What the project does today:

- Passwords hashed with scrypt; session, reset, invite and review tokens stored only as SHA-256 hashes.
- HttpOnly, SameSite=Lax cookie (`Secure` with `COOKIE_SECURE=1`); same-origin check on writes.
- Every project route checks workspace, role and client.
- Payment webhooks require a valid provider signature.
- Sliding-window rate limit per client address on authentication, invite, checkout, upload and review routes.
- Content-Security-Policy and other security headers on every response.
