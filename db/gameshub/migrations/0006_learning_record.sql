-- Learning record (docs/specs/06-learning-record.md): append-only attempt log and derived mastery.
--
-- Subject of a row = (owner_id, pid): pid is NULL for the adult account itself and a players.pid for a
-- child. The pair is ALWAYS resolved by the server from the session (attempt_subject), never read from
-- the payload. Clients cannot insert, update or delete: inserts go through record_attempts(), erasure
-- through erase_attempts(), and mastery is written only by record_attempts() applying the same rules as
-- platform/kit/mastery.js (the tests run both on the same sequences and compare).
-- Class students (class_students) are not covered yet. Migrations are immutable: this file is new.

-- --------------------------------------------------------------------- attempt log
create table if not exists gameshub.attempts (
  id          bigint generated always as identity primary key,
  owner_id    uuid not null references gameshub.adults (id) on delete cascade,
  pid         text check (pid ~ '^[a-z0-9]{6,20}$'),
  client_key  text not null check (char_length(client_key) between 8 and 64 and client_key ~ '^[A-Za-z0-9_.:-]+$'),
  product     text not null check (product ~ '^[a-z0-9_-]{1,24}$'),
  activity    text not null check (activity ~ '^[A-Za-z0-9_-]{1,40}$'),
  item_id     text not null check (char_length(item_id) between 1 and 80),
  skill       text not null check (skill ~ '^[A-Za-z0-9_.-]{1,40}$'),
  result      text not null check (result in ('correct', 'partial', 'wrong', 'completed')),
  score       numeric(5, 2) check (score between 0 and 100),
  duration_ms integer not null default 0 check (duration_ms between 0 and 3600000),
  played_at   timestamptz not null default now(),
  created_at  timestamptz not null default now(),
  foreign key (owner_id, pid) references gameshub.players (owner_id, pid) on delete cascade
);
-- idempotency: the same client key of the same subject is stored once
create unique index if not exists attempts_key_uq on gameshub.attempts (owner_id, (coalesce(pid, '')), client_key);
-- keyset history, newest first, per subject
create index if not exists attempts_history_idx on gameshub.attempts (owner_id, (coalesce(pid, '')), created_at desc, id desc);
-- "which items of this activity did the subject already do" (pool rules)
create index if not exists attempts_item_idx on gameshub.attempts (owner_id, (coalesce(pid, '')), activity, item_id);
alter table gameshub.attempts enable row level security;

create or replace function gameshub.attempts_append_only()
returns trigger language plpgsql as $$
begin
  raise exception 'attempts are append only' using errcode = '42501';
end $$;
drop trigger if exists attempts_no_update on gameshub.attempts;
create trigger attempts_no_update before update on gameshub.attempts
  for each row execute function gameshub.attempts_append_only();

-- ------------------------------------------------------------------------ mastery
create table if not exists gameshub.mastery (
  owner_id   uuid not null references gameshub.adults (id) on delete cascade,
  pid        text check (pid ~ '^[a-z0-9]{6,20}$'),
  skill      text not null check (skill ~ '^[A-Za-z0-9_.-]{1,40}$'),
  level      integer not null check (level between 1 and 12),
  level_min  integer not null check (level_min between 1 and 12),
  level_max  integer not null check (level_max between 1 and 12),
  streak     integer not null default 0 check (streak >= 0),
  wrongs     integer not null default 0 check (wrongs >= 0),
  box        integer not null default 0 check (box between 0 and 5),
  attempts   integer not null default 0 check (attempts >= 0),
  last_seen  timestamptz not null,
  next_due   timestamptz not null,
  foreign key (owner_id, pid) references gameshub.players (owner_id, pid) on delete cascade,
  check (level_min <= level_max and level between level_min and level_max)
);
create unique index if not exists mastery_subject_uq on gameshub.mastery (owner_id, (coalesce(pid, '')), skill);
alter table gameshub.mastery enable row level security;

