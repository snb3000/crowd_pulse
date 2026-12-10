create table public.questions (
  id uuid primary key default gen_random_uuid(),
  room text not null default 'nyc',
  body text not null check (char_length(body) between 1 and 200),
  votes int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.questions enable row level security;

create policy "anyone can read questions"
  on public.questions for select to anon, authenticated using (true);

create policy "anyone can add questions"
  on public.questions for insert to anon, authenticated with check (votes = 0);

-- Upvotes go through a function so clients can't set arbitrary vote counts.
create or replace function public.upvote(qid uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.questions set votes = votes + 1 where id = qid;
$$;

revoke all on function public.upvote(uuid) from public;
grant execute on function public.upvote(uuid) to anon, authenticated;

revoke all on table public.questions from anon, authenticated;
grant select, insert on table public.questions to anon, authenticated;

alter publication supabase_realtime add table public.questions;
