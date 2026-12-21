-- UC-GH-509 (abuse cases, threat model "child sign-in"): child_bump only rejected negative values, so a child session
-- could add any amount of progress in one call. Same per-write ceilings as firestore.rules (MAX_STEP_XP 20000,
-- MAX_STEP_POINTS 100000, level 1..1000, counters 1e9). Signature unchanged, so the grants of permissions/0004 stay.
-- A per-minute budget per child is the next step (needs the attempt log as source of truth, audit O-03).
create or replace function gameshub.child_bump(p_xp numeric, p_points numeric, p_level integer default null)
returns jsonb language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  r record;
begin
  if coalesce(p_xp, 0) < 0 or coalesce(p_points, 0) < 0 then raise exception 'negative increment' using errcode = '22023'; end if;
  if coalesce(p_xp, 0) > 20000 or coalesce(p_points, 0) > 100000 then raise exception 'increment too large' using errcode = '22023'; end if;
  if p_level is not null and (p_level < 1 or p_level > 1000) then raise exception 'level out of range' using errcode = '22023'; end if;
  update gameshub.players
     set xp = least(xp + coalesce(p_xp, 0), 1000000000),
         total_points = least(total_points + coalesce(p_points, 0), 1000000000),
         level = coalesce(p_level, level)
   where auth_id = auth.uid()
  returning xp, total_points, level into r;
  if not found then raise exception 'not a child session' using errcode = '42501'; end if;
  return jsonb_build_object('xp', r.xp, 'total_points', r.total_points, 'level', r.level);
end $$;
