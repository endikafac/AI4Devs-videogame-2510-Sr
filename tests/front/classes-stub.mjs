// In-page stand-in for the class backend: window.__CLASSES_ENV, the injection point of
// platform/classes-ui.js. It replaces the Neon client, so the REAL screens (profesorado.html,
// clase.html and the Familia block of the hub) run without any network. State is in window.__S so the
// tests can look at what the screens asked for, and `__S.log` keeps the order of the calls.
export const ENV_STUB = `
(function () {
  var seed = window.__CSEED || {};
  var n = 0;
  function id() { n++; return '10000000-0000-4000-8000-' + String(n).padStart(12, '0'); }
  var S = window.__S = {
    teacher: seed.teacher || null, classes: seed.classes || [], students: seed.students || [], stats: seed.stats || {},
    links: seed.links || [], held: seed.held || [], heldStats: seed.heldStats || {}, assignments: seed.assignments || [],
    requests: seed.requests || [], consents: seed.consents || [], family: seed.family || 'KLMN2345', pins: [], sent: [], log: [], loginTries: 0, session: null
  };
  var user = seed.user === undefined ? { uid: 'teacher-1', username: 'Profe', email: '' } : seed.user;
  var listeners = [];
  function ok(v) { return Promise.resolve(JSON.parse(JSON.stringify(v === undefined ? null : v))); }
  function log(name, a) { S.log.push(name); if (a !== undefined) S.sent.push([name, a]); }
  function byAlias(a, b) { return a.alias.localeCompare(b.alias); }

  var api = {
    getTeacher: function () { log('getTeacher'); return ok(S.teacher); },
    becomeTeacher: function (name, school) { log('becomeTeacher', [name, school]); S.teacher = { id: 'teacher-1', display_name: name, school_note: school || '' }; return ok(S.teacher); },
    listClasses: function () { return ok(S.classes); },
    createClass: function (name, stage) {
      log('createClass', [name, stage]);
      var c = { id: id(), name: name, stage: stage, join_code: 'ABCDEF', code_open: true };
      S.classes.push(c); return ok(c);
    },
    deleteClass: function (cid) { log('deleteClass', cid); S.classes = S.classes.filter(function (c) { return c.id !== cid; }); S.students = S.students.filter(function (s) { return s.class_id !== cid; }); return ok([]); },
    rotateCode: function (cid) { log('rotateCode', cid); S.classes.forEach(function (c) { if (c.id === cid) { c.join_code = 'QRSTUV'; c.code_open = true; } }); return ok('QRSTUV'); },
    setCodeOpen: function (cid, open) { log('setCodeOpen', [cid, open]); S.classes.forEach(function (c) { if (c.id === cid) c.code_open = !!open; }); return ok([]); },
    listStudents: function (cid) { return ok(S.students.filter(function (s) { return s.class_id === cid; }).sort(byAlias)); },
    addStudents: function (cid, items) {
      log('addStudents', items);
      items.forEach(function (it) {
        S.students.push({ id: id(), class_id: cid, alias: it.alias, avatar: it.avatar, has_pin: !!it.pin, xp: 0, total_points: 0, level: 0 });
        if (it.pin) S.pins.push(it.pin);
      });
      return ok([]);
    },
    setPin: function (sid, pin) { log('setPin', [sid, !!pin]); if (pin) S.pins.push(pin); S.students.forEach(function (s) { if (s.id === sid) s.has_pin = !!pin; }); return ok(null); },
    removeStudent: function (sid) { log('removeStudent', sid); S.students = S.students.filter(function (s) { return s.id !== sid; }); return ok([]); },
    studentStats: function (ids) { var out = {}; ids.forEach(function (i) { if (S.stats[i]) out[i] = S.stats[i]; }); return ok(out); },
    linkCode: function (sid) { log('linkCode', sid); S.links.push({ student_id: sid, status: 'offered', code: 'ABCD2345' }); return ok({ code: 'ABCD2345', expires: '2026-12-10T10:00:00Z' }); },
    endLink: function (sid) { log('endLink', sid); S.links = S.links.filter(function (l) { return l.student_id !== sid; }); return ok(null); },
    listLinks: function () { return ok(S.links); },
    requestAccess: function (code, cid, note) {
      log('requestAccess', [code, cid, note]);
      S.tries = (S.tries || 0) + 1;
      if (String(code).toUpperCase().replace(/[ -]/g, '') === 'KLMN2345') return ok({ ok: true });
      return ok({ ok: false, reason: S.tries > 3 ? 'locked' : 'invalid' });
    },
    consented: function () { return ok(S.held); },
    consentStats: function () { return ok(S.heldStats); },
    release: function (cid) { log('release', cid); S.held = S.held.filter(function (h) { return h.consent_id !== cid; }); return ok(null); },
    listAssignments: function (cid) { return ok(S.assignments.filter(function (a) { return a.class_id === cid; })); },
    addAssignment: function (cid, a) { log('addAssignment', a); S.assignments.push(Object.assign({ id: id(), class_id: cid }, a)); return ok([]); },
    removeAssignment: function (aid) { log('removeAssignment', aid); S.assignments = S.assignments.filter(function (a) { return a.id !== aid; }); return ok([]); },
    // guardian
    familyCode: function (rotate) { log('familyCode', rotate); if (rotate) S.family = 'PQRS6789'; return ok(S.family); },
    accessRequests: function () { return ok(S.requests); },
    answerRequest: function (rid, accept, pids, scope) {
      log('answerRequest', [rid, accept, pids, scope]);
      var r = S.requests.filter(function (x) { return x.id === rid; })[0];
      S.requests = S.requests.filter(function (x) { return x.id !== rid; });
      if (accept && r) pids.forEach(function (p) { S.consents.push({ id: id(), pid: p, kid_name: p === 'kid123abc' ? 'Pipo' : 'Sol', teacher_name: r.teacher_name, school_note: r.school_note, class_name: null, scope: scope, source: 'request', given_at: '2026-11-26T10:00:00Z', revoked_at: null }); });
      return ok(accept ? pids.length : 0);
    },
    acceptLink: function (code, pid, scope) {
      log('acceptLink', [code, pid, scope]);
      if (String(code).toUpperCase().replace(/[ -]/g, '') !== 'ABCD2345') return ok({ ok: false, reason: 'invalid' });
      S.consents.push({ id: id(), pid: pid, kid_name: pid === 'kid123abc' ? 'Pipo' : 'Sol', teacher_name: 'Seño Ana', school_note: 'colegio.example', class_name: '3A', scope: scope, source: 'link', given_at: '2026-11-26T10:00:00Z', revoked_at: null });
      return ok({ ok: true });
    },
    consents: function () { return ok(S.consents); },
    setScope: function (cid, scope) { log('setScope', [cid, scope]); S.consents.forEach(function (c) { if (c.id === cid) c.scope = scope; }); return ok(null); },
    revoke: function (cid) { log('revoke', cid); S.consents.forEach(function (c) { if (c.id === cid) c.revoked_at = '2026-11-27T09:00:00Z'; }); return ok(null); },
    // student
    studentContext: function () {
      return ok({ student: { id: '20000000-0000-4000-8000-000000000001', alias: 'Zorro 3', avatar: '🦊', xp: 0, total_points: 0, level: 0 }, class: { id: 'c', name: '3A' }, assignments: S.assignments });
    }
  };

  var students = seed.roster || [
    { id: '20000000-0000-4000-8000-000000000001', alias: 'Zorro 3', avatar: '🦊' },
    { id: '20000000-0000-4000-8000-000000000002', alias: 'Panda 1', avatar: '🐼' }
  ];
  window.__CLASSES_ENV = {
    available: seed.available !== false,
    api: api,
    login: {
      available: seed.loginAvailable !== false,
      roster: function (code) { log('roster', code); return ok(code === 'ABCDEF' ? { class_name: '3A', students: students.slice().sort(byAlias) } : null); },
      login: function (code, sid, pin) {
        log('login', [code, sid]);
        S.loginTries++;
        if (S.loginTries > 2) return ok({ ok: false, reason: 'locked', retryAfter: 600 });
        if (pin !== '4821') return ok({ ok: false, reason: 'invalid' });
        return ok({ ok: true, token: 't', expiresIn: 7200, student: { id: sid, alias: 'Zorro 3', avatar: '🦊', classId: 'c', className: '3A' } });
      }
    },
    user: function () { return user; },
    onUser: function (cb) { listeners.push(cb); setTimeout(function () { cb(user); }, 0); },
    signIn: function () { log('signIn'); user = { uid: 'teacher-1', username: 'Profe', email: '' }; listeners.forEach(function (cb) { cb(user); }); return Promise.resolve(); },
    student: function () { return S.session; },
    startStudent: function (r) { log('startStudent'); S.session = r.student; return r.student; },
    endStudent: function () { log('endStudent'); S.session = null; }
  };
})();
`;
