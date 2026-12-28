-- Child sign in for families, and the limit of children per guardian (docs/core-platform.md, phase 1).
--
-- A child of a family gets its own session: username (the nickname key already reserved by
-- create_player) + PIN or short password. Like the class login (0003) the secret is checked by a small
-- login service OUTSIDE the database; SQL owns what must not be bypassed: the lock after failed
-- attempts, the one time binding of the child to a Neon Auth identity, and the limit of children.
--
-- Decisions (Endika, 2026-12-19): at most 3 children per guardian; more only after a manual request
-- that an administrator approves; the child secret is a PIN or a short password chosen by the guardian.
-- Migrations are immutable: this file is new, nothing before it is edited.

-- ------------------------------------------------------------- identity of a child
alter table gameshub.players add column if not exists auth_id uuid unique;
alter table gameshub.players add column if not exists pin_kind text not null default 'pin'
  check (pin_kind in ('pin', 'phrase'));

-- auth_id is written only by child_login_ok (security definer). Nobody editing the row (owner or guardian
-- through the Data API) may bind, unbind or move an identity: a guardian could otherwise hijack a session.
create or replace function gameshub.players_lock_auth()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anonymous')
     and (case when tg_op = 'INSERT' then new.auth_id is not null else new.auth_id is distinct from old.auth_id end) then
    raise exception 'column auth_id cannot be changed' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists players_lock_auth on gameshub.players;
create trigger players_lock_auth before insert or update on gameshub.players
  for each row execute function gameshub.players_lock_auth();

-- A new secret clears the lock of that child (the guardian is fixing a forgotten PIN).
create or replace function gameshub.players_credential_changed()
returns trigger language plpgsql security definer set search_path = gameshub, pg_temp as $$
begin
  if new.pin is distinct from old.pin or new.pin_kind is distinct from old.pin_kind then
    perform gameshub.rl_reset(new.pid, 'childpin');
  end if;
  return new;
end $$;
drop trigger if exists players_credential_changed on gameshub.players;
create trigger players_credential_changed after update on gameshub.players
  for each row execute function gameshub.players_credential_changed();

-- ----------------------------------------------------------- limit of children
-- Default 3. A row here raises it for one family; only an administrator writes it (through
-- answer_limit_request). 12 is a hard ceiling, so a typo cannot open the door.
create table if not exists gameshub.child_limits (
  owner_id     uuid primary key references gameshub.adults (id) on delete cascade,
  max_children integer not null check (max_children between 1 and 12),
  set_by       uuid,
  set_at       timestamptz not null default now()
);

create or replace function gameshub.child_limit(p_owner uuid)
returns integer language sql stable security definer set search_path = gameshub, pg_temp as $$
  select coalesce((select max_children from gameshub.child_limits where owner_id = p_owner), 3)
$$;

-- Counted in the database, never only in the client. The adult row is locked so that two
-- inserts at the same time cannot both pass.
create or replace function gameshub.players_limit()
returns trigger language plpgsql security definer set search_path = gameshub, pg_temp as $$
begin
  if new.kind = 'child' then
    perform 1 from gameshub.adults where id = new.owner_id for update;
    if (select count(*) from gameshub.players p where p.owner_id = new.owner_id and p.kind = 'child')
         >= gameshub.child_limit(new.owner_id) then
      raise exception 'child limit reached' using errcode = '54000';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists players_limit on gameshub.players;
create trigger players_limit before insert on gameshub.players
  for each row execute function gameshub.players_limit();

-- A request for more children. The guardian writes a note; proof of kinship is checked by the
-- administrator outside the app and is never stored here (docs/core-platform.md).
create table if not exists gameshub.child_limit_requests (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references gameshub.adults (id) on delete cascade,
  wanted      integer not null check (wanted between 4 and 12),
  note        text not null default '' check (char_length(note) <= 500),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now(),
  answered_at timestamptz,
  answered_by uuid
);
create unique index if not exists child_limit_requests_one_pending on gameshub.child_limit_requests (owner_id) where status = 'pending';
create index if not exists child_limit_requests_status_idx on gameshub.child_limit_requests (status, created_at);

create or replace function gameshub.request_more_children(p_wanted integer, p_note text default '')
returns uuid language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  me uuid := auth.uid();
  rid uuid;
begin
  if me is null or gameshub.is_student() or gameshub.is_child() then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from gameshub.adults where id = me) then raise exception 'no family account' using errcode = '42501'; end if;
  if p_wanted is null or p_wanted <= gameshub.child_limit(me) or p_wanted > 12 then
    raise exception 'wanted must be above the current limit and at most 12' using errcode = '22023';
  end if;
  insert into gameshub.child_limit_requests (owner_id, wanted, note)
  values (me, p_wanted, left(coalesce(p_note, ''), 500))
  returning id into rid;                                         -- a second pending request hits the unique index (23505)
  return rid;
end $$;

