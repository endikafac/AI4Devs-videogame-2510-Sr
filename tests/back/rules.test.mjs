import assert from 'node:assert/strict';
import test, { before, after, beforeEach } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, addDoc, collection, deleteDoc, updateDoc, getDocs, serverTimestamp, query, where, writeBatch, Timestamp, deleteField } from 'firebase/firestore';

const rules = fs.readFileSync(process.env.RULES_FILE || path.resolve(import.meta.dirname, '../../firestore.rules'), 'utf8');
let env;
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-gameshub', firestore: { rules } }); });
after(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const anon = () => env.unauthenticatedContext().firestore();
const as = uid => env.authenticatedContext(uid).firestore();
const ev = (o = {}) => ({ ts: serverTimestamp(), type: 'visit', game: 'hub', lang: 'es', auth: false, first: true, ...o });
const user = (o = {}) => ({ username: 'Luna', xp: 0, totalPoints: 0, ...o });

// ---- analytics (AN-1, AN-2, AN-3) ----
test('B-EVENT: anyone can create a valid anonymous event', async () => {
  await assertSucceeds(addDoc(collection(anon(), 'analytics_events'), ev()));
  await assertSucceeds(addDoc(collection(as('u1'), 'analytics_events'), ev({ type: 'play', game: 'vocabMaster', lang: 'fr', auth: true })));
});

test('B-EVENT-FIELDS: events with extra, personal or malformed fields are rejected', async () => {
  const c = collection(anon(), 'analytics_events');
  await assertFails(addDoc(c, { ...ev(), uid: 'u1' }));
  await assertFails(addDoc(c, { ...ev(), email: 'a@b.c' }));
  await assertFails(addDoc(c, ev({ type: 'hack' })));
  await assertFails(addDoc(c, ev({ lang: 'xx' })));
  await assertFails(addDoc(c, ev({ game: 'x'.repeat(25) })));
  await assertFails(addDoc(c, ev({ auth: 'yes' })));
  await assertFails(addDoc(c, { ...ev(), ts: new Date('2020-01-01') }));
});

test('B-EVENT-READ: only admins can read analytics', async () => {
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'analytics_events/e1'), { type: 'visit', game: 'hub', lang: 'es', auth: false, first: true });
    await setDoc(doc(ctx.firestore(), 'admins/boss'), { ok: true });
  });
  await assertFails(getDoc(doc(anon(), 'analytics_events/e1')));
  await assertFails(getDoc(doc(as('u1'), 'analytics_events/e1')));
  await assertFails(getDocs(collection(as('u1'), 'analytics_events')));
  await assertSucceeds(getDoc(doc(as('boss'), 'analytics_events/e1')));
  await assertSucceeds(getDocs(collection(as('boss'), 'analytics_events')));
});

test('B-EVENT-IMMUTABLE: events cannot be updated or deleted, admins cannot be self-made', async () => {
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'analytics_events/e1'), { type: 'visit', game: 'hub', lang: 'es', auth: false, first: true });
    await setDoc(doc(ctx.firestore(), 'admins/boss'), { ok: true });
  });
  await assertFails(updateDoc(doc(as('boss'), 'analytics_events/e1'), { first: false }));
  await assertFails(deleteDoc(doc(as('boss'), 'analytics_events/e1')));
  await assertFails(setDoc(doc(as('u1'), 'admins/u1'), { ok: true }));
  await assertSucceeds(getDoc(doc(as('boss'), 'admins/boss')));
  await assertFails(getDoc(doc(as('u1'), 'admins/boss')));
});

// ---- users and children (SEC-1) ----
test('B-USERS: a user reads and writes only their own profile', async () => {
  await assertSucceeds(setDoc(doc(as('u1'), 'users/u1'), user()));
  await assertSucceeds(getDoc(doc(as('u1'), 'users/u1')));
  await assertFails(getDoc(doc(as('u2'), 'users/u1')));
  await assertFails(setDoc(doc(as('u2'), 'users/u1'), user()));
  await assertFails(getDoc(doc(anon(), 'users/u1')));
});

test('B-USERS: invalid profile data is rejected', async () => {
  await assertFails(setDoc(doc(as('u1'), 'users/u1'), user({ xp: -1 })));
  await assertFails(setDoc(doc(as('u1'), 'users/u1'), user({ username: 'x'.repeat(41) })));
});

test('B-USERS: child players and their stats are owner only', async () => {
  await assertSucceeds(setDoc(doc(as('u1'), 'users/u1/players/p1'), { username: 'Pipo', avatar: '🦊' }));
  await assertSucceeds(setDoc(doc(as('u1'), 'users/u1/players/p1/games/mathmaster'), { totalGames: 1 }));
  await assertFails(getDoc(doc(as('u2'), 'users/u1/players/p1')));
  await assertFails(getDoc(doc(as('u2'), 'users/u1/players/p1/games/mathmaster')));
  await assertFails(getDoc(doc(anon(), 'users/u1/players/p1')));
});

// ---- nicknames (SEC-2) ----
test('B-NICK: nicknames are unique, gettable but not listable, never overwritten', async () => {
  await assertSucceeds(setDoc(doc(as('u1'), 'nicknames/pipo'), { uid: 'u1', createdAt: 1 }));
  await assertSucceeds(getDoc(doc(as('u2'), 'nicknames/pipo')));
  await assertFails(getDocs(collection(as('u2'), 'nicknames')));
  await assertFails(setDoc(doc(as('u2'), 'nicknames/pipo'), { uid: 'u2', createdAt: 2 }));
  await assertFails(setDoc(doc(as('u2'), 'nicknames/luna'), { uid: 'u1', createdAt: 2 }));
  await assertFails(deleteDoc(doc(as('u2'), 'nicknames/pipo')));
  await assertSucceeds(deleteDoc(doc(as('u1'), 'nicknames/pipo')));
});

// UC-GH-662: nickname and display name format. Existing, ordinary names keep working.
test('B-NICKFMT: the nickname key and the display names are bounded and carry no markup', async () => {
  await assertSucceeds(setDoc(doc(as('u1'), 'nicknames/alex_2-b'), { uid: 'u1', createdAt: 1 }));
  await assertFails(setDoc(doc(as('u1'), 'nicknames/ab'), { uid: 'u1', createdAt: 1 }));
  await assertFails(setDoc(doc(as('u1'), 'nicknames/' + 'a'.repeat(17)), { uid: 'u1', createdAt: 1 }));
  await assertFails(setDoc(doc(as('u1'), 'nicknames/a<b>c'), { uid: 'u1', createdAt: 1 }));
  await assertSucceeds(setDoc(doc(as('u1'), 'users/u1/players/p1'), { username: 'María José O\'Neil.', avatar: '🦊' }));
  await assertFails(setDoc(doc(as('u1'), 'users/u1/players/p2'), { username: '<img src=x>', avatar: '🦊' }));
  await assertFails(setDoc(doc(as('u1'), 'users/u1/players/p3'), { username: 'a'.repeat(41), avatar: '🦊' }));
  await assertFails(setDoc(doc(as('u1'), 'users/u1/players/p4'), { username: 'line\nbreak', avatar: '🦊' }));
});

// ---- leaderboard (SEC-3) ----
test('B-LEADER: only the owner writes a score, adult or child id', async () => {
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'users/u1'), user({ totalPoints: 10 }));
    await setDoc(doc(ctx.firestore(), 'users/u1/players/abc123xyz'), { username: 'Pipo', xp: 0, totalPoints: 10 });
  });
  const s = { uid: 'u1', username: 'Luna', totalPoints: 10 };
  await assertSucceeds(setDoc(doc(as('u1'), 'leaderboard/mathmaster/scores/u1'), s));
  await assertSucceeds(setDoc(doc(as('u1'), 'leaderboard/mathmaster/scores/u1_abc123xyz'), s));
  await assertFails(setDoc(doc(as('u2'), 'leaderboard/mathmaster/scores/u1'), s));
  await assertFails(setDoc(doc(as('u1'), 'leaderboard/mathmaster/scores/u1'), { ...s, totalPoints: -5 }));
  await assertFails(setDoc(doc(as('u1'), 'leaderboard/mathmaster/scores/u1'), { ...s, uid: 'u2' }));
  await assertSucceeds(getDoc(doc(as('u2'), 'leaderboard/mathmaster/scores/u1')));
  await assertFails(getDoc(doc(anon(), 'leaderboard/mathmaster/scores/u1')));
});

