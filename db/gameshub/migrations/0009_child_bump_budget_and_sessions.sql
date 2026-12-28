-- UC-GH-509 (budget) and UC-GH-513 (ending a child's sessions).
--
-- 1. child_bump had a ceiling per call (0007) but no ceiling over time: a stolen or scripted child session could call it in a
--    loop. Now each child has a budget per minute (20000 xp, 100000 points, the same figures as one maximal call), kept in one
--    row per child. A refused call raises, so its amounts are rolled back with it and do not eat the budget.
-- 2. A child session is a Neon Auth identity bound to the player (players.auth_id). Ending it means unbinding it: from then on
--    child_bump, my_child_pid and every child policy see nobody. Two ways in: end_child_sessions(pid) for a guardian, and
--    automatically when the secret changes (a reset PIN must not leave an old session alive). The child signs in again with
--    the new secret and binds a new identity.
create table if not exists gameshub.child_bump_budget (
  pid    text primary key references gameshub.players (pid) on delete cascade,
  bucket timestamptz not null,
  xp     numeric not null default 0,
  points numeric not null default 0
);

create or replace function gameshub.child_bump(p_xp numeric, p_points numeric, p_level integer default null)
returns jsonb language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  r record;
  who text;
  b gameshub.child_bump_budget%rowtype;
  this_minute timestamptz := date_trunc('minute', now());
begin
  if coalesce(p_xp, 0) < 0 or coalesce(p_points, 0) < 0 then raise exception 'negative increment' using errcode = '22023'; end if;
  if coalesce(p_xp, 0) > 20000 or coalesce(p_points, 0) > 100000 then raise exception 'increment too large' using errcode = '22023'; end if;
  if p_level is not null and (p_level < 1 or p_level > 1000) then raise exception 'level out of range' using errcode = '22023'; end if;
  select pid into who from gameshub.players where auth_id = auth.uid();
  if who is null then raise exception 'not a child session' using errcode = '42501'; end if;

  insert into gameshub.child_bump_budget as t (pid, bucket, xp, points)
  values (who, this_minute, coalesce(p_xp, 0), coalesce(p_points, 0))
  on conflict (pid) do update
     set bucket = this_minute,
         xp     = case when t.bucket = this_minute then t.xp + excluded.xp else excluded.xp end,
         points = case when t.bucket = this_minute then t.points + excluded.points else excluded.points end
  returning * into b;
  if b.xp > 20000 or b.points > 100000 then raise exception 'rate budget exceeded' using errcode = '54000'; end if;

  update gameshub.players
     set xp = least(xp + coalesce(p_xp, 0), 1000000000),
         total_points = least(total_points + coalesce(p_points, 0), 1000000000),
         level = coalesce(p_level, level)
   where pid = who
  returning xp, total_points, level into r;
  return jsonb_build_object('xp', r.xp, 'total_points', r.total_points, 'level', r.level);
end $$;

-- A guardian (owner or edit guardian) ends every session of a child.
create or replace function gameshub.end_child_sessions(p_pid text)
returns boolean language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  o uuid;
  n integer;
begin
  select owner_id into o from gameshub.players where pid = p_pid and kind = 'child';
  if o is null or not gameshub.can_edit_kids(o) then raise exception 'child not available' using errcode = '42501'; end if;
  update gameshub.players set auth_id = null where pid = p_pid and auth_id is not null;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- A new secret clears the lock (0005) and now also ends the sessions opened with the old one.
create or replace function gameshub.players_credential_changed()
returns trigger language plpgsql security definer set search_path = gameshub, pg_temp as $$
begin
  if new.pin is distinct from old.pin or new.pin_kind is distinct from old.pin_kind then
    perform gameshub.rl_reset(new.pid, 'childpin');
    if new.auth_id is not null then
      update gameshub.players set auth_id = null where pid = new.pid;
    end if;
  end if;
  return new;
end $$;
