-- Classes and teachers (docs/clases-profesorado.md).
--
-- Roles: guardian (exists) and teacher (new). Nothing else. A teacher is an
-- adult with a Google account who declares themself a teacher. Each role only
-- reaches its own scope:
--   * a teacher sees their own classes, the alias-only students of those
--     classes and, ONLY with an active consent of the guardian, the learning
--     progress of a family child. Never nicknames of siblings, never adult data;
--   * a guardian sees consents and requests about their own children, never
--     class data of other children;
--   * a class student (alias + PIN, no Google account, no personal data) only
--     writes their own progress.
--
-- Like 0002, everything here is plpgsql so this file also applies BEFORE the
-- Neon Data API exists (auth.uid() is resolved when a function runs). RLS
-- policies and grants are in ../permissions/ (0001_security, 0003_classes).
--
-- Never stored for a class student: real name, e-mail, birth date, photo.

-- --------------------------------------------------------------------- helpers
-- Random code from a 32 letter alphabet without I, O, 0 and 1 (easy to read
-- aloud in a classroom). 256 % 32 = 0, so the bytes map without bias. The bytes
-- come from gen_random_uuid(), which is cryptographically random, not random().
create or replace function gameshub.random_code(n integer)
returns text language plpgsql volatile as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  hex  text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  out  text := '';
  i    integer;
begin
  if n < 1 or n > 16 then raise exception 'bad code length' using errcode = '22023'; end if;
  for i in 1..n loop
    out := out || substr(alphabet, 1 + (get_byte(decode(substr(hex, 2 * i - 1, 2), 'hex'), 0) % 32), 1);
  end loop;
  return out;
end $$;

-- ------------------------------------------------------------------- the tables
-- A teacher: self declared. `school_note` is an optional free note (for example
-- the school web domain) that the guardian sees next to a request. It is NOT
-- verified: nothing in the app treats it as proof of anything.
create table if not exists gameshub.teachers (
  id           uuid primary key,
  display_name text not null default '' check (char_length(display_name) <= 40),
  school_note  text not null default '' check (char_length(school_note) <= 80),
  created_at   timestamptz not null default now()
);