test('B-DEFAULT: unknown collections are denied', async () => {
  await assertFails(setDoc(doc(as('u1'), 'secrets/x'), { a: 1 }));
  await assertFails(getDoc(doc(as('u1'), 'secrets/x')));
});

// Regression: a brand new adult saving nickname + consent (no xp yet) must work, in one transaction with the nickname claim.
test('B-CLAIM: first-time identity save (nickname + profile without xp) succeeds and a duplicate is refused', async () => {
  const db = as('u1');
  await assertSucceeds(db.runTransaction(async tx => {
    tx.set(doc(db, 'nicknames/endika'), { uid: 'u1', createdAt: new Date().toISOString() });
    tx.set(doc(db, 'users/u1'), { username: 'Endika', nicknameKey: 'endika', avatar: '🦊', photoURL: null,
      consent: { version: 1, at: new Date().toISOString(), guardian: true } }, { merge: true });
  }));
  await assertFails(setDoc(doc(as('u2'), 'users/u2'), { username: 'X', xp: 'lots' }));
  await assertFails(setDoc(doc(as('u2'), 'users/u2'), { username: 'X', totalPoints: -3 }));
});

// ---- family accounts (docs/cuenta-familiar.md) ----
const asMail = (uid, email, verified = true) => env.authenticatedContext(uid, { email, email_verified: verified }).firestore();
const DAY = 86400000;
const invite = (o = {}) => ({ ownerUid: 'own', ownerName: 'Luna', email: 'abuela@example.com', role: 'edit',
  createdAt: serverTimestamp(), expires: Timestamp.fromMillis(Date.now() + 30 * DAY), ...o });
async function seedOwner() {
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users/own'), user({ totalPoints: 100 }));
    await setDoc(doc(db, 'users/own/games/mathmaster'), { totalGames: 3 });
    await setDoc(doc(db, 'users/own/players/kid123abc'), { username: 'Pipo', xp: 0, totalPoints: 100 });
    await setDoc(doc(db, 'users/own/players/kid123abc/games/mathmaster'), { totalGames: 1 });
  });
}
async function seedInvite(id = 'own_0', o = {}) {
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'invites/' + id), { ...invite(), createdAt: new Date(), ...o });
  });
}
async function seedGuardian(uid, role) {
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, `users/own/guardians/${uid}`), { uid, email: uid + '@example.com', name: uid, role, since: new Date(), inviteId: 'x' });
    await setDoc(doc(db, `users/${uid}/memberships/own`), { ownerUid: 'own', ownerName: 'Luna', role, since: new Date() });
  });
}
const guardianDoc = (uid, email, role = 'edit', inviteId = 'own_0') =>
  ({ uid, email, name: 'Abuela', role, since: serverTimestamp(), inviteId });
const memberDoc = (role = 'edit') => ({ ownerUid: 'own', ownerName: 'Luna', role, since: serverTimestamp() });
async function accept(db, uid, email, role = 'edit') {
  const b = writeBatch(db);
  b.set(doc(db, `users/own/guardians/${uid}`), guardianDoc(uid, email, role));
  b.set(doc(db, `users/${uid}/memberships/own`), memberDoc(role));
  b.delete(doc(db, 'invites/own_0'));
  return b.commit();
}

test('B-FAM-INVITE: the owner creates an invitation; a third party cannot read, list or delete it', async () => {
  await seedOwner();
  await assertSucceeds(setDoc(doc(as('own'), 'invites/own_0'), invite()));
  await assertFails(getDoc(doc(as('other'), 'invites/own_0')));
  await assertFails(getDoc(doc(asMail('other', 'otro@example.com'), 'invites/own_0')));
  await assertFails(deleteDoc(doc(asMail('other', 'otro@example.com'), 'invites/own_0')));
  await assertFails(getDocs(query(collection(asMail('other', 'otro@example.com'), 'invites'), where('email', '==', 'abuela@example.com'))));
  await assertSucceeds(getDoc(doc(as('own'), 'invites/own_0')));
});

test('B-FAM-INVITE: invalid invitations are refused', async () => {
  await seedOwner();
  const d = as('own');
  await assertFails(setDoc(doc(d, 'invites/own_1'), invite({ ownerUid: 'someone' })));
  await assertFails(setDoc(doc(d, 'invites/own_2'), invite({ role: 'owner' })));
  await assertFails(setDoc(doc(d, 'invites/own_3'), invite({ email: 'Abuela@Example.com' })));
  await assertFails(setDoc(doc(d, 'invites/own_4'), invite({ email: 'no-es-un-mail' })));
  await assertFails(setDoc(doc(d, 'invites/own_5'), invite({ email: 'a'.repeat(250) + '@b.co' })));
  await assertFails(setDoc(doc(d, 'invites/own_6'), invite({ expires: Timestamp.fromMillis(Date.now() - DAY) })));
  await assertFails(setDoc(doc(d, 'invites/own_7'), invite({ expires: Timestamp.fromMillis(Date.now() + 90 * DAY) })));
  await assertFails(setDoc(doc(d, 'invites/own_8'), { ...invite(), extra: 1 }));
  await assertFails(setDoc(doc(d, 'invites/own_9'), invite({ ownerName: 'Otra persona' })));
  await assertFails(setDoc(doc(as('ghost'), 'invites/ghost_0'), invite({ ownerUid: 'ghost' })));
});

test('B-FAM-INVITE: only the owner overwrites a slot with a full valid invitation, never a partial update', async () => {
  await seedOwner(); await seedInvite();
  await assertFails(updateDoc(doc(as('own'), 'invites/own_0'), { role: 'view' }));
  await assertSucceeds(setDoc(doc(as('own'), 'invites/own_0'), invite({ role: 'view' })));
  await assertSucceeds(deleteDoc(doc(as('own'), 'invites/own_0')));
});

test('B-FAM-ACCEPT: the invited verified e-mail lists, accepts and becomes a guardian', async () => {
  await seedOwner(); await seedInvite();
  const g = asMail('gran', 'Abuela@Example.com');
  const q = await assertSucceeds(getDocs(query(collection(g, 'invites'), where('email', '==', 'abuela@example.com'))));
  assert.equal(q.size, 1);
  await assertSucceeds(accept(g, 'gran', 'abuela@example.com'));
  await assertSucceeds(getDoc(doc(g, 'users/gran/memberships/own')));
  await assertSucceeds(getDoc(doc(g, 'users/own/guardians/gran')));
});

test('B-FAM-ACCEPT: another e-mail, unverified e-mail, or expired invitation cannot accept', async () => {
  await seedOwner(); await seedInvite();
  await assertFails(accept(asMail('x', 'otro@example.com'), 'x', 'abuela@example.com'));
  await assertFails(accept(asMail('x', 'abuela@example.com', false), 'x', 'abuela@example.com'));
  await seedInvite('own_0', { expires: new Date(Date.now() - DAY) });
  await assertFails(accept(asMail('gran', 'abuela@example.com'), 'gran', 'abuela@example.com'));
});

test('B-FAM-ACCEPT: role must match the invitation, nobody creates a guardian for someone else or for free', async () => {
  await seedOwner(); await seedInvite('own_0', { role: 'view' });
  const g = asMail('gran', 'abuela@example.com');
  await assertFails(accept(g, 'gran', 'abuela@example.com', 'edit'));
  await assertFails(setDoc(doc(g, 'users/own/guardians/other'), guardianDoc('other', 'abuela@example.com', 'view')));
  await assertFails(setDoc(doc(as('own'), 'users/own/guardians/friend'), guardianDoc('friend', 'abuela@example.com', 'view')));
  await assertFails(setDoc(doc(g, 'users/own/guardians/gran'), { ...guardianDoc('gran', 'abuela@example.com', 'view'), inviteId: 'nope' }));
  await assertFails(setDoc(doc(g, 'users/own/guardians/gran'), { ...guardianDoc('gran', 'abuela@example.com', 'view'), extra: 1 }));
  await assertFails(setDoc(doc(g, 'users/gran/memberships/own'), memberDoc('view')));
  await assertSucceeds(accept(g, 'gran', 'abuela@example.com', 'view'));
});

