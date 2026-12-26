# Security policy

Games Hub is used by children and families. Please report vulnerabilities privately.

## How to report

- Use GitHub private vulnerability reporting: Security tab of this repository, "Report a vulnerability".
- Do not open a public issue and do not include personal data of real users in the report.
- Email: endika.fernandezcuesta@gmail.com (temporary personal address; replace with a dedicated security mailbox when one exists, and update `security.txt`).

## What to expect

- Acknowledgement within 7 days, a first assessment within 14 days.
- Fix priority by severity; issues touching children's data come first.
- Personal data breaches follow `docs/runbooks/incident-response.md` (72 hour notification rule).

## Scope

The hosted site, the Firestore rules, and the Postgres schema in `db/`. Out of scope: denial of service by volume, social engineering, third-party services (Firebase, Google, Neon).

## Supported versions

Only the current `main` deployment.
