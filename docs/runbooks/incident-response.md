# Incident response (SEC-DATA-07, SEC-OPS-04)

Applies to any suspected leak, unauthorised access, data loss or abuse of Games Hub, including data of minors.

## 1. Detect and classify (first hour)
- Sources: user report via `SECURITY.md`, Firebase/Neon/Vercel alerts, unusual lockout or 429 rates, CI secret scan.
- Severity: S1 personal data exposed or accounts taken over; S2 service abuse or data integrity issue; S3 no data impact.

## 2. Contain
- Revoke and rotate any exposed secret (Firebase service keys, Neon connection strings, `gh` tokens). Never paste secrets in chats, issues or argv.
- Deploy hardened Firestore rules or disable the affected feature (feature flag) before investigating further.
- Preserve evidence: Firebase audit logs, Hosting release history, git history. Do not delete anything yet.

## 3. Decide (owner)
- The owner decides severity, public wording and whether to notify. One person decides; write the decision with date and reason in the incident note.

## 4. Notify
- Personal data breach likely to risk people's rights: notify the Spanish data authority (AEPD) within **72 hours** of becoming aware. Notify affected guardians without undue delay when risk is high.
- Record every breach, even if not notified: facts, effects, measures.

## 5. Recover and learn
- Fix by a new migration or rules change (applied migrations are immutable), add a regression test, update `docs/audit-2026-12.md` with the finding and due date.
- Short post-mortem within 7 days: cause, timeline, what detection would have caught it earlier.