test('B-FAM-EDIT: an edit guardian reads and writes players, not the owner profile, nor deletes a player', async () => {
  await seedOwner(); await seedGuardian('gran', 'edit');
  const g = as('gran');
  await assertSucceeds(getDoc(doc(g, 'users/own/players/kid123abc')));
  await assertSucceeds(getDocs(collection(g, 'users/own/players')));
  await assertSucceeds(getDoc(doc(g, 'users/own/players/kid123abc/games/mathmaster')));
  await assertSucceeds(setDoc(doc(g, 'users/own/players/kid123abc/games/mathmaster'), { totalGames: 2 }));
  await assertSucceeds(updateDoc(doc(g, 'users/own/players/kid123abc'), { xp: 5, totalPoints: 10 }));
  await assertSucceeds(setDoc(doc(g, 'users/own/players/newkid123'), { username: 'Nuevo', xp: 0, totalPoints: 0 }));
  await assertFails(deleteDoc(doc(g, 'users/own/players/kid123abc')));
  await assertFails(deleteDoc(doc(g, 'users/own/players/kid123abc/games/mathmaster')));
  await assertFails(getDoc(doc(g, 'users/own')));
  await assertFails(setDoc(doc(g, 'users/own'), user()));
  await assertFails(getDoc(doc(g, 'users/own/games/mathmaster')));
  await assertFails(setDoc(doc(g, 'users/own/games/mathmaster'), { totalGames: 99 }));
  await assertFails(setDoc(doc(g, 'users/own/guardians/gran'), guardianDoc('gran', 'gran@example.com')));
  await assertFails(setDoc(doc(g, 'users/own/guardians/pal'), guardianDoc('pal', 'pal@example.com')));
  await assertFails(updateDoc(doc(g, 'users/own/guardians/gran'), { role: 'edit' }));
  await assertSucceeds(deleteDoc(doc(as('own'), 'users/own/players/kid123abc')));
});

test('B-FAM-VIEW: a view guardian only reads', async () => {
  await seedOwner(); await seedGuardian('teacher', 'view');
  const g = as('teacher');
  await assertSucceeds(getDoc(doc(g, 'users/own/players/kid123abc')));
  await assertSucceeds(getDoc(doc(g, 'users/own/players/kid123abc/games/mathmaster')));
  await assertFails(setDoc(doc(g, 'users/own/players/kid123abc/games/mathmaster'), { totalGames: 2 }));
  await assertFails(updateDoc(doc(g, 'users/own/players/kid123abc'), { xp: 5 }));
  await assertFails(deleteDoc(doc(g, 'users/own/players/kid123abc')));
  await assertFails(getDoc(doc(g, 'users/own')));
});

test('B-FAM-REVOKE: removing the guardian cuts access at once; the guardian can also leave', async () => {
  await seedOwner(); await seedGuardian('gran', 'edit'); await seedGuardian('pal', 'view');
  await assertSucceeds(getDoc(doc(as('gran'), 'users/own/players/kid123abc')));
  await assertSucceeds(deleteDoc(doc(as('own'), 'users/own/guardians/gran')));
  await assertFails(getDoc(doc(as('gran'), 'users/own/players/kid123abc')));
  await assertFails(setDoc(doc(as('gran'), 'users/own/players/kid123abc/games/mathmaster'), { totalGames: 2 }));
  await assertFails(deleteDoc(doc(as('pal'), 'users/own/guardians/gran')));
  await assertSucceeds(deleteDoc(doc(as('pal'), 'users/own/guardians/pal')));
  await assertSucceeds(deleteDoc(doc(as('pal'), 'users/pal/memberships/own')));
  await assertFails(getDoc(doc(as('pal'), 'users/own/players/kid123abc')));
});

test('B-FAM-OTHER: a guardian of another family, or a stranger, has no access', async () => {
  await seedOwner(); await seedGuardian('gran', 'edit');
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'users/own2'), user());
    await setDoc(doc(ctx.firestore(), 'users/own2/players/kid999zzz'), { username: 'Otro', xp: 0, totalPoints: 0 });
  });
  await assertFails(getDoc(doc(as('gran'), 'users/own2/players/kid999zzz')));
  await assertFails(setDoc(doc(as('gran'), 'users/own2/players/kid999zzz'), { username: 'X', xp: 0, totalPoints: 0 }));
  await assertFails(getDoc(doc(as('stranger'), 'users/own/players/kid123abc')));
  await assertFails(getDocs(collection(as('stranger'), 'users/own/guardians')));
  await assertSucceeds(getDocs(collection(as('own'), 'users/own/guardians')));
  await assertSucceeds(getDocs(query(collection(as('gran'), 'users/own/guardians'), where('uid', '==', 'gran'))));
});

test('B-FAM-MEMBER: memberships are private, immutable and cannot be forged', async () => {
  await seedOwner(); await seedGuardian('gran', 'edit');
  await assertSucceeds(getDoc(doc(as('gran'), 'users/gran/memberships/own')));
  await assertFails(getDoc(doc(as('own'), 'users/gran/memberships/own')));
  await assertFails(updateDoc(doc(as('gran'), 'users/gran/memberships/own'), { role: 'view' }));
  await assertFails(setDoc(doc(as('forger'), 'users/forger/memberships/own'), memberDoc('edit')));
  await assertFails(setDoc(doc(as('own'), 'users/gran/memberships/own2'), memberDoc('edit')));
});

test('B-FAM-OWNER: the owner cannot forge guardians or memberships through the generic rule', async () => {
  await seedOwner();
  await assertFails(setDoc(doc(as('own'), 'users/own/guardians/fake'), guardianDoc('fake', 'f@example.com')));
  await assertFails(setDoc(doc(as('own'), 'users/own/memberships/own2'), memberDoc('edit')));
  await assertSucceeds(setDoc(doc(as('own'), 'users/own/games/snake'), { totalGames: 1 }));
});

test('B-FAM-LEADER: only an edit guardian writes a child score, under the owner uid', async () => {
  await seedOwner(); await seedGuardian('gran', 'edit'); await seedGuardian('teacher', 'view');
  const s = { uid: 'own', username: 'Pipo', totalPoints: 10 };
  const path = 'leaderboard/mathmaster/scores/own_kid123abc';
  await assertSucceeds(setDoc(doc(as('gran'), path), s));
  await assertFails(setDoc(doc(as('gran'), path), { ...s, uid: 'gran' }));
  await assertFails(setDoc(doc(as('gran'), 'leaderboard/mathmaster/scores/own'), s));
  await assertFails(setDoc(doc(as('gran'), path), { ...s, totalPoints: -1 }));
  await assertFails(setDoc(doc(as('teacher'), path), s));
  await assertFails(setDoc(doc(as('stranger'), path), s));
  await assertFails(deleteDoc(doc(as('gran'), path)));
  await assertSucceeds(deleteDoc(doc(as('own'), path)));
});

test('B-FAM-REPLAY: accepting without consuming the invitation is refused (no replay after a revocation)', async () => {
  await seedOwner(); await seedInvite();
  const g = asMail('gran', 'abuela@example.com');
  const b = writeBatch(g);
  b.set(doc(g, 'users/own/guardians/gran'), guardianDoc('gran', 'abuela@example.com'));
  b.set(doc(g, 'users/gran/memberships/own'), memberDoc());
  await assertFails(b.commit());
  await assertSucceeds(accept(g, 'gran', 'abuela@example.com'));
});

// ---- privacy between adults and children, and the profile PIN (docs/cuenta-familiar.md) ----
const PIN = (o = {}) => ({ v: 1, alg: 'PBKDF2-SHA256', iter: 100000, salt: 'c2FsdHNhbHRzYWx0c2FsdA==', hash: 'aGFzaGhhc2hoYXNoaGFzaGhhc2hoYXNoaGFzaGhhc2g=', ...o });
async function seedAdults() {
  await seedOwner();
  await seedGuardian('gran', 'edit');
  await seedGuardian('pal', 'edit');
  await seedGuardian('teacher', 'view');
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    // The adult data of the guardians themselves (own account, own game stats, own children)
    await setDoc(doc(db, 'users/gran'), user({ username: 'Abuela' }));
    await setDoc(doc(db, 'users/gran/games/mathmaster'), { totalGames: 7 });
    await setDoc(doc(db, 'users/gran/players/grankid01'), { username: 'Nieto', xp: 0, totalPoints: 0 });
    await setDoc(doc(db, 'users/pal'), user({ username: 'Papa' }));
    await setDoc(doc(db, 'users/pal/games/mathmaster'), { totalGames: 9 });
  });
}

