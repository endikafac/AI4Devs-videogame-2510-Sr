# Spec 05: Course to age-band table (proposal, decision D1)

Status: proposal for review, 2026-12-19. Nothing consumes it yet.

## Why
Games Hub chooses content by age band (`platform/agelevel.js`: `b56, b78, b910, b1112, b13, adult`). Jakin-mina is organised by course (folders `1`..`6` for primary, `e1`..`e4` for ESO, `b1`, `b2` for Bachillerato). One table translates between them so that a child sees the same level on both sites. It decides what each child is offered, so it needs the owner's approval.

## Proposal
Rule: the band is where the course starts; the existing adaptive logic can raise or lower the level inside `min`..`max`. Starting a little below the typical age is deliberate (a first success matters more than a challenge).

| Course | Typical age | Start band | Min | Max |
| --- | --- | --- | --- | --- |
| 1 primaria | 6-7 | b56 | b56 | b78 |
| 2 primaria | 7-8 | b78 | b56 | b78 |
| 3 primaria | 8-9 | b78 | b78 | b910 |
| 4 primaria | 9-10 | b910 | b78 | b910 |
| 5 primaria | 10-11 | b910 | b910 | b1112 |
| 6 primaria | 11-12 | b1112 | b910 | b1112 |
| 1 ESO | 12-13 | b1112 | b1112 | b13 |
| 2 ESO | 13-14 | b13 | b1112 | b13 |
| 3 ESO | 14-15 | b13 | b13 | b13 |
| 4 ESO | 15-16 | b13 | b13 | b13 |
| 1 Bachillerato | 16-17 | b13 | b13 | adult |
| 2 Bachillerato | 17-18 | b13 | b13 | adult |

Notes:
- Games Hub has no band between `b13` and `adult` for secondary school, so 2 ESO to 4 ESO all start at `b13`. If finer steps are wanted for maths and programming in ESO, add bands per game, not globally.
- A course sets the default; a child's own profile age (asked once by `AgeLevel`) wins when both exist.
- Special needs and gifted children: the guardian can move the band by hand in the profile; this is a presentation choice, not a label.

## Format when it is implemented
One JSON file with the table, versioned (`"v": 1`), read by both sites; Jakin-mina gets a copy by an export script (as with Ortografia), validated by a unit test that every band id exists in `AgeLevel.BANDS`.

## Decision needed
Approve or change the table above, in particular: 3 primaria start (b78 or b910), 6 primaria and 1 ESO start (b1112), and whether ESO needs finer bands.