-- One step of the mastery rules (mirror of platform/kit/mastery.js; change both together).
--   correct / completed: streak + 1, wrongs 0, box + 1; after 3 in a row the level goes up and the streak restarts
--   partial:             streak 0, box - 1
--   wrong:               streak 0, wrongs + 1, box 0; after 3 in a row the level goes down and wrongs restart
-- The level is always kept inside [lo, hi]. Next due = at + 1, 2, 4, 8, 16 or 32 days for box 0..5.
create or replace function gameshub.mastery_apply(
  p_level integer, p_streak integer, p_wrongs integer, p_box integer, p_result text, p_lo integer, p_hi integer,
  p_at timestamptz,
  out level integer, out streak integer, out wrongs integer, out box integer, out next_due timestamptz)
language plpgsql immutable as $$
begin
  level := greatest(p_lo, least(p_hi, p_level));
  streak := p_streak; wrongs := p_wrongs; box := p_box;
  if p_result in ('correct', 'completed') then
    streak := streak + 1; wrongs := 0; box := least(5, box + 1);
    if streak >= 3 then level := least(p_hi, level + 1); streak := 0; end if;
  elsif p_result = 'partial' then
    streak := 0; box := greatest(0, box - 1);
  else
    streak := 0; wrongs := wrongs + 1; box := 0;
    if wrongs >= 3 then level := greatest(p_lo, level - 1); wrongs := 0; end if;
  end if;
  next_due := p_at + (array[1, 2, 4, 8, 16, 32])[box + 1] * interval '1 day';
end $$;

-- ------------------------------------------------------------------- who is the subject
-- Resolves (owner, pid) from the SESSION. p_pid only names which child of a family an adult means.
--   child session:  its own row, p_pid ignored
--   adult, no pid:  the adult account itself (pid null)
--   adult, pid:     that child, if the caller may read (p_write false) or edit (p_write true) the family
create or replace function gameshub.attempt_subject(p_pid text, p_write boolean)
returns table (owner uuid, pid text) language plpgsql stable security definer set search_path = gameshub, pg_temp as $$
declare
  me uuid := auth.uid();
  o uuid;
begin
  if me is null or gameshub.is_student() then raise exception 'not authenticated' using errcode = '28000'; end if;
  if gameshub.is_child() then
    return query select gameshub.my_child_owner(), gameshub.my_child_pid();
    return;
  end if;
  if p_pid is null then
    if not exists (select 1 from gameshub.adults a where a.id = me) then raise exception 'no family account' using errcode = '42501'; end if;
    return query select me, null::text;
    return;
  end if;
  select p.owner_id into o from gameshub.players p where p.pid = p_pid;
  if o is null or not (case when p_write then gameshub.can_edit_kids(o) else gameshub.can_read_kids(o) end) then
    raise exception 'child not available' using errcode = '42501';
  end if;
  return query select o, p_pid;
end $$;

-- ------------------------------------------------------------------------ record
-- p_items: array of at most 50 objects {key, product, activity, item_id, skill, result, score?, duration_ms?,
-- played_at?, lvl_min?, lvl_max?}. Unknown fields are refused (a payload can never name a user). Result:
--   {ok: true, stored: n, duplicates: m}            duplicates (same key) are ignored, so a retry is safe
--   {ok: false, reason: 'limit', retry_after: s}    daily limit of the subject (the counter survives)
-- Limit: 500 new attempts per subject per rolling day, kept in rate_limits like the other counters.
create or replace function gameshub.record_attempts(p_items jsonb, p_pid text default null)
returns jsonb language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  s record;
  it jsonb;
  n integer;
  fresh integer;
  stored integer := 0;
  v_actor text;
  v_used integer;
  v_since timestamptz;
  k text;
  v_played timestamptz;
  v_lo integer; v_hi integer;
  v_score numeric;
  v_dur integer;
  m record;
  ins integer;
  allowed constant text[] := array['key', 'product', 'activity', 'item_id', 'skill', 'result', 'score', 'duration_ms', 'played_at', 'lvl_min', 'lvl_max'];