test('B-PRIV-READ: guardians (edit and view) read the children players and their progress', async () => {
  await seedAdults();
  for (const uid of ['gran', 'teacher']) {
    const g = as(uid);
    const list = await assertSucceeds(getDocs(collection(g, 'users/own/players')));
    assert.equal(list.size, 1);
    await assertSucceeds(getDoc(doc(g, 'users/own/players/kid123abc')));
    await assertSucceeds(getDocs(collection(g, 'users/own/players/kid123abc/games')));
    await assertSucceeds(getDoc(doc(g, 'users/own/players/kid123abc/games/mathmaster')));
  }
});

test('B-PRIV-OWNER: a guardian never reads the owner own adult data', async () => {
  await seedAdults();
  for (const uid of ['gran', 'teacher']) {
    const g = as(uid);
    await assertFails(getDoc(doc(g, 'users/own')));
    await assertFails(getDoc(doc(g, 'users/own/games/mathmaster')));
    await assertFails(getDocs(collection(g, 'users/own/games')));
    await assertFails(getDocs(collection(g, 'users/own/memberships')));
    await assertFails(getDocs(collection(g, 'users/own/settings')));
    await assertFails(getDoc(doc(g, 'users/own/memberships/gran')));
    await assertFails(getDocs(collection(g, 'users/own/guardians')));
    await assertFails(getDocs(query(collection(g, 'users/own/guardians'), where('role', '==', 'edit'))));
  }
});

test('B-PRIV-GUARDIAN: a guardian never reads another guardian (profile, stats, membership, guardian doc)', async () => {
  await seedAdults();
  const g = as('gran');
  await assertFails(getDoc(doc(g, 'users/pal')));
  await assertFails(getDoc(doc(g, 'users/pal/games/mathmaster')));
  await assertFails(getDocs(collection(g, 'users/pal/games')));
  await assertFails(getDoc(doc(g, 'users/pal/memberships/own')));
  await assertFails(getDocs(collection(g, 'users/pal/memberships')));
  await assertFails(getDoc(doc(g, 'users/own/guardians/pal')));
  await assertFails(getDocs(query(collection(g, 'users/own/guardians'), where('uid', '==', 'pal'))));
  await assertFails(getDoc(doc(g, 'users/teacher')));
  // nobody writes into another guardian account
  await assertFails(setDoc(doc(g, 'users/pal/games/mathmaster'), { totalGames: 1 }));
  await assertFails(setDoc(doc(g, 'users/pal'), user()));
  await assertFails(deleteDoc(doc(g, 'users/own/guardians/pal')));
  // the owner does not read a guardian adult account either
  await assertFails(getDoc(doc(as('own'), 'users/gran')));
  await assertFails(getDoc(doc(as('own'), 'users/gran/games/mathmaster')));
  await assertFails(getDoc(doc(as('own'), 'users/gran/memberships/own')));
  // a guardian reads their own account and their own guardian doc
  await assertSucceeds(getDoc(doc(g, 'users/gran')));
  await assertSucceeds(getDoc(doc(g, 'users/gran/games/mathmaster')));
  await assertSucceeds(getDoc(doc(g, 'users/own/guardians/gran')));
});

test('B-PRIV-VIEW: a view guardian cannot write anything, PIN included', async () => {
  await seedAdults();
  const g = as('teacher');
  await assertFails(setDoc(doc(g, 'users/own/players/kid123abc/games/mathmaster'), { totalGames: 5 }));
  await assertFails(updateDoc(doc(g, 'users/own/players/kid123abc'), { xp: 1 }));
  await assertFails(updateDoc(doc(g, 'users/own/players/kid123abc'), { pin: PIN() }));
  await assertFails(setDoc(doc(g, 'users/own/players/newkid123'), { username: 'X', xp: 0, totalPoints: 0 }));
  await assertFails(deleteDoc(doc(g, 'users/own/players/kid123abc')));
});

test('B-PRIV-PIN: the PIN hash is writable only by the owner and edit guardians, and only as a well formed hash record', async () => {
  await seedAdults();
  const kid = 'users/own/players/kid123abc';
  await assertSucceeds(updateDoc(doc(as('own'), kid), { pin: PIN() }));
  await assertSucceeds(updateDoc(doc(as('gran'), kid), { pin: PIN({ salt: 'b3RoZXJzYWx0b3RoZXJzYWx0' }) }));
  await assertSucceeds(updateDoc(doc(as('gran'), kid), { pin: deleteField() }));
  await assertSucceeds(updateDoc(doc(as('own'), kid), { pin: PIN() }));
  await assertFails(updateDoc(doc(as('teacher'), kid), { pin: PIN() }));
  await assertFails(updateDoc(doc(as('teacher'), kid), { pin: deleteField() }));
  await assertFails(updateDoc(doc(as('stranger'), kid), { pin: PIN() }));
  await assertFails(updateDoc(doc(as('stranger'), kid), { pin: deleteField() }));
  await assertFails(updateDoc(doc(anon(), kid), { pin: PIN() }));
  // never a raw PIN or a malformed record
  const bad = ['1234', 1234, { pin: '1234' }, PIN({ hash: 'short' }), PIN({ salt: 'x' }), PIN({ iter: 5 }), PIN({ iter: 10000000 }), PIN({ iter: 1.5 }),
    PIN({ alg: 'plain' }), PIN({ v: 2 }), { ...PIN(), extra: 'x' }, { v: 1, alg: 'PBKDF2-SHA256', iter: 100000, salt: PIN().salt }, PIN({ hash: 'h'.repeat(65) })];
  for (const p of bad) {
    await assertFails(updateDoc(doc(as('own'), kid), { pin: p }));
    await assertFails(updateDoc(doc(as('gran'), kid), { pin: p }));
  }
  // stats updates by a guardian keep the PIN untouched
  await assertSucceeds(updateDoc(doc(as('gran'), kid), { xp: 5, totalPoints: 10 }));
  const snap = await assertSucceeds(getDoc(doc(as('own'), kid)));
  assert.equal(snap.data().pin.alg, 'PBKDF2-SHA256');
  assert.equal(snap.data().xp, 5);
});

test('B-READING: readingSupport is a plain boolean, written by the owner and edit guardians only (UC-GH-330, 342, 343)', async () => {
  await seedAdults();
  const kid = 'users/own/players/kid123abc';
  await assertSucceeds(updateDoc(doc(as('own'), kid), { readingSupport: true }));
  await assertSucceeds(updateDoc(doc(as('own'), kid), { readingSupport: false }));
  await assertSucceeds(updateDoc(doc(as('gran'), kid), { readingSupport: true }));
  await assertSucceeds(updateDoc(doc(as('gran'), kid), { readingSupport: deleteField() }));
  // only a boolean: no string, number, list, map, null
  for (const v of ['true', 'yes', 1, 0, ['x'], { on: true }, null]) {
    await assertFails(updateDoc(doc(as('own'), kid), { readingSupport: v }));
    await assertFails(updateDoc(doc(as('gran'), kid), { readingSupport: v }));
  }
  // a guardian with view rights, another family and a signed-out visitor cannot set it
  await assertFails(updateDoc(doc(as('teacher'), kid), { readingSupport: true }));
  await assertFails(updateDoc(doc(as('teacher'), kid), { readingSupport: deleteField() }));
  await assertFails(updateDoc(doc(as('stranger'), kid), { readingSupport: true }));
  await assertFails(updateDoc(doc(anon(), kid), { readingSupport: true }));
  // no diagnosis style siblings: unknown keys stay refused
  await assertFails(updateDoc(doc(as('own'), kid), { dyslexia: true }));
  await assertFails(updateDoc(doc(as('own'), kid), { readingSupport: true, diagnosis: 'x' }));
  // creating a child with the flag follows the same rule
  await assertSucceeds(setDoc(doc(as('own'), 'users/own/players/kid777abc'), { username: 'Sol', xp: 0, totalPoints: 0, readingSupport: true }));
  await assertFails(setDoc(doc(as('own'), 'users/own/players/kid666abc'), { username: 'Sol', xp: 0, totalPoints: 0, readingSupport: 'true' }));
  // read: owner and guardians (any role) see it, a stranger does not
  await assertSucceeds(updateDoc(doc(as('own'), kid), { readingSupport: true }));
  assert.equal((await assertSucceeds(getDoc(doc(as('own'), kid)))).data().readingSupport, true);
  assert.equal((await assertSucceeds(getDoc(doc(as('teacher'), kid)))).data().readingSupport, true);
  await assertFails(getDoc(doc(as('stranger'), kid)));
  // stats updates keep it untouched, and it does not weaken the other rules
  await assertSucceeds(updateDoc(doc(as('gran'), kid), { xp: 7, totalPoints: 9 }));
  assert.equal((await assertSucceeds(getDoc(doc(as('own'), kid)))).data().readingSupport, true);
  await assertFails(updateDoc(doc(as('own'), kid), { readingSupport: true, xp: -1 }));
});

