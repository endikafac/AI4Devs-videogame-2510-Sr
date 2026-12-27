# Security: what is still pending (reviewed 2026-12-27)

Done in this pass: `firestore.rules` now bounds display names and nickname keys (UC-GH-662, `safeName` and the `nicknames/{key}` format, tested by `B-NICKFMT` in
`tests/back/rules.test.mjs`). The rule only rejects markup characters (`< > &` and the double quote) and control characters (tab, new line) in `username`, and a
nickname key outside 3 to 16 letters, digits, `_` or `-`; spaces, accents and apostrophes stay valid so existing names keep working. This covers the Firestore part of
UC-GH-527; the Postgres side (`db/gameshub/migrations`, `username` only has `char_length <= 40`) and the legacy `innerHTML` files are still open.

| Item | Why it is still open | Next step |
|---|---|---|
| S5, points computed on the server (O-03, UC-GH-532) | Points are reported by the client and the rules only bound each step (ceilings per call, budget per minute). A malicious guardian can loop bounded writes up to 1e9. Fixing it needs the attempts pipeline (spec 06) to be the only way to add points, which is a client and backend redesign, not a rule tweak. | Points only through `record_attempts`, plausibility bounds per game, App Check or Turnstile on write paths; then add the loop test for UC-GH-532. |
| UC-GH-511 and 512, PIN hash readable by guardians, 4 digits | The client verifies the PIN by reading the hash, and 10 Firestore parity suites read `players` with `select *`; revoking the column breaks them (tried 2026-12-22). | `verify_player_pin(pid, secret)` on the server, client change, then revoke the column and use 6 digits or a phrase. |
| CSP `style-src 'unsafe-inline'` (ADR 0006) | `style` attributes and `<style>` blocks in 10 pages still need it. `script-src` is already strict. | Move inline styles to files or classes, then drop `unsafe-inline` and enforce it with `tests/unit/csp-inline.test.mjs`. |
| DAST with ZAP (SEC-TEST-05) | Not run: it needs a deployed target and a long scan, and the EDR on the work laptop flags unsigned scanners. | Run the ZAP baseline against a preview deployment from CI or a clean machine; record the report here. |
| PG nickname charset (UC-GH-527) | The rule above protects Firestore only. | Add a `check` on `username` in a new migration (never edit an applied one) and a test in `tests/back-pg`. |
| Human security review (SEC-TEST-08) | Owner decision before opening to the public. | Owner. |