begin
  select * into s from gameshub.attempt_subject(p_pid, true);
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'items must be an array' using errcode = '22023'; end if;
  n := jsonb_array_length(p_items);
  if n = 0 or n > 50 then raise exception 'between 1 and 50 attempts per call' using errcode = '22023'; end if;
  -- validate everything first: all or nothing
  for it in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(it) <> 'object' then raise exception 'each attempt must be an object' using errcode = '22023'; end if;
    for k in select jsonb_object_keys(it) loop
      if k <> all (allowed) then raise exception 'unknown field %', left(k, 40) using errcode = '22023'; end if;
    end loop;
    if jsonb_typeof(it -> 'key') is distinct from 'string' or jsonb_typeof(it -> 'product') is distinct from 'string'
       or jsonb_typeof(it -> 'activity') is distinct from 'string' or jsonb_typeof(it -> 'item_id') is distinct from 'string'
       or jsonb_typeof(it -> 'skill') is distinct from 'string' or jsonb_typeof(it -> 'result') is distinct from 'string' then
      raise exception 'key, product, activity, item_id, skill and result are required text' using errcode = '22023';
    end if;
    if it ->> 'result' <> all (array['correct', 'partial', 'wrong', 'completed']) then raise exception 'invalid result' using errcode = '22023'; end if;
    if it ? 'score' and jsonb_typeof(it -> 'score') not in ('number', 'null') then raise exception 'invalid score' using errcode = '22023'; end if;
    if it ? 'duration_ms' and jsonb_typeof(it -> 'duration_ms') <> 'number' then raise exception 'invalid duration' using errcode = '22023'; end if;
    if it ? 'lvl_min' and jsonb_typeof(it -> 'lvl_min') <> 'number' or it ? 'lvl_max' and jsonb_typeof(it -> 'lvl_max') <> 'number' then
      raise exception 'invalid level range' using errcode = '22023';
    end if;
  end loop;
  -- how many are new (a retry of stored attempts never counts against the limit)
  select count(*) into fresh from jsonb_array_elements(p_items) e
   where not exists (select 1 from gameshub.attempts a
                      where a.owner_id = s.owner and coalesce(a.pid, '') = coalesce(s.pid, '') and a.client_key = e ->> 'key');
  v_actor := 'a:' || s.owner::text || ':' || coalesce(s.pid, '');
  select r.fails, r.since into v_used, v_since from gameshub.rate_limits r where r.actor = v_actor and r.kind = 'attempts';
  if v_used is null or v_since + interval '1 day' <= now() then v_used := 0; v_since := now(); end if;
  if v_used + fresh > 500 then
    return jsonb_build_object('ok', false, 'reason', 'limit', 'retry_after', greatest(1, ceil(extract(epoch from (v_since + interval '1 day' - now())))::integer));
  end if;
  for it in select * from jsonb_array_elements(p_items) loop
    v_score := case when jsonb_typeof(it -> 'score') = 'number' then (it ->> 'score')::numeric end;
    v_dur := coalesce((it ->> 'duration_ms')::numeric, 0)::integer;
    begin
      v_played := coalesce((it ->> 'played_at')::timestamptz, now());
    exception when others then raise exception 'invalid played_at' using errcode = '22023';
    end;
    v_played := greatest(now() - interval '30 days', least(now(), v_played));       -- never in the future, never ancient
    v_lo := greatest(1, least(12, coalesce((it ->> 'lvl_min')::numeric, 1)::integer));
    v_hi := greatest(1, least(12, coalesce((it ->> 'lvl_max')::numeric, 5)::integer));
    if v_lo > v_hi then raise exception 'lvl_min above lvl_max' using errcode = '22023'; end if;
    insert into gameshub.attempts (owner_id, pid, client_key, product, activity, item_id, skill, result, score, duration_ms, played_at)
    values (s.owner, s.pid, it ->> 'key', it ->> 'product', it ->> 'activity', it ->> 'item_id', it ->> 'skill', it ->> 'result',
            v_score, v_dur, v_played)
    on conflict (owner_id, (coalesce(pid, '')), client_key) do nothing;
    get diagnostics ins = row_count;
    if ins = 1 then
      stored := stored + 1;
      select * into m from gameshub.mastery x where x.owner_id = s.owner and coalesce(x.pid, '') = coalesce(s.pid, '') and x.skill = it ->> 'skill';
      if not found then
        select * into m from gameshub.mastery_apply(v_lo, 0, 0, 0, it ->> 'result', v_lo, v_hi, v_played);
        insert into gameshub.mastery (owner_id, pid, skill, level, level_min, level_max, streak, wrongs, box, attempts, last_seen, next_due)
        values (s.owner, s.pid, it ->> 'skill', m.level, v_lo, v_hi, m.streak, m.wrongs, m.box, 1, v_played, m.next_due);
      else
        select * into m from gameshub.mastery_apply(m.level, m.streak, m.wrongs, m.box, it ->> 'result', v_lo, v_hi, v_played);
        update gameshub.mastery x
           set level = m.level, level_min = v_lo, level_max = v_hi, streak = m.streak, wrongs = m.wrongs, box = m.box,
               attempts = x.attempts + 1, last_seen = greatest(x.last_seen, v_played), next_due = m.next_due
         where x.owner_id = s.owner and coalesce(x.pid, '') = coalesce(s.pid, '') and x.skill = it ->> 'skill';
      end if;
    end if;
  end loop;
  insert into gameshub.rate_limits (actor, kind, fails, since) values (v_actor, 'attempts', v_used + stored, v_since)
  on conflict (actor, kind) do update set fails = excluded.fails, since = excluded.since;
  return jsonb_build_object('ok', true, 'stored', stored, 'duplicates', n - stored);
