# ADR 0004: Jakin-mina audio hosting

Status: accepted (2026-12-14). Related: ADR 0001, `docs/jakinmina-integration.md`.

## Context

Jakin-mina has about 16,600 mp3 files (about 5.9 GB) in 12 GitHub Pages repos, referenced by absolute `AUDIO_BASE` URLs. Four repos are near the 1 GB recommended limit: audio-5 904 MB, b1 733 MB, b2 714 MB, e4 681 MB.

## Decision

1. Audio stays on GitHub Pages, one `AUDIO_BASE` per course, and is never served by Games Hub hosting.
2. When a repo passes about 900 MB, split it or move all audio to one object store without egress fees (for example Cloudflare R2) and change only `AUDIO_BASE`.
3. Keep the md5 duplicate check before publishing audio.

## Consequences

- Games Hub deploys stay small and fast; its service worker does not need to cache audio.
- A move is a one-line change per course plus a copy job; no page code changes.
- Cross-origin audio keeps working offline only through Jakin-mina's own service worker.