create table if not exists gameshub.classes (
  id         uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references gameshub.teachers (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 40),
  stage      text not null default 'primaria' check (stage in ('infantil', 'primaria', 'eso', 'other')),
  join_code  text not null unique default gameshub.random_code(6)
             check (join_code ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{6}$'),
  code_open  boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists classes_teacher_idx on gameshub.classes (teacher_id);

-- Alias only profile of a student. `pin` is the same salted PBKDF2 record as the
-- one of a family child (valid_pin). `auth_id` is the identity the login
-- service gives the student (a Neon Auth user without e-mail), set on the first
-- login, never by the client.
create table if not exists gameshub.class_students (
  id           uuid primary key default gen_random_uuid(),
  class_id     uuid not null references gameshub.classes (id) on delete cascade,
  alias        text not null check (alias = btrim(alias) and char_length(alias) between 1 and 16 and alias !~ '[@<>/\\]'),
  avatar       text check (avatar is null or char_length(avatar) <= 8),
  pin          jsonb check (gameshub.valid_pin(pin)),
  has_pin      boolean generated always as (pin is not null and jsonb_typeof(pin) = 'object') stored,
  auth_id      uuid unique,
  xp           numeric not null default 0 check (xp >= 0),
  total_points numeric not null default 0 check (total_points >= 0),
  level        integer not null default 0,
  created_at   timestamptz not null default now()
);
create unique index if not exists class_students_alias_uq on gameshub.class_students (class_id, lower(alias));

create table if not exists gameshub.student_game_stats (
  student_id uuid not null references gameshub.class_students (id) on delete cascade,
  game       text not null check (game ~ '^[A-Za-z0-9_-]{1,40}$'),
  stats      jsonb not null default '{}'::jsonb check (jsonb_typeof(stats) = 'object'),
  daily      jsonb check (gameshub.valid_daily(daily)),
  updated_at timestamptz not null default now(),
  primary key (student_id, game)
);

-- Consent of a guardian: who gave it, what scope, when, until when. The source
-- of truth for what a teacher may read of a family child. Rows are created and
-- changed ONLY by the functions below. Under 14 it is always given by the
-- account holder (the adult); a co-guardian cannot give it.
create table if not exists gameshub.consents (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null,
  pid        text not null,
  teacher_id uuid not null references gameshub.teachers (id) on delete cascade,
  scope      text[] not null check (cardinality(scope) between 1 and 2
                                    and scope <@ array['progress', 'assignments']::text[]),
  source     text not null check (source in ('link', 'request')),
  link_id    uuid,
  request_id uuid,
  given_by   uuid not null,
  given_at   timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid,
  foreign key (owner_id, pid) references gameshub.players (owner_id, pid) on delete cascade
);
create index if not exists consents_owner_idx on gameshub.consents (owner_id);
create index if not exists consents_teacher_idx on gameshub.consents (teacher_id);

-- A teacher offers a link code for a student; the guardian enters it and picks
-- the child and the scope. One link per student.
create table if not exists gameshub.class_links (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references gameshub.classes (id) on delete cascade,
  student_id  uuid not null unique references gameshub.class_students (id) on delete cascade,
  code        text not null unique check (code ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{8}$'),
  expires     timestamptz not null,
  status      text not null default 'offered' check (status in ('offered', 'active', 'revoked')),
  owner_id    uuid,
  pid         text,
  consent_id  uuid,
  created_at  timestamptz not null default now(),
  accepted_at timestamptz,
  revoked_at  timestamptz
);
create index if not exists class_links_class_idx on gameshub.class_links (class_id);

-- A teacher asks a guardian for access to a child, with the guardian's share code.
create table if not exists gameshub.access_requests (
  id         uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references gameshub.teachers (id) on delete cascade,
  owner_id   uuid not null references gameshub.adults (id) on delete cascade,
  class_id   uuid references gameshub.classes (id) on delete set null,
  note       text not null default '' check (char_length(note) <= 80),
  scope      text[] not null default array['progress']::text[]
             check (cardinality(scope) between 1 and 2 and scope <@ array['progress', 'assignments']::text[]),
  status     text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index if not exists access_requests_pending_uq on gameshub.access_requests (teacher_id, owner_id) where status = 'pending';
create index if not exists access_requests_owner_idx on gameshub.access_requests (owner_id);

-- The share code of a guardian (never shows who the children are).
create table if not exists gameshub.family_codes (
  owner_id   uuid primary key references gameshub.adults (id) on delete cascade,
  code       text not null unique check (code ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{8}$'),
  created_at timestamptz not null default now()
);

-- "Tarea de la semana": a game plus a level, a reading text or a book.
create table if not exists gameshub.assignments (
  id         uuid primary key default gen_random_uuid(),
  class_id   uuid not null references gameshub.classes (id) on delete cascade,
  kind       text not null check (kind in ('game', 'reading', 'book')),
  game       text check (game ~ '^[A-Za-z0-9_-]{1,40}$'),
  level      text check (level is null or char_length(level) <= 20),
  ref        text check (ref is null or char_length(ref) <= 60),
  note       text not null default '' check (char_length(note) <= 140),
  week_start date not null default (date_trunc('week', now()))::date,
  created_at timestamptz not null default now(),
  check ((kind = 'game' and game is not null) or (kind in ('reading', 'book') and ref is not null))
);
create index if not exists assignments_class_idx on gameshub.assignments (class_id, week_start);

-- Failed attempts (PIN, link and share codes). A separate table: the counter has
-- to survive the failed request, so those functions answer instead of raising.
create table if not exists gameshub.rate_limits (
  actor text not null,
  kind  text not null,
  fails integer not null default 0,
  since timestamptz not null default now(),
  primary key (actor, kind)
);

-- ---------------------------------------------------------------- who is who
create or replace function gameshub.my_student_id()
returns uuid language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
declare
  r uuid;
begin
  if auth.uid() is null then return null; end if;
  select id into r from gameshub.class_students where auth_id = auth.uid();
  return r;
end $$;

create or replace function gameshub.is_student()
returns boolean language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
begin
  return gameshub.my_student_id() is not null;
end $$;

create or replace function gameshub.my_class_id()
returns uuid language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
declare
  r uuid;
begin
  if auth.uid() is null then return null; end if;
  select class_id into r from gameshub.class_students where auth_id = auth.uid();
  return r;
end $$;

create or replace function gameshub.is_teacher()
returns boolean language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
begin
  return auth.uid() is not null and exists (select 1 from gameshub.teachers t where t.id = auth.uid());
end $$;

-- ----------------------------------------------------------------- rate limits
create or replace function gameshub.rl_blocked(p_actor text, p_kind text, p_max integer, p_window interval)
returns boolean language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
begin
  return exists (
    select 1 from gameshub.rate_limits r
    where r.actor = p_actor and r.kind = p_kind and r.fails >= p_max and r.since + p_window > now()
  );
end $$;

create or replace function gameshub.rl_retry_after(p_actor text, p_kind text, p_window interval)
returns integer language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
declare
  s timestamptz;
begin
  select since into s from gameshub.rate_limits where actor = p_actor and kind = p_kind;
  if s is null then return 0; end if;
  return greatest(0, ceil(extract(epoch from (s + p_window - now()))))::integer;
end $$;

create or replace function gameshub.rl_fail(p_actor text, p_kind text, p_window interval)
returns void language plpgsql security definer set search_path = gameshub, pg_temp as $$
begin
  insert into gameshub.rate_limits (actor, kind, fails, since) values (p_actor, p_kind, 1, now())
  on conflict (actor, kind) do update
    set fails = case when gameshub.rate_limits.since + p_window <= now() then 1 else gameshub.rate_limits.fails + 1 end,
        since = case when gameshub.rate_limits.since + p_window <= now() then now() else gameshub.rate_limits.since end;
end $$;

create or replace function gameshub.rl_reset(p_actor text, p_kind text)
returns void language plpgsql security definer set search_path = gameshub, pg_temp as $$
begin
  delete from gameshub.rate_limits where actor = p_actor and kind = p_kind;
end $$;

-- ------------------------------------------------------------------- triggers
drop trigger if exists teachers_lock on gameshub.teachers;
create trigger teachers_lock before update on gameshub.teachers
  for each row execute function gameshub.lock_keys('id');
drop trigger if exists classes_lock on gameshub.classes;
create trigger classes_lock before update on gameshub.classes
  for each row execute function gameshub.lock_keys('id', 'teacher_id');
drop trigger if exists class_students_lock on gameshub.class_students;
create trigger class_students_lock before update on gameshub.class_students
  for each row execute function gameshub.lock_keys('id', 'class_id');
drop trigger if exists student_game_stats_lock on gameshub.student_game_stats;
create trigger student_game_stats_lock before update on gameshub.student_game_stats
  for each row execute function gameshub.lock_keys('student_id', 'game');
drop trigger if exists assignments_lock on gameshub.assignments;
create trigger assignments_lock before update on gameshub.assignments
  for each row execute function gameshub.lock_keys('id', 'class_id');

-- Size caps against abuse: 20 classes per teacher, 40 students per class, 60
-- assignments per class. Argument: table name and limit.
create or replace function gameshub.cap_rows()
returns trigger language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  n integer;
begin
  if tg_table_name = 'classes' then
    select count(*) into n from gameshub.classes where teacher_id = new.teacher_id;
  elsif tg_table_name = 'class_students' then
    select count(*) into n from gameshub.class_students where class_id = new.class_id;
  else
    select count(*) into n from gameshub.assignments where class_id = new.class_id;
  end if;
  if n >= tg_argv[0]::integer then
    raise exception 'limit reached for %', tg_table_name using errcode = '54000';
  end if;
  return new;
end $$;

drop trigger if exists classes_cap on gameshub.classes;
create trigger classes_cap before insert on gameshub.classes for each row execute function gameshub.cap_rows('20');
drop trigger if exists class_students_cap on gameshub.class_students;
create trigger class_students_cap before insert on gameshub.class_students for each row execute function gameshub.cap_rows('40');
drop trigger if exists assignments_cap on gameshub.assignments;
create trigger assignments_cap before insert on gameshub.assignments for each row execute function gameshub.cap_rows('60');

-- A link that disappears (student or class removed) takes the consent with it:
-- the consent is REVOKED, not deleted, so the guardian keeps the history.
create or replace function gameshub.class_links_after_delete()
returns trigger language plpgsql security definer set search_path = gameshub, pg_temp as $$
begin
  if old.consent_id is not null then
    update gameshub.consents set revoked_at = now(), revoked_by = null
     where id = old.consent_id and revoked_at is null;
  end if;
  return old;
end $$;
drop trigger if exists class_links_cleanup on gameshub.class_links;
create trigger class_links_cleanup after delete on gameshub.class_links
  for each row execute function gameshub.class_links_after_delete();

-- Deleting a family child cuts the links to it (its consents go with it by foreign key).
create or replace function gameshub.players_unlink()
returns trigger language plpgsql security definer set search_path = gameshub, pg_temp as $$
begin
  update gameshub.class_links
     set status = 'revoked', revoked_at = now(), owner_id = null, pid = null, consent_id = null
   where owner_id = old.owner_id and pid = old.pid;
  return old;
end $$;
drop trigger if exists players_unlink on gameshub.players;
create trigger players_unlink after delete on gameshub.players
  for each row execute function gameshub.players_unlink();

-- ------------------------------------------------- teacher: classes and links
-- New code for a class. The old one stops working at once.
create or replace function gameshub.rotate_class_code(p_class uuid)
returns text language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  me uuid := auth.uid();
  c  text;
  n  integer := 0;
begin
  if me is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from gameshub.classes where id = p_class and teacher_id = me) then
    raise exception 'class not available' using errcode = '42501';
  end if;
  loop
    c := gameshub.random_code(6);
    begin
      update gameshub.classes set join_code = c, code_open = true where id = p_class and teacher_id = me;
      exit;
    exception when unique_violation then
      n := n + 1;
      if n > 20 then raise; end if;
    end;
  end loop;
  return c;
end $$;

-- Link code for a student (the guardian types it in the Familia screen).
create or replace function gameshub.create_link_code(p_student uuid)
returns jsonb language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  me uuid := auth.uid();
  cl uuid;
  l  gameshub.class_links%rowtype;
  c  text;
  n  integer := 0;
  exp timestamptz := now() + interval '14 days';
  had boolean;
begin
  if me is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  select s.class_id into cl from gameshub.class_students s
    join gameshub.classes k on k.id = s.class_id where s.id = p_student and k.teacher_id = me;
  if cl is null then raise exception 'student not available' using errcode = '42501'; end if;
  select * into l from gameshub.class_links where student_id = p_student for update;
  had := found;
  if had and l.status = 'active' then
    raise exception 'already linked' using errcode = '42501';
  end if;
  loop
    c := gameshub.random_code(8);
    begin
      if had then
        update gameshub.class_links
           set code = c, expires = exp, status = 'offered', owner_id = null, pid = null, consent_id = null,
               accepted_at = null, revoked_at = null, created_at = now()
         where student_id = p_student;
      else
        insert into gameshub.class_links (class_id, student_id, code, expires) values (cl, p_student, c, exp);
      end if;
      exit;
    exception when unique_violation then
      n := n + 1;
      if n > 20 then raise; end if;
    end;
  end loop;
  return jsonb_build_object('code', c, 'expires', exp);
end $$;

-- The teacher ends a link: the guardian's consent is revoked too.
create or replace function gameshub.end_link(p_student uuid)
returns void language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  me uuid := auth.uid();
  l  gameshub.class_links%rowtype;
begin
  if me is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  select l2.* into l from gameshub.class_links l2
    join gameshub.classes k on k.id = l2.class_id where l2.student_id = p_student and k.teacher_id = me for update of l2;
  if not found then raise exception 'link not available' using errcode = '42501'; end if;
  if l.consent_id is not null then
    update gameshub.consents set revoked_at = now(), revoked_by = me where id = l.consent_id and revoked_at is null;
  end if;
  update gameshub.class_links set status = 'revoked', revoked_at = now(), owner_id = null, pid = null, consent_id = null where id = l.id;
end $$;

-- ------------------------------------------- teacher: what a consent lets them read
-- Active consents of the caller (a teacher). Never the owner's id, never the
-- child's nickname for a link (the teacher already has the alias): for a request
-- the guardian chose to share that child, so its nickname and avatar are shown.
create or replace function gameshub.teacher_consented()
returns table (consent_id uuid, source text, student_id uuid, name text, avatar text, scope text[], given_at timestamptz)
language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
begin
  if auth.uid() is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  return query
    select c.id, c.source, l.student_id,
           case when c.source = 'request' then p.username else null end,
           case when c.source = 'request' then p.avatar else null end,
           c.scope, c.given_at
      from gameshub.consents c
      join gameshub.players p on p.owner_id = c.owner_id and p.pid = c.pid
      left join gameshub.class_links l on l.id = c.link_id and l.status = 'active'
     where c.teacher_id = auth.uid() and c.revoked_at is null
     order by c.given_at;
end $$;

-- Learning progress of the children with an active consent that includes 'progress'.
-- Stats and the daily summary only (what the games store), nothing else of the child.
create or replace function gameshub.teacher_consent_stats()
returns table (consent_id uuid, game text, stats jsonb, daily jsonb)
language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
begin
  if auth.uid() is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  return query
    select c.id, s.game, s.stats, s.daily
      from gameshub.consents c
      join gameshub.player_game_stats s on s.owner_id = c.owner_id and s.pid = c.pid
     where c.teacher_id = auth.uid() and c.revoked_at is null and 'progress' = any (c.scope)
     order by c.id, s.game;
end $$;

-- A teacher stops receiving access to a child.
create or replace function gameshub.teacher_release(p_consent uuid)
returns void language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  me uuid := auth.uid();
  c  gameshub.consents%rowtype;
begin
  if me is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into c from gameshub.consents where id = p_consent and teacher_id = me and revoked_at is null for update;
  if not found then raise exception 'consent not available' using errcode = '42501'; end if;
  update gameshub.consents set revoked_at = now(), revoked_by = me where id = c.id;
  update gameshub.class_links set status = 'revoked', revoked_at = now(), owner_id = null, pid = null, consent_id = null where consent_id = c.id;
end $$;

-- ----------------------------------------------- teacher: request with a share code
create or replace function gameshub.request_family_access(p_code text, p_class uuid default null, p_note text default '')
returns jsonb language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  me uuid := auth.uid();
  o  uuid;
  v_code text := upper(btrim(coalesce(p_code, '')));
begin
  if me is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not gameshub.is_teacher() then raise exception 'not a teacher' using errcode = '42501'; end if;
  if gameshub.rl_blocked(me::text, 'family_code', 10, interval '1 hour') then
    return jsonb_build_object('ok', false, 'reason', 'locked', 'retry_after', gameshub.rl_retry_after(me::text, 'family_code', interval '1 hour'));
  end if;
  select owner_id into o from gameshub.family_codes where family_codes.code = v_code;
  if o is null or o = me then
    perform gameshub.rl_fail(me::text, 'family_code', interval '1 hour');
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  if p_class is not null and not exists (select 1 from gameshub.classes where id = p_class and teacher_id = me) then
    raise exception 'class not available' using errcode = '42501';
  end if;
  insert into gameshub.access_requests (teacher_id, owner_id, class_id, note)
  values (me, o, p_class, left(coalesce(p_note, ''), 80))
  on conflict (teacher_id, owner_id) where status = 'pending' do nothing;
  return jsonb_build_object('ok', true);
end $$;

-- ------------------------------------------------------------------- guardian
-- The share code of the caller's family. Creates it on first use; p_rotate makes a new one.
create or replace function gameshub.family_code(p_rotate boolean default false)
returns text language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  me uuid := auth.uid();
  c  text;
  n  integer := 0;
begin
  if me is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from gameshub.adults where id = me) then raise exception 'no account' using errcode = '42501'; end if;
  select code into c from gameshub.family_codes where owner_id = me;
  if c is not null and not coalesce(p_rotate, false) then return c; end if;
  loop
    c := gameshub.random_code(8);
    begin
      insert into gameshub.family_codes (owner_id, code) values (me, c)
      on conflict (owner_id) do update set code = excluded.code, created_at = now();
      exit;
    exception when unique_violation then
      n := n + 1;
      if n > 20 then raise; end if;
    end;
  end loop;
  return c;
end $$;

-- Pending requests for the caller's family, with who is asking.
create or replace function gameshub.my_access_requests()
returns table (id uuid, teacher_name text, school_note text, class_name text, note text, scope text[], created_at timestamptz)
language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
begin
  if auth.uid() is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  return query
    select r.id, t.display_name, t.school_note, k.name, r.note, r.scope, r.created_at
      from gameshub.access_requests r
      join gameshub.teachers t on t.id = r.teacher_id
      left join gameshub.classes k on k.id = r.class_id
     where r.owner_id = auth.uid() and r.status = 'pending'
     order by r.created_at;
end $$;

-- Accept (with the children chosen and the scope chosen, never wider than asked) or decline.
create or replace function gameshub.answer_access_request(p_request uuid, p_accept boolean, p_pids text[] default '{}', p_scope text[] default null)
returns integer language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  me uuid := auth.uid();
  r  gameshub.access_requests%rowtype;
  sc text[];
  v_pid text;
  n  integer := 0;
begin
  if me is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into r from gameshub.access_requests where id = p_request and owner_id = me and status = 'pending' for update;
  if not found then raise exception 'request not available' using errcode = '42501'; end if;
  if not coalesce(p_accept, false) then
    update gameshub.access_requests set status = 'declined', decided_at = now() where id = r.id;
    return 0;
  end if;
  sc := coalesce(p_scope, r.scope);
  if cardinality(sc) < 1 or not (sc <@ r.scope) then raise exception 'scope wider than requested' using errcode = '42501'; end if;
  if p_pids is null or cardinality(p_pids) < 1 then raise exception 'choose at least one child' using errcode = '22023'; end if;
  foreach v_pid in array p_pids loop
    if not exists (select 1 from gameshub.players where owner_id = me and players.pid = v_pid) then
      raise exception 'child not available' using errcode = '42501';
    end if;
    insert into gameshub.consents (owner_id, pid, teacher_id, scope, source, request_id, given_by)
    values (me, v_pid, r.teacher_id, sc, 'request', r.id, me);
    n := n + 1;
  end loop;
  update gameshub.access_requests set status = 'accepted', decided_at = now() where id = r.id;
  return n;
end $$;

-- The guardian enters the link code of a student and chooses the child and the scope.
create or replace function gameshub.accept_link(p_code text, p_pid text, p_scope text[] default array['progress']::text[])
returns jsonb language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  me uuid := auth.uid();
  l  gameshub.class_links%rowtype;
  t  uuid;
  cid uuid;
  v_code text := upper(btrim(coalesce(p_code, '')));
begin
  if me is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  if gameshub.rl_blocked(me::text, 'link_code', 10, interval '1 hour') then
    return jsonb_build_object('ok', false, 'reason', 'locked', 'retry_after', gameshub.rl_retry_after(me::text, 'link_code', interval '1 hour'));
  end if;
  select * into l from gameshub.class_links where class_links.code = v_code and status = 'offered' and expires > now() for update;
  if not found then
    perform gameshub.rl_fail(me::text, 'link_code', interval '1 hour');
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  if p_scope is null or cardinality(p_scope) < 1 or not (p_scope <@ array['progress', 'assignments']::text[]) then
    raise exception 'invalid scope' using errcode = '22023';
  end if;
  if not exists (select 1 from gameshub.players where owner_id = me and players.pid = p_pid) then
    raise exception 'child not available' using errcode = '42501';
  end if;
  select teacher_id into t from gameshub.classes where id = l.class_id;
  insert into gameshub.consents (owner_id, pid, teacher_id, scope, source, link_id, given_by)
  values (me, p_pid, t, p_scope, 'link', l.id, me) returning id into cid;
  update gameshub.class_links
     set status = 'active', owner_id = me, pid = p_pid, consent_id = cid, accepted_at = now()
   where id = l.id;
  return jsonb_build_object('ok', true, 'consent_id', cid);
end $$;

-- Consents the caller gave (active and revoked), with the teacher who holds them.
create or replace function gameshub.my_consents()
returns table (id uuid, pid text, kid_name text, teacher_name text, school_note text, class_name text, scope text[],
               source text, given_at timestamptz, revoked_at timestamptz)
language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
begin
  if auth.uid() is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  return query
    select c.id, c.pid, p.username, t.display_name, t.school_note, k.name, c.scope, c.source, c.given_at, c.revoked_at
      from gameshub.consents c
      join gameshub.players p on p.owner_id = c.owner_id and p.pid = c.pid
      join gameshub.teachers t on t.id = c.teacher_id
      left join gameshub.class_links l on l.id = c.link_id
      left join gameshub.classes k on k.id = l.class_id
     where c.owner_id = auth.uid()
     order by c.given_at desc;
end $$;

-- The guardian changes what the teacher sees (only while the consent is active).
create or replace function gameshub.set_consent_scope(p_consent uuid, p_scope text[])
returns void language plpgsql security definer set search_path = gameshub, pg_temp as $$
begin
  if auth.uid() is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_scope is null or cardinality(p_scope) < 1 or not (p_scope <@ array['progress', 'assignments']::text[]) then
    raise exception 'invalid scope' using errcode = '22023';
  end if;
  update gameshub.consents set scope = p_scope where id = p_consent and owner_id = auth.uid() and revoked_at is null;
  if not found then raise exception 'consent not available' using errcode = '42501'; end if;
end $$;

-- Revoke: effective at once, because every teacher read checks revoked_at.
create or replace function gameshub.revoke_consent(p_consent uuid)
returns void language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  me uuid := auth.uid();
begin
  if me is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  update gameshub.consents set revoked_at = now(), revoked_by = me where id = p_consent and owner_id = me and revoked_at is null;
  if not found then raise exception 'consent not available' using errcode = '42501'; end if;
  update gameshub.class_links set status = 'revoked', revoked_at = now(), owner_id = null, pid = null, consent_id = null where consent_id = p_consent;
end $$;

-- Tasks of the weeks for a child whose guardian allowed 'assignments' (links only: a request has no class).
create or replace function gameshub.kid_assignments(p_owner uuid, p_pid text)
returns table (id uuid, kind text, game text, level text, ref text, note text, week_start date, class_name text)
language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
begin
  if auth.uid() is null or gameshub.is_student() or not gameshub.can_read_kids(p_owner) then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  return query
    select a.id, a.kind, a.game, a.level, a.ref, a.note, a.week_start, k.name
      from gameshub.consents c
      join gameshub.class_links l on l.id = c.link_id and l.status = 'active'
      join gameshub.classes k on k.id = l.class_id
      join gameshub.assignments a on a.class_id = k.id
     where c.owner_id = p_owner and c.pid = p_pid and c.revoked_at is null and 'assignments' = any (c.scope)
       and a.week_start >= (date_trunc('week', now()))::date - 7
     order by a.week_start desc, a.created_at desc;
end $$;

-- ------------------------------------------------------------------- the student
-- What a student session needs: their profile, their class name and the tasks of
-- this and the previous week. Nothing about other students.
create or replace function gameshub.student_context()
returns jsonb language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
declare
  s gameshub.class_students%rowtype;
  k gameshub.classes%rowtype;
begin
  select * into s from gameshub.class_students where auth_id = auth.uid();
  if not found then raise exception 'not a student session' using errcode = '42501'; end if;
  select * into k from gameshub.classes where id = s.class_id;
  return jsonb_build_object(
    'student', jsonb_build_object('id', s.id, 'alias', s.alias, 'avatar', s.avatar, 'xp', s.xp, 'total_points', s.total_points, 'level', s.level),
    'class', jsonb_build_object('id', k.id, 'name', k.name),
    'assignments', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'game', a.game, 'level', a.level, 'ref', a.ref,
                                          'note', a.note, 'week_start', a.week_start) order by a.week_start desc, a.created_at desc)
        from gameshub.assignments a
       where a.class_id = s.class_id and a.week_start >= (date_trunc('week', now()))::date - 7), '[]'::jsonb));
