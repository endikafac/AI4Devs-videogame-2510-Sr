-- Permissions and policies of the class side (migration 0003_classes.sql), for
-- the role `authenticated` of the Neon Data API. Same style as 0002_data_api.sql:
-- reapplied on every run, deny by default, table by table, inside a guard block
-- that does nothing until the Data API exists.
--
-- It must run AFTER 0002_data_api.sql (the file name order does that): 0002
-- revokes everything of the schema and grants its own list, this file then
-- grants the class side. docs/clases-profesorado.md has the matrix in words.
--
-- Three kinds of caller reach this schema and each one sees its own scope:
--   guardian   family tables (0002) + the consent functions below
--   teacher    classes, alias-only students, their progress, assignments; and
--              family children ONLY through teacher_consented()/teacher_consent_stats()
--   student    own row, own progress, own class tasks; nothing else. The
--              RESTRICTIVE policies below close every family table to a student session
--              (a student has no e-mail and no adults row, but defence in depth).

do $outer$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    raise notice 'Role authenticated does not exist: the Neon Data API is not enabled. Class permissions not applied.';
    return;
  end if;
  if to_regprocedure('auth.uid()') is null then
    raise notice 'auth.uid() is missing (provided by the Data API). Class policies not applied.';
    return;
  end if;

  -- ------------------------------------------------------------------ drop all
  drop policy if exists teachers_own            on gameshub.teachers;
  drop policy if exists classes_own             on gameshub.classes;
  drop policy if exists class_students_teacher_read   on gameshub.class_students;
  drop policy if exists class_students_teacher_insert on gameshub.class_students;
  drop policy if exists class_students_teacher_update on gameshub.class_students;
  drop policy if exists class_students_teacher_delete on gameshub.class_students;
  drop policy if exists class_students_self_read      on gameshub.class_students;
  drop policy if exists student_stats_teacher_read    on gameshub.student_game_stats;
  drop policy if exists student_stats_self_read       on gameshub.student_game_stats;
  drop policy if exists student_stats_self_insert     on gameshub.student_game_stats;
  drop policy if exists student_stats_self_update     on gameshub.student_game_stats;
  drop policy if exists class_links_teacher_read      on gameshub.class_links;
  drop policy if exists access_requests_teacher_read  on gameshub.access_requests;
  drop policy if exists access_requests_teacher_cancel on gameshub.access_requests;
  drop policy if exists consents_owner_read     on gameshub.consents;
  drop policy if exists family_codes_own_read   on gameshub.family_codes;
  drop policy if exists assignments_teacher_read   on gameshub.assignments;
  drop policy if exists assignments_teacher_insert on gameshub.assignments;
  drop policy if exists assignments_teacher_update on gameshub.assignments;
  drop policy if exists assignments_teacher_delete on gameshub.assignments;
  drop policy if exists assignments_student_read   on gameshub.assignments;
  drop policy if exists rate_limits_closed      on gameshub.rate_limits;
  drop policy if exists no_students_adults      on gameshub.adults;
  drop policy if exists no_students_adult_stats on gameshub.adult_game_stats;
  drop policy if exists no_students_players     on gameshub.players;
  drop policy if exists no_students_player_stats on gameshub.player_game_stats;
  drop policy if exists no_students_invites     on gameshub.invites;
  drop policy if exists no_students_guardians   on gameshub.guardians;
  drop policy if exists no_students_nicknames   on gameshub.nicknames;
  drop policy if exists no_students_leaderboard on gameshub.leaderboard;

  -- ---------------------------------------------------- students stay out of families
  -- RESTRICTIVE: a permissive policy elsewhere can never open these to a student
  -- session. The student leaves no trace on the family side and never sees the ranking.
  execute $sql$ create policy no_students_adults on gameshub.adults as restrictive for all to authenticated
    using (not gameshub.is_student()) with check (not gameshub.is_student()) $sql$;
  execute $sql$ create policy no_students_adult_stats on gameshub.adult_game_stats as restrictive for all to authenticated
    using (not gameshub.is_student()) with check (not gameshub.is_student()) $sql$;
  execute $sql$ create policy no_students_players on gameshub.players as restrictive for all to authenticated
    using (not gameshub.is_student()) with check (not gameshub.is_student()) $sql$;
  execute $sql$ create policy no_students_player_stats on gameshub.player_game_stats as restrictive for all to authenticated
    using (not gameshub.is_student()) with check (not gameshub.is_student()) $sql$;
  execute $sql$ create policy no_students_invites on gameshub.invites as restrictive for all to authenticated
    using (not gameshub.is_student()) with check (not gameshub.is_student()) $sql$;
  execute $sql$ create policy no_students_guardians on gameshub.guardians as restrictive for all to authenticated
    using (not gameshub.is_student()) $sql$;
  execute $sql$ create policy no_students_nicknames on gameshub.nicknames as restrictive for all to authenticated
    using (not gameshub.is_student()) with check (not gameshub.is_student()) $sql$;
  execute $sql$ create policy no_students_leaderboard on gameshub.leaderboard as restrictive for all to authenticated
    using (not gameshub.is_student()) with check (not gameshub.is_student()) $sql$;

  -- ------------------------------------------------------------------- teachers
  execute $sql$ create policy teachers_own on gameshub.teachers for all to authenticated
    using (id = auth.uid() and not gameshub.is_student())
    with check (id = auth.uid() and not gameshub.is_student()) $sql$;

  -- classes: the teacher's own (a student never lists classes: student_context() gives the name)
  execute $sql$ create policy classes_own on gameshub.classes for all to authenticated
    using (teacher_id = auth.uid())
    with check (teacher_id = auth.uid() and gameshub.is_teacher()) $sql$;

  -- class students: the teacher of the class manages them; the student reads their own row
  execute $sql$ create policy class_students_teacher_read on gameshub.class_students for select to authenticated
    using (exists (select 1 from gameshub.classes k where k.id = class_id and k.teacher_id = auth.uid())) $sql$;
  execute $sql$ create policy class_students_teacher_insert on gameshub.class_students for insert to authenticated
    with check (exists (select 1 from gameshub.classes k where k.id = class_id and k.teacher_id = auth.uid())) $sql$;
  execute $sql$ create policy class_students_teacher_update on gameshub.class_students for update to authenticated
    using (exists (select 1 from gameshub.classes k where k.id = class_id and k.teacher_id = auth.uid()))
    with check (exists (select 1 from gameshub.classes k where k.id = class_id and k.teacher_id = auth.uid())) $sql$;
  execute $sql$ create policy class_students_teacher_delete on gameshub.class_students for delete to authenticated
    using (exists (select 1 from gameshub.classes k where k.id = class_id and k.teacher_id = auth.uid())) $sql$;
  execute $sql$ create policy class_students_self_read on gameshub.class_students for select to authenticated
    using (auth_id = auth.uid()) $sql$;

  -- progress of students: written ONLY by the student, read by the teacher of the class
  execute $sql$ create policy student_stats_teacher_read on gameshub.student_game_stats for select to authenticated
    using (exists (select 1 from gameshub.class_students s join gameshub.classes k on k.id = s.class_id
                    where s.id = student_id and k.teacher_id = auth.uid())) $sql$;
  execute $sql$ create policy student_stats_self_read on gameshub.student_game_stats for select to authenticated
    using (student_id = gameshub.my_student_id()) $sql$;
  execute $sql$ create policy student_stats_self_insert on gameshub.student_game_stats for insert to authenticated
    with check (student_id = gameshub.my_student_id()) $sql$;
  execute $sql$ create policy student_stats_self_update on gameshub.student_game_stats for update to authenticated
    using (student_id = gameshub.my_student_id()) with check (student_id = gameshub.my_student_id()) $sql$;

  -- links and requests: the teacher reads their own; everything else goes through functions
  execute $sql$ create policy class_links_teacher_read on gameshub.class_links for select to authenticated
    using (exists (select 1 from gameshub.classes k where k.id = class_id and k.teacher_id = auth.uid())) $sql$;
  execute $sql$ create policy access_requests_teacher_read on gameshub.access_requests for select to authenticated
    using (teacher_id = auth.uid()) $sql$;
  execute $sql$ create policy access_requests_teacher_cancel on gameshub.access_requests for delete to authenticated
    using (teacher_id = auth.uid() and status = 'pending') $sql$;

  -- consents: the guardian reads their own. The teacher has NO direct read: they use teacher_consented().
  execute $sql$ create policy consents_owner_read on gameshub.consents for select to authenticated
    using (owner_id = auth.uid() and not gameshub.is_student()) $sql$;
  execute $sql$ create policy family_codes_own_read on gameshub.family_codes for select to authenticated
    using (owner_id = auth.uid() and not gameshub.is_student()) $sql$;
  -- never readable: a policy that matches nothing (keeps the "every table has a policy" rule)
  execute $sql$ create policy rate_limits_closed on gameshub.rate_limits for select to authenticated using (false) $sql$;

  -- assignments: the teacher of the class writes; the students of that class read
  execute $sql$ create policy assignments_teacher_read on gameshub.assignments for select to authenticated
    using (exists (select 1 from gameshub.classes k where k.id = class_id and k.teacher_id = auth.uid())) $sql$;
  execute $sql$ create policy assignments_teacher_insert on gameshub.assignments for insert to authenticated
    with check (exists (select 1 from gameshub.classes k where k.id = class_id and k.teacher_id = auth.uid())) $sql$;
  execute $sql$ create policy assignments_teacher_update on gameshub.assignments for update to authenticated
    using (exists (select 1 from gameshub.classes k where k.id = class_id and k.teacher_id = auth.uid()))
    with check (exists (select 1 from gameshub.classes k where k.id = class_id and k.teacher_id = auth.uid())) $sql$;
  execute $sql$ create policy assignments_teacher_delete on gameshub.assignments for delete to authenticated
    using (exists (select 1 from gameshub.classes k where k.id = class_id and k.teacher_id = auth.uid())) $sql$;
  execute $sql$ create policy assignments_student_read on gameshub.assignments for select to authenticated
    using (class_id = gameshub.my_class_id()) $sql$;

  -- -------------------------------------------------------------------- grants
  -- Column lists: nobody reads a PIN record or an auth id through the table, and
  -- the teacher never sees the owner of a request.
  execute 'grant select, delete on gameshub.teachers to authenticated';
  execute 'grant insert (id, display_name, school_note) on gameshub.teachers to authenticated';
  execute 'grant update (display_name, school_note) on gameshub.teachers to authenticated';

  execute 'grant select (id, teacher_id, name, stage, join_code, code_open, created_at) on gameshub.classes to authenticated';
  execute 'grant insert (teacher_id, name, stage) on gameshub.classes to authenticated';
  execute 'grant update (name, stage, code_open) on gameshub.classes to authenticated';
  execute 'grant delete on gameshub.classes to authenticated';

  execute 'grant select (id, class_id, alias, avatar, has_pin, xp, total_points, level, created_at) on gameshub.class_students to authenticated';
  execute 'grant insert (class_id, alias, avatar, pin) on gameshub.class_students to authenticated';
  execute 'grant update (alias, avatar, pin) on gameshub.class_students to authenticated';
  execute 'grant delete on gameshub.class_students to authenticated';

  -- table level like the family stats (PostgREST upserts list every column); the trigger locks the keys
  execute 'grant select, insert, update on gameshub.student_game_stats to authenticated';

  execute 'grant select (id, class_id, student_id, code, expires, status, created_at, accepted_at, revoked_at) on gameshub.class_links to authenticated';
  execute 'grant select (id, teacher_id, class_id, note, scope, status, created_at, decided_at) on gameshub.access_requests to authenticated';
  execute 'grant delete on gameshub.access_requests to authenticated';
  execute 'grant select on gameshub.consents, gameshub.family_codes to authenticated';
  -- rate_limits: no grant at all (only the security definer functions touch it)

  execute 'grant select, delete on gameshub.assignments to authenticated';
  execute 'grant insert (class_id, kind, game, level, ref, note, week_start) on gameshub.assignments to authenticated';
  execute 'grant update (kind, game, level, ref, note, week_start) on gameshub.assignments to authenticated';

  execute 'grant execute on function '
       || 'gameshub.random_code(integer), gameshub.my_student_id(), gameshub.is_student(), gameshub.my_class_id(), gameshub.is_teacher(), '
       || 'gameshub.rotate_class_code(uuid), gameshub.create_link_code(uuid), gameshub.end_link(uuid), '
       || 'gameshub.teacher_consented(), gameshub.teacher_consent_stats(), gameshub.teacher_release(uuid), '
       || 'gameshub.request_family_access(text, uuid, text), gameshub.family_code(boolean), gameshub.my_access_requests(), '
       || 'gameshub.answer_access_request(uuid, boolean, text[], text[]), gameshub.accept_link(text, text, text[]), '
       || 'gameshub.my_consents(), gameshub.set_consent_scope(uuid, text[]), gameshub.revoke_consent(uuid), '
       || 'gameshub.kid_assignments(uuid, text), gameshub.student_context(), gameshub.student_bump(numeric, numeric, integer), '
       || 'gameshub.set_student_pin(uuid, jsonb), gameshub.export_my_class_data(), gameshub.delete_my_data() to authenticated';

  -- ------------------------------------------------------- the login service role
  -- Created by the owner in the Neon console (a LOGIN role with a password that never
  -- enters this repository). It may call three functions and touch no table.
  if exists (select 1 from pg_roles where rolname = 'gameshub_classlogin') then
    execute 'grant usage on schema gameshub to gameshub_classlogin';
    execute 'revoke all on all tables in schema gameshub from gameshub_classlogin';
    execute 'revoke all on all functions in schema gameshub from gameshub_classlogin';
    execute 'grant execute on function gameshub.class_roster(text), gameshub.student_login_begin(text, uuid), '
         || 'gameshub.student_login_ok(uuid, uuid) to gameshub_classlogin';
  end if;

  raise notice 'gameshub: class permissions and policies applied.';
end $outer$;