-- Administrator only.
create or replace function gameshub.answer_limit_request(p_request uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  r gameshub.child_limit_requests%rowtype;
begin
  if not gameshub.is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  select * into r from gameshub.child_limit_requests where id = p_request and status = 'pending' for update;
  if not found then raise exception 'request not available' using errcode = '42501'; end if;
  update gameshub.child_limit_requests
     set status = case when p_approve then 'approved' else 'rejected' end, answered_at = now(), answered_by = auth.uid()
   where id = r.id;
  if p_approve then
    insert into gameshub.child_limits (owner_id, max_children, set_by) values (r.owner_id, r.wanted, auth.uid())
    on conflict (owner_id) do update set max_children = excluded.max_children, set_by = excluded.set_by, set_at = now();
  end if;
end $$;

-- What the guardian sees: the limit, how many children exist, and the pending request if any.
create or replace function gameshub.my_child_limit()
returns jsonb language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
declare
  me uuid := auth.uid();
begin
  if me is null or gameshub.is_student() or gameshub.is_child() then raise exception 'not authenticated' using errcode = '28000'; end if;
  return jsonb_build_object(
    'max', gameshub.child_limit(me),
    'used', (select count(*) from gameshub.players p where p.owner_id = me and p.kind = 'child'),
    'pending', (select jsonb_build_object('id', q.id, 'wanted', q.wanted) from gameshub.child_limit_requests q
                 where q.owner_id = me and q.status = 'pending'));
end $$;

-- ---------------------------------------------------------------- who is a child
create or replace function gameshub.my_child_pid()
returns text language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
declare
  r text;
begin
  if auth.uid() is null then return null; end if;
  select pid into r from gameshub.players where auth_id = auth.uid();
  return r;
end $$;

create or replace function gameshub.my_child_owner()
returns uuid language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
declare
  r uuid;
begin
  if auth.uid() is null then return null; end if;
  select owner_id into r from gameshub.players where auth_id = auth.uid();
  return r;
end $$;

create or replace function gameshub.is_child()
returns boolean language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
begin
  return gameshub.my_child_pid() is not null;
end $$;

-- A child session adds progress to ITS OWN profile only, never negative.
create or replace function gameshub.child_bump(p_xp numeric, p_points numeric, p_level integer default null)
returns jsonb language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  r record;
begin
  if coalesce(p_xp, 0) < 0 or coalesce(p_points, 0) < 0 then raise exception 'negative increment' using errcode = '22023'; end if;
  update gameshub.players
     set xp = xp + coalesce(p_xp, 0), total_points = total_points + coalesce(p_points, 0), level = coalesce(p_level, level)
   where auth_id = auth.uid()
  returning xp, total_points, level into r;
  if not found then raise exception 'not a child session' using errcode = '42501'; end if;
  return jsonb_build_object('xp', r.xp, 'total_points', r.total_points, 'level', r.level);
end $$;

-- A guardian (owner or edit guardian) clears the lock of a child without changing the secret.
create or replace function gameshub.unlock_child(p_pid text)
returns void language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  o uuid;
begin
  select owner_id into o from gameshub.players where pid = p_pid;
  if o is null or not gameshub.can_edit_kids(o) then raise exception 'child not available' using errcode = '42501'; end if;
  perform gameshub.rl_reset(p_pid, 'childpin');
end $$;

-- ------------------------------------------ login service (role gameshub_childlogin)
-- Same shape as the class login. Two functions, no table. The attempt is counted BEFORE the secret is
-- checked, so a service that never reports the result still pays for it. A login that does not exist is
-- counted and locked the same way (actor = hash of the login), so "locked" does not reveal which
-- usernames exist. 5 failures lock for 15 minutes; the guardian can unlock at once.
create or replace function gameshub.child_login_begin(p_login text)
returns jsonb language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  k text := lower(btrim(coalesce(p_login, '')));
  p gameshub.players%rowtype;
  actor text;
begin
  if k = '' or char_length(k) > 60 then return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  select * into p from gameshub.players where nickname_key = k and pin is not null and kind = 'child';
  actor := case when found then p.pid else 'x:' || md5(k) end;
  if gameshub.rl_blocked(actor, 'childpin', 5, interval '15 minutes') then
    return jsonb_build_object('ok', false, 'reason', 'locked', 'retry_after', gameshub.rl_retry_after(actor, 'childpin', interval '15 minutes'));
  end if;
  perform gameshub.rl_fail(actor, 'childpin', interval '15 minutes');
  if p.pid is null then return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  return jsonb_build_object('ok', true, 'pid', p.pid, 'owner_id', p.owner_id, 'username', p.username, 'avatar', p.avatar,
                            'auth_id', p.auth_id, 'pin', p.pin, 'pin_kind', p.pin_kind);
end $$;

-- The secret was right: clear the counter and bind the child to its auth identity (once).
create or replace function gameshub.child_login_ok(p_pid text, p_auth uuid)
returns void language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  cur uuid;
begin
  select auth_id into cur from gameshub.players where pid = p_pid for update;
  if not found then raise exception 'child not available' using errcode = '42501'; end if;
  if p_auth is null then raise exception 'auth id required' using errcode = '22023'; end if;
  if cur is not null and cur is distinct from p_auth then raise exception 'child already bound' using errcode = '42501'; end if;
  update gameshub.players set auth_id = p_auth where pid = p_pid and auth_id is null;
  perform gameshub.rl_reset(p_pid, 'childpin');
end $$;
