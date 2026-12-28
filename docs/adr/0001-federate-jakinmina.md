# ADR 0001: Federate Jakin-mina, do not merge it

Status: accepted (2026-12-14)

## Context

Jakin-mina is a separate study site for children (Basque and Spanish content, reading, vocabulary, maths) with its
own repository, content pipeline and audio hosted on GitHub Pages. Games Hub is a games platform with accounts,
child profiles, progress and leaderboards on Firebase. Both serve the same children and families, and users have
asked for one login and one progress view. The two projects differ in content rules (Jakin-mina has strict
quality rules for texts, translations and audio), release rhythm and hosting.

## Options

1. Merge Jakin-mina into Games Hub (one repo, one site). One codebase, but mixes content pipelines, makes every
   content change a Games Hub release, and moves the large audio assets into Firebase Hosting.
2. Keep both fully separate. No work, but two logins and two progress views for the same child.
3. Federate (chosen): Jakin-mina stays its own site and repository; Games Hub offers an optional login, profile and
   progress layer that Jakin-mina can use, and mechanics are ported only when they are reusable.

## Decision

- Jakin-mina remains its own site and repository, with its own release process and content quality rules.
- Games Hub provides the shared, optional layer: Google login, child profiles, progress panel and, if wanted,
  leaderboard. Jakin-mina works fully without it (guests and offline stay first class).
- Only reusable mechanics are ported into Games Hub (for example spaced repetition, as in `repaso-EFC` and
  `platform/srs.js`), never whole subjects or content sets.
- Audio stays on GitHub Pages for now. Revisit if latency, cost or offline needs change. The Games Hub CSP is not
  widened for it until a Jakin-mina embed needs it.

## Consequences

- Positive: independent releases and content review, no big asset migration, smaller blast radius for mistakes,
  families still get one identity and one progress view where Jakin-mina opts in.
- Negative: two deploys and two test setups to keep healthy, some mechanics exist in two places until a shared
  package is worth the cost, and cross-site login needs a clear contract (the shared Firebase project and
  authorized domains).
- Follow-ups: define the progress contract (game id, stats document shape validated by `firestore.rules`) before the
  first integration; keep personal data out of Jakin-mina unless the user signs in; review this ADR if the two
  sites end up sharing most of their code.