end $$;

-- Atomic XP and points of the student (the student has no update right on the row).
create or replace function gameshub.student_bump(p_xp numeric, p_points numeric, p_level integer default null)
returns jsonb language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  r record;
begin
  if coalesce(p_xp, 0) < 0 or coalesce(p_points, 0) < 0 then raise exception 'negative increment' using errcode = '22023'; end if;
  update gameshub.class_students
     set xp = xp + coalesce(p_xp, 0), total_points = total_points + coalesce(p_points, 0), level = coalesce(p_level, level)
   where auth_id = auth.uid()
  returning xp, total_points, level into r;
  if not found then raise exception 'not a student session' using errcode = '42501'; end if;
  return jsonb_build_object('xp', r.xp, 'total_points', r.total_points, 'level', r.level);
end $$;

-- ------------------------------------------- login service (role gameshub_classlogin)
-- The classroom sign in cannot happen inside the database: the Data API only
-- accepts a JWT of Neon Auth and a student has no Google account. A small
-- login service (docs/clases-profesorado.md, phase 2) calls these three
-- functions with its own database role, verifies the PIN and asks Neon Auth for
-- a short session of the student. The SQL side owns everything that must not
-- be bypassed: the roster, the lock after failed PINs and the binding of the
-- student to one auth identity.