end $$;

-- --------------------------------------------------------------------- history (keyset)
-- Newest first. Next page: pass the created_at and id of the last row received. security invoker: RLS applies
-- on top of the subject check. p_activity filters; p_limit is 1..100.
create or replace function gameshub.attempt_history(
  p_pid text default null, p_before_ts timestamptz default null, p_before_id bigint default null,
  p_limit integer default 50, p_activity text default null)
returns setof gameshub.attempts language plpgsql stable as $$
declare
  s record;
begin
  select * into s from gameshub.attempt_subject(p_pid, false);
  if (p_before_ts is null) <> (p_before_id is null) then raise exception 'cursor needs both created_at and id' using errcode = '22023'; end if;
  return query
    select a.* from gameshub.attempts a
     where a.owner_id = s.owner and coalesce(a.pid, '') = coalesce(s.pid, '')
       and (p_activity is null or a.activity = p_activity)
       and (p_before_ts is null or (a.created_at, a.id) < (p_before_ts, p_before_id))
     order by a.created_at desc, a.id desc
     limit greatest(1, least(100, coalesce(p_limit, 50)));
end $$;

-- ------------------------------------------------------------------------ erasure
-- GDPR: removes every attempt and the mastery of ONE subject (the adult account, or one child of the
-- caller's family). A child session cannot erase itself: the guardian decides. Returns the attempts removed.
create or replace function gameshub.erase_attempts(p_pid text default null)
returns integer language plpgsql security definer set search_path = gameshub, pg_temp as $$
declare
  s record;
  n integer;
begin
  if gameshub.is_child() then raise exception 'a guardian erases the record of a child' using errcode = '42501'; end if;
  select * into s from gameshub.attempt_subject(p_pid, true);
  delete from gameshub.attempts a where a.owner_id = s.owner and coalesce(a.pid, '') = coalesce(s.pid, '');
  get diagnostics n = row_count;
  delete from gameshub.mastery x where x.owner_id = s.owner and coalesce(x.pid, '') = coalesce(s.pid, '');
  delete from gameshub.rate_limits r where r.actor = 'a:' || s.owner::text || ':' || coalesce(s.pid, '') and r.kind = 'attempts';
  return n;
end $$;
