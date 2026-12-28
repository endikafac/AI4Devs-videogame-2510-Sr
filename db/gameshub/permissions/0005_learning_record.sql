-- Permissions and policies of the learning record (migration 0006_learning_record.sql), role `authenticated`.
-- Reapplied on every run, deny by default, guarded like 0002..0004. Runs AFTER them (file order).
--
-- Clients may only READ attempts and mastery and call three functions. There is no insert, update or delete
-- grant and no write policy, so a tampered client can neither forge a row nor fake its mastery.

do $outer$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    raise notice 'Role authenticated does not exist: the Neon Data API is not enabled. Learning record permissions not applied.';
    return;
  end if;
  if to_regprocedure('auth.uid()') is null then
    raise notice 'auth.uid() is missing (provided by the Data API). Learning record policies not applied.';
    return;
  end if;

  drop policy if exists attempts_read_owner     on gameshub.attempts;
  drop policy if exists attempts_read_guardian  on gameshub.attempts;
  drop policy if exists attempts_read_child     on gameshub.attempts;
  drop policy if exists attempts_no_students    on gameshub.attempts;
  drop policy if exists mastery_read_owner      on gameshub.mastery;
  drop policy if exists mastery_read_guardian   on gameshub.mastery;
  drop policy if exists mastery_read_child      on gameshub.mastery;
  drop policy if exists mastery_no_students     on gameshub.mastery;

  -- the account holder reads the whole family (own rows and children); a guardian reads linked CHILDREN only
  -- (never the adult rows of the owner); a child session reads its own row set; nobody else.
  execute $sql$ create policy attempts_read_owner on gameshub.attempts for select to authenticated
    using (owner_id = auth.uid()) $sql$;
  execute $sql$ create policy attempts_read_guardian on gameshub.attempts for select to authenticated
    using (pid is not null and gameshub.is_guardian(owner_id)) $sql$;
  execute $sql$ create policy attempts_read_child on gameshub.attempts for select to authenticated
    using (pid is not null and pid = gameshub.my_child_pid() and owner_id = gameshub.my_child_owner()) $sql$;
  execute $sql$ create policy attempts_no_students on gameshub.attempts as restrictive for all to authenticated
    using (not gameshub.is_student()) $sql$;

  execute $sql$ create policy mastery_read_owner on gameshub.mastery for select to authenticated
    using (owner_id = auth.uid()) $sql$;
  execute $sql$ create policy mastery_read_guardian on gameshub.mastery for select to authenticated
    using (pid is not null and gameshub.is_guardian(owner_id)) $sql$;
  execute $sql$ create policy mastery_read_child on gameshub.mastery for select to authenticated
    using (pid is not null and pid = gameshub.my_child_pid() and owner_id = gameshub.my_child_owner()) $sql$;
  execute $sql$ create policy mastery_no_students on gameshub.mastery as restrictive for all to authenticated
    using (not gameshub.is_student()) $sql$;

  execute 'revoke all on gameshub.attempts, gameshub.mastery from authenticated';
  execute 'grant select on gameshub.attempts, gameshub.mastery to authenticated';

  execute 'grant execute on function gameshub.record_attempts(jsonb, text), '
       || 'gameshub.attempt_history(text, timestamptz, bigint, integer, text), '
       || 'gameshub.erase_attempts(text), gameshub.attempt_subject(text, boolean) to authenticated';

  raise notice 'gameshub: learning record permissions and policies applied.';
end $outer$;