-- Picker data for a class code: alias and avatar of the students that have a PIN. Null when
-- the code does not exist or is closed (same answer, so a code cannot be probed).
create or replace function gameshub.class_roster(p_code text)
returns jsonb language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
declare
  k gameshub.classes%rowtype;
begin
  select * into k from gameshub.classes where join_code = upper(btrim(coalesce(p_code, ''))) and code_open;
  if not found then return null; end if;
  return jsonb_build_object('class_name', k.name, 'students', coalesce((
    select jsonb_agg(jsonb_build_object('id', s.id, 'alias', s.alias, 'avatar', s.avatar) order by lower(s.alias))
      from gameshub.class_students s where s.class_id = k.id and s.has_pin), '[]'::jsonb));
end $$;

-- Starts a PIN attempt. The attempt is counted BEFORE the PIN is checked (so a service that
-- never reports the result still pays for it) and the lock is 5 attempts in 15 minutes.
-- Returns the PIN record to the login service only; a client never reaches this function.
create or replace function gameshub.student_login_begin(p_code text, p_student uuid)
returns jsonb language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  s gameshub.class_students%rowtype;
  k gameshub.classes%rowtype;
begin
  select k2.* into k from gameshub.classes k2
   where k2.join_code = upper(btrim(coalesce(p_code, ''))) and k2.code_open;
  if found then
    select * into s from gameshub.class_students cs where cs.id = p_student and cs.class_id = k.id and cs.has_pin;
  end if;
  if not found then return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  if gameshub.rl_blocked(s.id::text, 'pin', 5, interval '15 minutes') then
    return jsonb_build_object('ok', false, 'reason', 'locked', 'retry_after', gameshub.rl_retry_after(s.id::text, 'pin', interval '15 minutes'));
  end if;
  perform gameshub.rl_fail(s.id::text, 'pin', interval '15 minutes');
  return jsonb_build_object('ok', true, 'student_id', s.id, 'alias', s.alias, 'avatar', s.avatar, 'auth_id', s.auth_id, 'pin', s.pin,
                            'class_id', k.id, 'class_name', k.name);