test('B-INTERESTS: only ids of the fixed list, at most 5, no repeats, written by the owner and edit guardians only', async () => {
  await seedAdults();
  const kid = 'users/own/players/kid123abc';
  const ALL = ['dinosaurs', 'space', 'sports', 'animals', 'videogames', 'pirates', 'robots', 'magic', 'music', 'cooking', 'vehicles', 'nature', 'mystery', 'superheroes'];
  await assertSucceeds(updateDoc(doc(as('own'), kid), { interests: ['dinosaurs'] }));
  await assertSucceeds(updateDoc(doc(as('own'), kid), { interests: ALL.slice(0, 5) }));
  await assertSucceeds(updateDoc(doc(as('gran'), kid), { interests: ['space', 'music'] }));
  await assertSucceeds(updateDoc(doc(as('gran'), kid), { interests: [] }));
  await assertSucceeds(updateDoc(doc(as('gran'), kid), { interests: deleteField() }));
  for (const id of ALL) await assertSucceeds(updateDoc(doc(as('own'), kid), { interests: [id] }));
  // not allowed values
  const bad = [ALL.slice(0, 6), ALL, ['dinosaurs', 'dinosaurs'], ['football'], ['Dinosaurs'], ['dinosaurs', 'x'], [1], [null], ['dinosaurs', { a: 1 }],
    'dinosaurs', 5, { 0: 'dinosaurs' }, true, ['<script>']];
  for (const v of bad) {
    await assertFails(updateDoc(doc(as('own'), kid), { interests: v }));
    await assertFails(updateDoc(doc(as('gran'), kid), { interests: v }));
  }
  // nobody else writes them
  await assertFails(updateDoc(doc(as('teacher'), kid), { interests: ['space'] }));
  await assertFails(updateDoc(doc(as('teacher'), kid), { interests: deleteField() }));
  await assertFails(updateDoc(doc(as('stranger'), kid), { interests: ['space'] }));
  await assertFails(updateDoc(doc(anon(), kid), { interests: ['space'] }));
  // creating a player with interests follows the same rule, and the PIN keeps working next to them
  await assertSucceeds(setDoc(doc(as('own'), 'users/own/players/kid999abc'), { username: 'Sol', xp: 0, totalPoints: 0, interests: ['robots', 'music'] }));
  await assertFails(setDoc(doc(as('own'), 'users/own/players/kid888abc'), { username: 'Sol', xp: 0, totalPoints: 0, interests: ['robots', 'robots'] }));
  await assertSucceeds(updateDoc(doc(as('own'), kid), { interests: ['space'], pin: PIN() }));
  await assertFails(updateDoc(doc(as('own'), kid), { interests: ['space', 'x'], pin: PIN() }));
  // guardians (also view) read them, a stranger does not
  await assertSucceeds(getDoc(doc(as('teacher'), kid)));
  await assertFails(getDoc(doc(as('stranger'), kid)));
  const snap = await assertSucceeds(getDoc(doc(as('own'), kid)));
  assert.deepEqual(snap.data().interests, ['space']);
  // the adult own profile has no interests field: the adult document is unchanged by this rule
  await assertSucceeds(updateDoc(doc(as('own'), 'users/own'), { xp: 3 }));
});

test('B-PRIV-STRANGER: a signed in stranger and an anonymous visitor read nothing of a family', async () => {
  await seedAdults();
  await seedInvite();
  for (const db of [as('stranger'), anon(), asMail('other', 'otro@example.com')]) {
    await assertFails(getDoc(doc(db, 'users/own')));
    await assertFails(getDoc(doc(db, 'users/own/games/mathmaster')));
    await assertFails(getDoc(doc(db, 'users/own/players/kid123abc')));
    await assertFails(getDocs(collection(db, 'users/own/players')));
    await assertFails(getDoc(doc(db, 'users/own/players/kid123abc/games/mathmaster')));
    await assertFails(getDocs(collection(db, 'users/own/guardians')));
    await assertFails(getDoc(doc(db, 'users/own/guardians/gran')));
    await assertFails(getDoc(doc(db, 'users/gran/memberships/own')));
    await assertFails(getDoc(doc(db, 'users/gran')));
    await assertFails(getDoc(doc(db, 'invites/own_0')));
    await assertFails(updateDoc(doc(db, 'users/own/players/kid123abc'), { pin: PIN() }));
  }
});

// ---- Daily summary of a game ("Progreso de los pequenos") ----
const DAILY = n => { const o = {}; for (let i = 0; i < n; i++) o['2026-' + String(1 + Math.floor(i / 28)).padStart(2, '0') + '-' + String(1 + (i % 28)).padStart(2, '0')] = { games: 1, items: 10, minutes: 2.5, ok: 8 }; return o; };

test('B-DAILY: owner and edit guardian save a daily map of at most 62 days, view guardian only reads it', async () => {
  await seedAdults();
  const path = 'users/own/players/kid123abc/games/reading';
  const stats = (n, extra = {}) => ({ totalGames: 3, daily: DAILY(n), ...extra });
  for (const uid of ['own', 'gran']) {
    await assertSucceeds(setDoc(doc(as(uid), path), stats(60)));
    await assertSucceeds(setDoc(doc(as(uid), path), stats(62)));
    await assertFails(setDoc(doc(as(uid), path), stats(63)));
    await assertFails(setDoc(doc(as(uid), path), { totalGames: 3, daily: 'oops' }));
    await assertFails(setDoc(doc(as(uid), path), { totalGames: 3, daily: ['2026-01-01'] }));
    await assertSucceeds(setDoc(doc(as(uid), path), { totalGames: 3 }));            // the field stays optional (old documents, other games)
    await assertSucceeds(updateDoc(doc(as(uid), path), { daily: DAILY(5) }));
    await assertFails(updateDoc(doc(as(uid), path), { daily: DAILY(70) }));
  }
  // the view guardian reads the days but cannot write or erase them
  await assertSucceeds(getDoc(doc(as('teacher'), path)));
  await assertFails(setDoc(doc(as('teacher'), path), stats(3)));
  await assertFails(updateDoc(doc(as('teacher'), path), { daily: DAILY(1) }));
  await assertFails(deleteDoc(doc(as('teacher'), path)));
  // strangers and other families see nothing
  await assertFails(getDoc(doc(as('stranger'), path)));
  await assertFails(setDoc(doc(as('stranger'), path), stats(3)));
});

test('B-DAILY-PANEL: what the panel reads (children and their games) is open to guardians, the adults own data is not', async () => {
  await seedAdults();
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'users/own/players/kid123abc/games/reading'), { totalGames: 3, daily: DAILY(4) });
    await setDoc(doc(ctx.firestore(), 'users/own/games/reading'), { totalGames: 500, daily: DAILY(4) });
  });
  for (const uid of ['gran', 'teacher']) {
    const g = as(uid);
    await assertSucceeds(getDocs(collection(g, 'users/own/players')));
    const games = await assertSucceeds(getDocs(collection(g, 'users/own/players/kid123abc/games')));
    assert.ok(games.docs.some(d => d.id === 'reading'));
    await assertFails(getDocs(collection(g, 'users/own/games')));
    await assertFails(getDoc(doc(g, 'users/own')));
    await assertFails(getDocs(collection(g, 'users/pal/players')));        // another adult's children, not in this family
    await assertFails(getDoc(doc(g, 'users/pal/games/mathmaster')));       // another adult's own stats
  }
});

// =====================================================================================
// Hardening (docs/security/rules-hardening.md): stats whitelist, score bounds, invite slots,
// guardian limits, IDOR matrix, erasure. Ids HARD-*.
// =====================================================================================
const STATS = (o = {}) => ({ totalGames: 3, totalCorrect: 10, totalAttempts: 12, bestStreak: 4, totalTime: 120,
  unlockedAchievements: ['first'], byOperation: { suma: { games: 1, correct: 2 } }, byLevel: { level_1: { games: 1, bestTime: Infinity } },
  daily: { '2026-12-14': { games: 1, items: 5, minutes: 1.5, ok: 4 } }, lastWpm: 30, bestWpm: 40, ...o });
