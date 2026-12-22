-- Permissions and policies of the child sign in (migration 0005_child_login.sql), for the role
-- `authenticated` of the Neon Data API. Same style as 0002 and 0003: reapplied on every run, deny by
-- default, inside a guard block that does nothing until the Data API exists. Runs AFTER 0003 (file order).
--
-- A child session (a Neon Auth user bound to one players row) sees and writes only its own row of progress.
-- RESTRICTIVE policies close every other family table to it, so a permissive policy elsewhere can never open
-- them; players and player_game_stats get a narrow self policy instead.

do $outer$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    raise notice 'Role authenticated does not exist: the Neon Data API is not enabled. Child permissions not applied.';
    return;
  end if;
  if to_regprocedure('auth.uid()') is null then
    raise notice 'auth.uid() is missing (provided by the Data API). Child policies not applied.';
    return;
  end if;

  drop policy if exists child_bump_budget_closed    on gameshub.child_bump_budget;
  drop policy if exists players_child_read          on gameshub.players;
  drop policy if exists player_stats_child_read     on gameshub.player_game_stats;
  drop policy if exists player_stats_child_insert   on gameshub.player_game_stats;
  drop policy if exists player_stats_child_update   on gameshub.player_game_stats;
  drop policy if exists no_children_adults          on gameshub.adults;
  drop policy if exists no_children_adult_stats     on gameshub.adult_game_stats;
  drop policy if exists no_children_invites         on gameshub.invites;
  drop policy if exists no_children_guardians       on gameshub.guardians;
  drop policy if exists no_children_nicknames       on gameshub.nicknames;
  drop policy if exists no_children_leaderboard     on gameshub.leaderboard;
  drop policy if exists no_children_players_ins     on gameshub.players;
  drop policy if exists no_children_players_upd     on gameshub.players;
  drop policy if exists no_children_players_del     on gameshub.players;
  drop policy if exists no_children_limit_requests  on gameshub.child_limit_requests;
  drop policy if exists limit_requests_own_read     on gameshub.child_limit_requests;
  drop policy if exists limits_own_read             on gameshub.child_limits;

  -- a child reads its own profile row (the web client never asks for the pin column of a child session)
  execute $sql$ create policy players_child_read on gameshub.players for select to authenticated
    using (auth_id = auth.uid()) $sql$;
  execute $sql$ create policy player_stats_child_read on gameshub.player_game_stats for select to authenticated
    using (owner_id = gameshub.my_child_owner() and pid = gameshub.my_child_pid()) $sql$;
  execute $sql$ create policy player_stats_child_insert on gameshub.player_game_stats for insert to authenticated
    with check (owner_id = gameshub.my_child_owner() and pid = gameshub.my_child_pid()) $sql$;
  execute $sql$ create policy player_stats_child_update on gameshub.player_game_stats for update to authenticated
    using (owner_id = gameshub.my_child_owner() and pid = gameshub.my_child_pid())
    with check (owner_id = gameshub.my_child_owner() and pid = gameshub.my_child_pid()) $sql$;

  -- a child never writes its own profile row (progress goes through child_bump), never reads a family table
  execute $sql$ create policy no_children_players_ins on gameshub.players as restrictive for insert to authenticated
    with check (not gameshub.is_child()) $sql$;
  execute $sql$ create policy no_children_players_upd on gameshub.players as restrictive for update to authenticated
    using (not gameshub.is_child()) with check (not gameshub.is_child()) $sql$;
  execute $sql$ create policy no_children_players_del on gameshub.players as restrictive for delete to authenticated
    using (not gameshub.is_child()) $sql$;
  execute $sql$ create policy no_children_adults on gameshub.adults as restrictive for all to authenticated
    using (not gameshub.is_child()) with check (not gameshub.is_child()) $sql$;
  execute $sql$ create policy no_children_adult_stats on gameshub.adult_game_stats as restrictive for all to authenticated
    using (not gameshub.is_child()) with check (not gameshub.is_child()) $sql$;
  execute $sql$ create policy no_children_invites on gameshub.invites as restrictive for all to authenticated
    using (not gameshub.is_child()) with check (not gameshub.is_child()) $sql$;
  execute $sql$ create policy no_children_guardians on gameshub.guardians as restrictive for all to authenticated
    using (not gameshub.is_child()) $sql$;
  execute $sql$ create policy no_children_nicknames on gameshub.nicknames as restrictive for all to authenticated
    using (not gameshub.is_child()) with check (not gameshub.is_child()) $sql$;
  execute $sql$ create policy no_children_leaderboard on gameshub.leaderboard as restrictive for all to authenticated
    using (not gameshub.is_child()) with check (not gameshub.is_child()) $sql$;

  -- limits: the family reads its own limit and requests; writes go ONLY through the functions
  execute $sql$ create policy limits_own_read on gameshub.child_limits for select to authenticated
    using (owner_id = auth.uid()) $sql$;
  execute $sql$ create policy limit_requests_own_read on gameshub.child_limit_requests for select to authenticated
    using (owner_id = auth.uid()) $sql$;
  execute $sql$ create policy no_children_limit_requests on gameshub.child_limit_requests as restrictive for all to authenticated
    using (not gameshub.is_child()) $sql$;

  -- child_bump_budget: no grant at all, only child_bump (security definer) touches it; the policy keeps the M-RLS rule honest
  execute $sql$ create policy child_bump_budget_closed on gameshub.child_bump_budget for select to authenticated using (false) $sql$;
  execute 'revoke all on gameshub.child_bump_budget from authenticated';

  execute 'revoke all on gameshub.child_limits, gameshub.child_limit_requests from authenticated';
  execute 'grant select on gameshub.child_limits, gameshub.child_limit_requests to authenticated';

  execute 'grant execute on function gameshub.request_more_children(integer, text), '
       || 'gameshub.answer_limit_request(uuid, boolean), gameshub.my_child_limit(), gameshub.my_child_pid(), '
       || 'gameshub.my_child_owner(), gameshub.is_child(), gameshub.child_bump(numeric, numeric, integer), '
       || 'gameshub.unlock_child(text), gameshub.end_child_sessions(text) to authenticated';

  -- ------------------------------------------------------- the login service role
  -- Created by the owner in the Neon console (a LOGIN role with a password that never enters this
  -- repository). It may call two functions and touch no table.
  if exists (select 1 from pg_roles where rolname = 'gameshub_childlogin') then
    execute 'grant usage on schema gameshub to gameshub_childlogin';
    execute 'revoke all on all tables in schema gameshub from gameshub_childlogin';
    execute 'revoke all on all functions in schema gameshub from gameshub_childlogin';
    execute 'grant execute on function gameshub.child_login_begin(text), gameshub.child_login_ok(text, uuid) to gameshub_childlogin';
  end if;

  raise notice 'gameshub: child login permissions and policies applied.';
end $outer$;
