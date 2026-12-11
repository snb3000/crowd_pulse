-- A vote counts only for a signed-in user, including an anonymous one.
-- Unsigned requests cannot increment the tally.
create or replace function public.upvote(qid uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  inserted_id uuid;
begin
  if uid is null then
    raise exception 'sign in required';
  end if;

  insert into public.question_votes (question_id, user_id)
  values (qid, uid)
  on conflict do nothing
  returning question_id into inserted_id;

  if inserted_id is null then
    return;
  end if;

  update public.questions
  set votes = votes + 1
  where id = qid;
end;
$$;

revoke all on function public.upvote(uuid) from public;
revoke all on function public.upvote(uuid) from anon;
grant execute on function public.upvote(uuid) to authenticated;