end $$;

-- The PIN was right: clear the counter and bind the student to its auth identity (once).
create or replace function gameshub.student_login_ok(p_student uuid, p_auth uuid)
returns void language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  cur uuid;
begin
  select auth_id into cur from gameshub.class_students where id = p_student for update;
  if not found then raise exception 'student not available' using errcode = '42501'; end if;
  if cur is not null and cur is distinct from p_auth then raise exception 'student already bound' using errcode = '42501'; end if;
  if p_auth is null then raise exception 'auth id required' using errcode = '22023'; end if;
  update gameshub.class_students set auth_id = p_auth where id = p_student and auth_id is null;
  perform gameshub.rl_reset(p_student::text, 'pin');
end $$;

-- A teacher resets a PIN: the lock of that student is cleared too.
create or replace function gameshub.set_student_pin(p_student uuid, p_pin jsonb)
returns void language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  me uuid := auth.uid();
begin
  if me is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_pin is not null and not gameshub.valid_pin(p_pin) then raise exception 'invalid pin record' using errcode = '22023'; end if;
  update gameshub.class_students s set pin = p_pin
   where s.id = p_student and exists (select 1 from gameshub.classes k where k.id = s.class_id and k.teacher_id = me);
  if not found then raise exception 'student not available' using errcode = '42501'; end if;
  perform gameshub.rl_reset(p_student::text, 'pin');
