# Guardians and invites (UC-GH-30 .. UC-GH-35)

Source: `docs/cuenta-familiar.md`, `platform/identity.js` (`_renderFamily`, `_inviteCard`, `inviteMessage`), `platform/firestore.js` (`MAX_GUARDIANS = 6`, `INVITE_DAYS = 30`), `firestore.rules`.

Roles: `owner` (everything), `edit` (play, create children), `view` (read progress only).

## UC-GH-30 Invite a guardian

- **Actor:** Owner. **Preconditions:** signed in, fewer than 6 guardians plus pending invites.
- **Main flow:** family section > enter the guest's email and role (`edit` or `view`) > invite created with a 30 day expiry > the app offers a ready message to copy and send.
- **Error flows:** limit of 6 reached (`max`), invalid email, invite to self.
- **Acceptance criteria:** the invite only holds the owner's nickname, never the email of the owner.
- **Tests:** `tests/front/family.test.mjs`, `tests/back/rules.test.mjs`.

## UC-GH-31 Accept an invite

- **Actor:** Invited adult. **Main flow:** signs in with the invited Google email > sees the pending invite > accepts > a membership is created; the children of the owner appear in the picker.
- **Error flows:** expired invite (after 30 days), invite for another email, already accepted.
- **Tests:** `tests/front/family.test.mjs`.

## UC-GH-32 Play as a guardian

- **Main flow:** role `edit` plays with the owner's children and stores stats under the owner; role `view` can only read progress. Data is not copied to the guardian account.
- **Tests:** `tests/back/rules.test.mjs`.

## UC-GH-33 Revoke a guardian or cancel an invite

- **Actor:** Owner. **Main flow:** remove from the list; access ends at once.
- **Tests:** `tests/front/family.test.mjs`.

## UC-GH-34 Leave a family

- **Actor:** Guardian. **Main flow:** leave from the memberships list; the owner's children disappear from the picker.
- **Tests:** `tests/front/family.test.mjs`.