const kidGame = 'users/own/players/kid123abc/games/mathmaster';
const adultGame = 'users/own/games/mathmaster';
const manyKeys = n => Object.fromEntries(Array.from({ length: n }, (_, i) => ['k' + i, 1]));

test('HARD-STATS: the real stats payload (defaultStats + merge + daily + wpm) is accepted for adult and child', async () => {
  await seedAdults();
  for (const uid of ['own', 'gran']) {
    await assertSucceeds(setDoc(doc(as(uid), kidGame), STATS()));
    await assertSucceeds(setDoc(doc(as(uid), kidGame), { unlockedAchievements: ['x'] }, { merge: true }));   // unlockAchievement
  }
  await assertSucceeds(setDoc(doc(as('own'), adultGame), STATS()));
  await assertSucceeds(setDoc(doc(as('own'), 'users/own/games/tablemaster'), { unlockedAchievements: ['a'] }, { merge: true }));
});

test('HARD-STATS: unknown keys, wrong types and out of range numbers are refused (adult and child)', async () => {
  await seedAdults();
  for (const [p, uid] of [[kidGame, 'own'], [kidGame, 'gran'], [adultGame, 'own']]) {
    const w = o => setDoc(doc(as(uid), p), STATS(o));
    await assertFails(w({ evil: 'x'.repeat(1000) }));
    await assertFails(w({ totalGames: -1 }));
    await assertFails(w({ totalGames: 2e9 }));
    await assertFails(w({ totalGames: '3' }));
    await assertFails(w({ totalTime: 2e9 }));
    await assertFails(w({ bestStreak: 5e6 }));
    await assertFails(w({ bestWpm: 401 }));
    await assertFails(w({ lastWpm: -1 }));
    await assertFails(w({ unlockedAchievements: 'all' }));
    await assertFails(w({ unlockedAchievements: Array.from({ length: 101 }, (_, i) => 'a' + i) }));
    await assertFails(w({ byOperation: manyKeys(21) }));
    await assertFails(w({ byLevel: manyKeys(101) }));
    await assertFails(w({ byLevel: [1] }));
    await assertFails(w({ daily: manyKeys(63) }));
  }
});

test('HARD-STATS: game ids are bounded and only the games subcollection is writable', async () => {
  await seedAdults();
  await assertFails(setDoc(doc(as('own'), 'users/own/players/kid123abc/games/' + 'g'.repeat(41)), STATS()));
  await assertFails(setDoc(doc(as('own'), 'users/own/players/kid123abc/games/bad id!'), STATS()));
  await assertFails(setDoc(doc(as('own'), 'users/own/players/kid123abc/notes/x'), { a: 1 }));
  await assertFails(setDoc(doc(as('own'), 'users/own/notes/x'), { a: 1 }));
  await assertFails(setDoc(doc(as('own'), 'users/own/games/mathmaster/deep/doc'), { a: 1 }));
});

test('HARD-PLAYER: only the known player fields, bounded; real createPlayer payload accepted', async () => {
  const create = { username: 'Nuevo', nicknameKey: 'nuevo', avatar: '🦊', photoURL: null, kind: 'child',
    createdAt: new Date().toISOString(), xp: 0, totalPoints: 0, level: 0 };
  await assertSucceeds(setDoc(doc(as('own'), 'users/own/players/newkid123'), create));
  await assertFails(setDoc(doc(as('own'), 'users/own/players/newkid124'), { ...create, role: 'admin' }));
  await assertFails(setDoc(doc(as('own'), 'users/own/players/newkid124'), { ...create, kind: 'adult' }));
  await assertFails(setDoc(doc(as('own'), 'users/own/players/newkid124'), { ...create, photoURL: 'http://x' }));
  await assertFails(setDoc(doc(as('own'), 'users/own/players/newkid124'), { ...create, avatar: 'x'.repeat(17) }));
  await assertFails(setDoc(doc(as('own'), 'users/own/players/newkid124'), { ...create, level: 5000 }));
  await assertFails(setDoc(doc(as('own'), 'users/own/players/newkid124'), { ...create, totalPoints: 5e6 }));
});

test('HARD-POINTS: profile and player points rise by a bounded step per write', async () => {
  await seedAdults();
  const kid = doc(as('own'), 'users/own/players/kid123abc');
  await assertSucceeds(updateDoc(kid, { xp: 50, totalPoints: 100 + 5000 }));               // a normal game
  await assertFails(updateDoc(kid, { totalPoints: 100 + 5000 + 100001 }));                  // jump
  await assertFails(updateDoc(kid, { xp: 20001 + 50 }));
  await assertFails(updateDoc(kid, { totalPoints: 2e9 }));
  await assertSucceeds(updateDoc(kid, { totalPoints: 0 }));                                 // lowering is harmless
  const me = doc(as('own'), 'users/own');
  await assertSucceeds(updateDoc(me, { totalPoints: 100 + 1000, xp: 100 }));
  await assertFails(updateDoc(me, { totalPoints: 100 + 1000 + 1e6 }));
  await assertFails(setDoc(doc(as('u9'), 'users/u9'), user({ totalPoints: 1e6 })));         // new profile starts low
  await assertFails(setDoc(doc(as('u9'), 'users/u9'), user({ level: 99999 })));
});

test('HARD-LEADER: score is bounded by the profile points, key whitelist, adult and child', async () => {
  await seedAdults();
  const path = 'leaderboard/mathmaster/scores/';
  const s = { uid: 'own', username: 'Luna', avatar: '🦊', photoURL: null, totalPoints: 100, xp: 20, level: 1, updatedAt: new Date().toISOString() };
  await assertSucceeds(setDoc(doc(as('own'), path + 'own'), s));                           // real _updateLeaderboard payload
  await assertSucceeds(setDoc(doc(as('own'), path + 'own_kid123abc'), s));
  await assertSucceeds(setDoc(doc(as('gran'), path + 'own_kid123abc'), s));                // edit guardian, owner uid
  await assertFails(setDoc(doc(as('own'), path + 'own'), { ...s, totalPoints: 101 }));     // above own profile
  await assertFails(setDoc(doc(as('own'), path + 'own_kid123abc'), { ...s, totalPoints: 1e9 }));
  await assertFails(setDoc(doc(as('own'), path + 'own'), { ...s, totalPoints: 1e12 }));
  await assertFails(setDoc(doc(as('own'), path + 'own'), { ...s, hack: 1 }));
  await assertFails(setDoc(doc(as('own'), path + 'own'), { ...s, username: 'x'.repeat(41) }));
  await assertFails(setDoc(doc(as('own'), path + 'own'), { ...s, photoURL: 'http://evil' }));
  await assertFails(setDoc(doc(as('own'), path + 'own'), { ...s, level: 9999 }));
  await assertFails(setDoc(doc(as('own'), path + 'own'), { uid: 'own', username: 'L', totalPoints: 'many' }));
  await assertFails(setDoc(doc(as('own'), path + 'own_nokid12345'), { ...s, totalPoints: 0 }));   // child profile must exist
});

test('HARD-INVITE: ids are owner slots 0..9 (hard cap of 10), overwrite is allowed for the owner only', async () => {
  await seedOwner();
  const d = as('own');
  for (let i = 0; i < 10; i++) await assertSucceeds(setDoc(doc(d, `invites/own_${i}`), invite({ email: `a${i}@example.com` })));
  await assertFails(setDoc(doc(d, 'invites/own_10'), invite()));
  await assertFails(setDoc(doc(d, 'invites/own_x'), invite()));
  await assertFails(setDoc(doc(d, 'invites/random'), invite()));
  await assertFails(setDoc(doc(d, 'invites/own_0x'), invite()));
  await assertFails(setDoc(doc(d, 'invites/other_0'), invite()));                           // someone else's slot
  await assertSucceeds(setDoc(doc(d, 'invites/own_3'), invite({ email: 'nuevo@example.com', role: 'view' }))); // overwrite
  assert.equal((await getDoc(doc(d, 'invites/own_3'))).data().email, 'nuevo@example.com');
});

