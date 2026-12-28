-- UC-GH-514 (threat model "child sign-in"): every unknown login adds a rate_limits row that nothing ever removes.
-- rl_purge deletes rows whose window is long over. Nobody is granted it (permissions/0002 revokes all functions from public on
-- every run): a scheduled job running as the database owner calls it, for example daily:
--   select gameshub.rl_purge();            -- default: rows older than 30 days
create or replace function gameshub.rl_purge(p_older interval default interval '30 days')
returns integer language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  n integer;
begin
  if p_older is null or p_older < interval '1 hour' then raise exception 'retention must be at least one hour' using errcode = '22023'; end if;
  delete from gameshub.rate_limits where since < now() - p_older;
  get diagnostics n = row_count;
  return n;
end $$;
