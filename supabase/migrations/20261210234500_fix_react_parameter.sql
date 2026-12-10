drop function if exists public.react(text);

create function public.react(p_emoji text)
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