test('HARD-INVITE: another user cannot overwrite or hijack a slot of the owner', async () => {
  await seedOwner(); await seedInvite();
  await env.withSecurityRulesDisabled(async ctx => { await setDoc(doc(ctx.firestore(), 'users/mal'), user({ username: 'Luna' })); });
  await assertFails(setDoc(doc(as('mal'), 'invites/own_0'), invite({ ownerUid: 'mal' })));
  await assertFails(setDoc(doc(as('mal'), 'invites/own_0'), invite()));
  await assertFails(setDoc(doc(as('mal'), 'invites/mal_0'), invite()));                     // ownerUid 'own' is not the caller
  await assertSucceeds(setDoc(doc(as('mal'), 'invites/mal_0'), invite({ ownerUid: 'mal' })));
});

test('HARD-GUARDIAN-VIEW: a view guardian writes nothing at all, nor deletes', async () => {
  await seedAdults();
  const g = as('teacher');
  const kid = 'users/own/players/kid123abc';
  await assertFails(setDoc(doc(g, kidGame), STATS()));
  await assertFails(updateDoc(doc(g, kid), { interests: ['space'] }));
  await assertFails(updateDoc(doc(g, kid), { pin: PIN() }));
  await assertFails(setDoc(doc(g, 'leaderboard/mathmaster/scores/own_kid123abc'), { uid: 'own', username: 'P', totalPoints: 1 }));
  await assertFails(deleteDoc(doc(g, kid)));
  await assertFails(deleteDoc(doc(g, kidGame)));
  await assertFails(setDoc(doc(g, adultGame), STATS()));
});

test('HARD-GUARDIAN-EDIT: an edit guardian cannot delete, cannot reach other families, cannot write junk', async () => {
  await seedAdults();
  const g = as('gran');
  const kid = 'users/own/players/kid123abc';
  await assertSucceeds(updateDoc(doc(g, kid), { pin: PIN(), interests: ['space'] }));     // allowed by design (docs/cuenta-familiar.md)
  await assertFails(updateDoc(doc(g, kid), { admin: true }));                               // arbitrary field
  await assertFails(updateDoc(doc(g, kid), { totalPoints: 5e8 }));
  await assertFails(setDoc(doc(g, kidGame), STATS({ evil: 1 })));
  await assertFails(setDoc(doc(g, 'users/own/players/kid123abc/notes/x'), { a: 1 }));
  await assertFails(deleteDoc(doc(g, kid)));
  await assertFails(deleteDoc(doc(g, kidGame)));
  await assertSucceeds(deleteDoc(doc(g, 'users/own/guardians/gran')));                      // a guardian may always leave
  await assertFails(updateDoc(doc(g, 'users/pal/players/anykid123'), { xp: 1 }));         // another owner
  await assertFails(setDoc(doc(g, 'users/pal/games/mathmaster'), STATS()));
  await assertFails(setDoc(doc(g, 'users/own'), user()));
  await assertFails(setDoc(doc(g, 'users/own/guardians/pal'), { uid: 'pal', role: 'edit' }));
});

// ---- IDOR matrix: a user of family B against family A ----
test('HARD-IDOR: another family reads or writes nothing of family A (players, stats, memberships, guardians, invites, scores)', async () => {
  await seedAdults();
  await seedInvite();
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'leaderboard/mathmaster/scores/own'), { uid: 'own', username: 'Luna', totalPoints: 5 });
    await setDoc(doc(ctx.firestore(), 'leaderboard/mathmaster/scores/own_kid123abc'), { uid: 'own', username: 'Pipo', totalPoints: 5 });
    await setDoc(doc(ctx.firestore(), 'users/fam2'), user({ totalPoints: 100000 }));
  });
  const x = asMail('fam2', 'otro@example.com');
  const read = p => assertFails(getDoc(doc(x, p)));
  await read('users/own'); await read('users/own/players/kid123abc'); await read(kidGame); await read(adultGame);
  await read('users/own/guardians/gran'); await read('users/own/memberships/own'); await read('users/gran/memberships/own');
  await read('invites/own_0'); await read('users/gran'); await read('admins/own');
  await assertFails(getDocs(collection(x, 'users/own/players')));
  await assertFails(getDocs(collection(x, 'users/own/guardians')));
  await assertFails(getDocs(collection(x, 'users/own/memberships')));
  await assertFails(getDocs(collection(x, 'invites')));
  const write = (p, d) => assertFails(setDoc(doc(x, p), d));
  await write('users/own', user()); await write('users/own/players/kid123abc', { username: 'X', xp: 0, totalPoints: 0 });
  await write('users/own/players/zzz123456', { username: 'X', xp: 0, totalPoints: 0 });
  await write(kidGame, STATS()); await write(adultGame, STATS());
  await write('users/own/guardians/fam2', guardianDoc('fam2', 'otro@example.com'));
  await write('users/own/memberships/fam2', memberDoc()); await write('users/gran/memberships/own', memberDoc());
  await write('invites/own_5', invite());
  await write('leaderboard/mathmaster/scores/own', { uid: 'fam2', username: 'X', totalPoints: 1 });
  await write('leaderboard/mathmaster/scores/own_kid123abc', { uid: 'own', username: 'X', totalPoints: 1 });
  await write('leaderboard/mathmaster/scores/fam2_kid123abc', { uid: 'own', username: 'X', totalPoints: 1 });
  await assertFails(deleteDoc(doc(x, 'users/own/players/kid123abc')));
  await assertFails(deleteDoc(doc(x, kidGame)));
  await assertFails(deleteDoc(doc(x, 'users/own')));
  await assertFails(deleteDoc(doc(x, 'users/own/guardians/gran')));
  await assertFails(deleteDoc(doc(x, 'users/gran/memberships/own')));
  await assertFails(deleteDoc(doc(x, 'invites/own_0')));
  await assertFails(deleteDoc(doc(x, 'leaderboard/mathmaster/scores/own')));
  await assertFails(deleteDoc(doc(x, 'leaderboard/mathmaster/scores/own_kid123abc')));
  // leaderboard is a public ranking for signed in users, by design
  await assertSucceeds(getDoc(doc(x, 'leaderboard/mathmaster/scores/own')));
});

test('HARD-IDOR: analytics stay immutable and unreadable for everybody but admins; admins cannot be self-made', async () => {
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'analytics_events/e1'), { type: 'visit', game: 'hub', lang: 'es', auth: false, first: true });
  });
  for (const db of [anon(), as('u1')]) {
    await assertFails(getDoc(doc(db, 'analytics_events/e1')));
    await assertFails(updateDoc(doc(db, 'analytics_events/e1'), { type: 'play' }));
    await assertFails(deleteDoc(doc(db, 'analytics_events/e1')));
    await assertFails(setDoc(doc(db, 'analytics_events/e1'), ev()));                         // overwrite = update
    await assertFails(setDoc(doc(db, 'admins/u1'), { ok: true }));
  }
});

test('HARD-NICK: nickname get stays open to signed in users (identity.js claim reads it in a transaction); never list, overwrite or foreign delete', async () => {
  await assertSucceeds(setDoc(doc(as('own'), 'nicknames/pipo'), { uid: 'own', createdAt: 'x' }));
  await assertSucceeds(getDoc(doc(as('u2'), 'nicknames/pipo')));
  await assertFails(getDoc(doc(anon(), 'nicknames/pipo')));
  await assertFails(getDocs(collection(as('u2'), 'nicknames')));
  await assertFails(updateDoc(doc(as('own'), 'nicknames/pipo'), { uid: 'u2' }));
  await assertFails(deleteDoc(doc(as('u2'), 'nicknames/pipo')));
  await assertFails(deleteDoc(doc(as('gran'), 'nicknames/pipo')));
});