end $$;

-- ------------------------------------------------------ erasure and portability
-- Replaces the 0002 version: it also removes everything of the teacher (classes,
-- students and their progress, assignments, links, requests, consents they hold)
-- and the share code, requests and consents of the guardian side (by foreign key).
create or replace function gameshub.delete_my_data()
returns void language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  delete from gameshub.guardians where guardian_id = me;
  delete from gameshub.invites where owner_id = me;
  delete from gameshub.teachers where id = me;
  delete from gameshub.rate_limits where actor = me::text;
  -- children, stats, leaderboard, nicknames, family code, consents and requests of my family go with it (on delete cascade)
  delete from gameshub.adults where id = me;
end $$;

-- GDPR access and portability for the class side: everything the caller holds as a
-- teacher and as a guardian, in one object. Aliases and progress of students are the
-- teacher's data to export; the guardian gets consents, requests and links of their own children.
create or replace function gameshub.export_my_class_data()
returns jsonb language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
declare
  me uuid := auth.uid();
  out jsonb := '{}'::jsonb;
begin
  if me is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  out := out || jsonb_build_object('teacher', (select to_jsonb(t) - 'id' from gameshub.teachers t where t.id = me));
  out := out || jsonb_build_object('classes', coalesce((
    select jsonb_agg(jsonb_build_object(
      'name', k.name, 'stage', k.stage, 'join_code', k.join_code, 'code_open', k.code_open, 'created_at', k.created_at,
      'students', coalesce((select jsonb_agg(jsonb_build_object('alias', s.alias, 'avatar', s.avatar, 'has_pin', s.has_pin, 'xp', s.xp,
                              'total_points', s.total_points, 'level', s.level,
                              'games', coalesce((select jsonb_object_agg(g.game, g.stats) from gameshub.student_game_stats g where g.student_id = s.id), '{}'::jsonb))
                            order by lower(s.alias)) from gameshub.class_students s where s.class_id = k.id), '[]'::jsonb),
      'assignments', coalesce((select jsonb_agg(jsonb_build_object('kind', a.kind, 'game', a.game, 'level', a.level, 'ref', a.ref, 'note', a.note, 'week_start', a.week_start)
                                 order by a.week_start) from gameshub.assignments a where a.class_id = k.id), '[]'::jsonb)))
    from gameshub.classes k where k.teacher_id = me), '[]'::jsonb));
  out := out || jsonb_build_object('requests_sent', coalesce((
    select jsonb_agg(jsonb_build_object('status', r.status, 'note', r.note, 'scope', r.scope, 'created_at', r.created_at, 'decided_at', r.decided_at))
      from gameshub.access_requests r where r.teacher_id = me), '[]'::jsonb));
  out := out || jsonb_build_object('consents_held', coalesce((
    select jsonb_agg(jsonb_build_object('scope', c.scope, 'source', c.source, 'given_at', c.given_at, 'revoked_at', c.revoked_at))
      from gameshub.consents c where c.teacher_id = me), '[]'::jsonb));
  out := out || jsonb_build_object('consents_given', coalesce((
    select jsonb_agg(jsonb_build_object('pid', c.pid, 'teacher', t.display_name, 'school_note', t.school_note, 'scope', c.scope,
                                        'source', c.source, 'given_at', c.given_at, 'revoked_at', c.revoked_at) order by c.given_at)
      from gameshub.consents c join gameshub.teachers t on t.id = c.teacher_id where c.owner_id = me), '[]'::jsonb));
  out := out || jsonb_build_object('requests_received', coalesce((
    select jsonb_agg(jsonb_build_object('teacher', t.display_name, 'status', r.status, 'scope', r.scope, 'created_at', r.created_at, 'decided_at', r.decided_at))
      from gameshub.access_requests r join gameshub.teachers t on t.id = r.teacher_id where r.owner_id = me), '[]'::jsonb));
  out := out || jsonb_build_object('family_code', (select code from gameshub.family_codes where owner_id = me));
  return out;
end $$;
