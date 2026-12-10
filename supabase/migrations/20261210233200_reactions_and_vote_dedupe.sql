create table public.reaction_totals (
  room text not null default 'nyc',
  emoji text not null,
  total int not null default 0 check (total >= 0),
  primary key (room, emoji)
);

insert into public.reaction_totals (room, emoji, total)
values
  ('nyc', '🔥', 0),
  ('nyc', '👏', 0),
  ('nyc', '😂', 0),
  ('nyc', '🤯', 0),
  ('nyc', '❤️', 0),
  ('nyc', '🚀', 0);

alter table public.reaction_totals enable row level security;

create policy "anyone can read reaction totals"
  on public.reaction_totals for select to anon, authenticated using (true);

revoke all on table public.reaction_totals from anon, authenticated;
grant select on table public.reaction_totals to anon, authenticated;

-- Increments one allowed emoji by 1 so clients cannot set the total.
create or replace function public.react(p_emoji text)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  next_total int;
begin
  if p_emoji not in ('🔥', '👏', '😂', '🤯', '❤️', '🚀') then
    raise exception 'invalid emoji';
  end if;

  insert into public.reaction_totals (room, emoji, total)
  values ('nyc', p_emoji, 1)
  on conflict (room, emoji)
  do update set total = public.reaction_totals.total + 1
  returning total into next_total;

  return next_total;
end;
$$;

revoke all on function public.react(text) from public;
grant execute on function public.react(text) to anon, authenticated;

create table public.question_votes (
  question_id uuid not null references public.questions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (question_id, user_id)
);

alter table public.question_votes enable row level security;

create policy "users can read their own votes"
  on public.question_votes for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.question_votes from anon, authenticated;
grant select on table public.question_votes to authenticated;

-- A signed-in user, including an anonymous one, can upvote each question once.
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
    raise exception 'Sign in required';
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

revoke all on function public.upvote(uuid) from public, anon;
grant execute on function public.upvote(uuid) to authenticated;

alter publication supabase_realtime add table public.reaction_totals;