// ---- erasure (GDPR): what identity.js deleteAccount/deletePlayer does must be allowed ----
test('HARD-ERASE: the owner erases the whole subtree, nicknames, scores, guardians, memberships and invites', async () => {
  await seedAdults(); await seedInvite();
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'nicknames/pipo'), { uid: 'own', createdAt: 'x' });
    await setDoc(doc(db, 'leaderboard/mathmaster/scores/own'), { uid: 'own', username: 'L', totalPoints: 5 });
    await setDoc(doc(db, 'leaderboard/mathmaster/scores/own_kid123abc'), { uid: 'own', username: 'P', totalPoints: 5 });
    await setDoc(doc(db, 'users/own/players/kid123abc/notes/legacy'), { a: 1 });
    await setDoc(doc(db, 'users/own/legacy/doc1'), { a: 1 });
  });
  const o = as('own');
  for (const p of [kidGame, 'users/own/players/kid123abc/notes/legacy', 'users/own/players/kid123abc', adultGame, 'users/own/legacy/doc1',
    'leaderboard/mathmaster/scores/own_kid123abc', 'leaderboard/mathmaster/scores/own', 'nicknames/pipo',
    'users/own/guardians/gran', 'users/own/guardians/pal', 'users/own/guardians/teacher', 'invites/own_0', 'users/own']) {
    await assertSucceeds(deleteDoc(doc(o, p)));
  }
  // a guardian leaving also removes their side
  await assertSucceeds(deleteDoc(doc(as('gran'), 'users/gran/memberships/own')));
  let left = -1;
  await env.withSecurityRulesDisabled(async ctx => { left = (await getDocs(collection(ctx.firestore(), 'users/own/players'))).size; });
  assert.equal(left, 0);
});

// ---- Jakin-mina study progress (HARD-JM): users/{uid}/jakinmina/{key}, players/{pid}/jakinmina/{key} ----
const JM_KEYS = ['jm-prof', 'ing-v1', 'irak-v1', 'irak1-v1', 'irak6-v1', 'irake1-v1', 'irake4-v1', 'irakb1-v1', 'irakb2-v1'];
const JM_BAD_KEYS = ['evil', 'jm-prof2', 'irak0-v1', 'irak7-v1', 'irake5-v1', 'irakb3-v1', 'ing-v2', 'JM-PROF', 'xjm-prof', 'irak-v1x', 'irak10-v1'];
const jm = (o = {}) => ({ v: '{"xp":5}', updatedAt: serverTimestamp(), ...o });
const jmKid = k => 'users/own/players/kid123abc/jakinmina/' + k;
const jmAdult = k => 'users/own/jakinmina/' + k;

test('HARD-JM: the owner and an edit guardian write every whitelisted key of a child; the owner writes the adult copy', async () => {
  await seedAdults();
  for (const k of JM_KEYS) {
    await assertSucceeds(setDoc(doc(as('own'), jmKid(k)), jm()));
    await assertSucceeds(setDoc(doc(as('gran'), jmKid(k)), jm({ v: '{"xp":6}' })));      // update by an edit guardian
    await assertSucceeds(setDoc(doc(as('own'), jmAdult(k)), jm()));
  }
  const kidDocs = await assertSucceeds(getDocs(collection(as('own'), 'users/own/players/kid123abc/jakinmina')));
  assert.equal(kidDocs.size, JM_KEYS.length);
});

test('HARD-JM: keys outside the whitelist are refused for child and adult', async () => {
  await seedAdults();
  for (const k of JM_BAD_KEYS) {
    await assertFails(setDoc(doc(as('own'), jmKid(k)), jm()));
    await assertFails(setDoc(doc(as('gran'), jmKid(k)), jm()));
    await assertFails(setDoc(doc(as('own'), jmAdult(k)), jm()));
  }
});

test('HARD-JM: shape and size are fixed: only { v, updatedAt }, v a string of at most 100000, server timestamp', async () => {
  await seedAdults();
  for (const path of [jmKid('jm-prof'), jmAdult('jm-prof')]) {
    const o = as('own');
    await assertSucceeds(setDoc(doc(o, path), jm({ v: 'x'.repeat(100000) })));
    await assertFails(setDoc(doc(o, path), jm({ v: 'x'.repeat(100001) })));
    await assertFails(setDoc(doc(o, path), jm({ v: { xp: 1 } })));
    await assertFails(setDoc(doc(o, path), jm({ v: 5 })));
    await assertFails(setDoc(doc(o, path), jm({ extra: 1 })));
    await assertFails(setDoc(doc(o, path), jm({ updatedAt: new Date('2020-01-01') })));
    await assertFails(setDoc(doc(o, path), jm({ updatedAt: 'now' })));
    await assertFails(setDoc(doc(o, path), { v: '{}' }));
    await assertFails(setDoc(doc(o, path), { updatedAt: serverTimestamp() }));
    await assertFails(setDoc(doc(o, path), { v: '{}', updatedAt: serverTimestamp(), uid: 'own' }));
    await assertFails(updateDoc(doc(o, path), { extra: 1 }));
  }
});

test('HARD-JM: a view guardian reads the child progress but writes or deletes nothing; the adult copy stays private', async () => {
  await seedAdults();
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), jmKid('jm-prof')), { v: '{"xp":1}', updatedAt: new Date() });
    await setDoc(doc(ctx.firestore(), jmAdult('jm-prof')), { v: '{"xp":1}', updatedAt: new Date() });
  });
  const t = as('teacher');
  await assertSucceeds(getDoc(doc(t, jmKid('jm-prof'))));
  await assertSucceeds(getDocs(collection(t, 'users/own/players/kid123abc/jakinmina')));
  await assertFails(setDoc(doc(t, jmKid('jm-prof')), jm()));
  await assertFails(setDoc(doc(t, jmKid('ing-v1')), jm()));
  await assertFails(updateDoc(doc(t, jmKid('jm-prof')), { v: '{}' }));
  await assertFails(deleteDoc(doc(t, jmKid('jm-prof'))));
  await assertFails(getDoc(doc(t, jmAdult('jm-prof'))));
  await assertFails(setDoc(doc(t, jmAdult('jm-prof')), jm()));
});

test('HARD-JM: edit guardians never reach the adult copy and cannot delete the child copy', async () => {
  await seedAdults();
  await env.withSecurityRulesDisabled(async ctx => { await setDoc(doc(ctx.firestore(), jmKid('jm-prof')), { v: '{}', updatedAt: new Date() }); });
  const g = as('gran');
  await assertFails(setDoc(doc(g, jmAdult('jm-prof')), jm()));
  await assertFails(getDoc(doc(g, jmAdult('jm-prof'))));
  await assertFails(deleteDoc(doc(g, jmKid('jm-prof'))));
  await assertSucceeds(getDoc(doc(g, jmKid('jm-prof'))));
});

test('HARD-JM: IDOR matrix, strangers and other families read and write nothing, anonymous neither', async () => {
  await seedAdults();
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), jmKid('jm-prof')), { v: '{}', updatedAt: new Date() });
    await setDoc(doc(ctx.firestore(), jmAdult('jm-prof')), { v: '{}', updatedAt: new Date() });
  });
  for (const db of [as('mal'), as('stranger'), anon()]) {
    for (const p of [jmKid('jm-prof'), jmAdult('jm-prof'), jmKid('ing-v1'), jmAdult('ing-v1')]) {
      await assertFails(getDoc(doc(db, p)));
      await assertFails(setDoc(doc(db, p), jm()));
      await assertFails(deleteDoc(doc(db, p)));
    }
    await assertFails(getDocs(collection(db, 'users/own/players/kid123abc/jakinmina')));
    await assertFails(getDocs(collection(db, 'users/own/jakinmina')));
  }
  // a guardian of own writes nothing under another owner (pal is an adult with their own tree)
  await assertFails(setDoc(doc(as('gran'), 'users/pal/players/anykid123/jakinmina/jm-prof'), jm()));
  await assertFails(setDoc(doc(as('gran'), 'users/pal/jakinmina/jm-prof'), jm()));
});

test('HARD-JM: a child doc needs its player to exist (no orphan data under made-up ids)', async () => {
  await seedAdults();
  await assertFails(setDoc(doc(as('own'), 'users/own/players/ghost12345/jakinmina/jm-prof'), jm()));
  await assertFails(setDoc(doc(as('gran'), 'users/own/players/ghost12345/jakinmina/jm-prof'), jm()));
});

test('HARD-JM: the owner erases the child and adult copies (what identity.js eraseAccountData does)', async () => {
  await seedAdults();
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), jmKid('jm-prof')), { v: '{}', updatedAt: new Date() });
    await setDoc(doc(ctx.firestore(), jmAdult('ing-v1')), { v: '{}', updatedAt: new Date() });
  });
  await assertSucceeds(deleteDoc(doc(as('own'), jmKid('jm-prof'))));
  await assertSucceeds(deleteDoc(doc(as('own'), jmAdult('ing-v1'))));
  await assertFails(deleteDoc(doc(as('gran'), jmAdult('ing-v1'))));
});
