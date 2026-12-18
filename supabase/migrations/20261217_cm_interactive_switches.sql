-- CMS "Pages & interactive spaces" switches, enforced on the server (not just by hiding buttons).
-- Settings live in kh_private.docs key 'col/cm.settings' (doc id 'site'); a switch is off only when set to 'no'.

create or replace function kh_private.cm_switch(name text)
returns boolean
language sql stable security definer set search_path to ''
as $$
  select coalesce((
    select (e ->> name) is distinct from 'no'
    from kh_private.docs d, jsonb_array_elements(d.value) e
    where d.key = 'col/cm.settings' and e ->> 'id' = 'site'
    limit 1
  ), true);
$$;
revoke all on function kh_private.cm_switch(text) from public, anon, authenticated;

create or replace function public.cm_comment_add(pid text, nm text, txt text, cid text)
 returns text
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  reason text := null;
  low text;
begin
  if not kh_private.cm_switch('allowComments') then raise exception 'Comments are switched off for now.'; end if;
  if not kh_private.cm_valid_post(pid) then raise exception 'Invalid post'; end if;
  nm := btrim(coalesce(nm, '')); txt := btrim(coalesce(txt, ''));
  low := lower(txt || ' ' || nm);
  if length(nm) < 1 or length(nm) > 40 then raise exception 'Please enter a name (up to 40 characters).'; end if;
  if length(txt) < 2 or length(txt) > 600 then raise exception 'Comments must be between 2 and 600 characters.'; end if;
  if cid is null or length(cid) < 8 or length(cid) > 64 then raise exception 'Invalid request'; end if;
  if (select count(*) from kh_private.cm_comments where client_id = cid and created_at > now() - interval '5 minutes') >= 3 then
    raise exception 'You''ve commented a few times already — please wait a few minutes.';
  end if;
  if (select count(*) from kh_private.cm_comments where created_at > now() - interval '1 minute') > 40 then
    raise exception 'Lots of comments right now — please try again shortly.';
  end if;
  if low ~ '(https?://|www\.|\.com\M|\.net\M|\.org\M)' then reason := 'Contains a link';
  elsif low ~ '[0-9][0-9 ()+-]{7,}[0-9]' then reason := 'Contains a phone number';
  elsif low ~ '[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}' then reason := 'Contains an email address';
  elsif low ~ '\m(damn|hell|stupid|idiot|shut up|hate|kill|sex|porn|fuck|shit|bitch|ass|bastard|crap)\M' then reason := 'Possible inappropriate language';
  end if;
  insert into kh_private.cm_comments(post_id, name, body, client_id, flagged, flag_reason)
  values (pid, nm, txt, cid, reason is not null, reason);
  return 'pending';
end $function$;

create or replace function public.cm_react(pid text, emoji text, delta integer)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
#variable_conflict use_column
declare n integer; e text := emoji;
begin
  if not kh_private.cm_switch('allowReactions') then raise exception 'Reactions are switched off for now.'; end if;
  if not kh_private.cm_valid_post(pid) then raise exception 'Invalid post'; end if;
  if not kh_private.cm_valid_emoji(e) then raise exception 'Invalid reaction'; end if; -- defined in 20261218_cm_react_any_emoji.sql
  if delta not in (-1, 1) then raise exception 'Invalid change'; end if;
  if (select count(*) from kh_private.cm_reaction_log where created_at > now() - interval '1 minute') > 300 then
    raise exception 'Lots of love right now — please try again in a moment.';
  end if;
  insert into kh_private.cm_reaction_log default values;
  delete from kh_private.cm_reaction_log where created_at < now() - interval '10 minutes';
  insert into kh_private.cm_reactions as r (post_id, emoji, count) values (pid, e, greatest(delta, 0))
  on conflict (post_id, emoji) do update set count = greatest(r.count + delta, 0)
  returning r.count into n;
  return n;
end $function$;

create or replace function public.kh_submit_score(p jsonb)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  pid text := p ->> 'playerId';
  nm text := left(regexp_replace(coalesce(p ->> 'name', ''), '[<>]', '', 'g'), 24);
  new_xp int := greatest(0, least(1000000, coalesce((p ->> 'xp')::int, 0)));
  prev kh_private.leaderboard;
  final_xp int;
begin
  -- leaderboard switched off in the CMS: accept nothing, store nothing
  if not kh_private.cm_switch('allowLeaderboard') then return 0; end if;
  if pid is null or pid !~ '^[a-z0-9-]{8,40}$' or length(trim(nm)) = 0 then
    raise exception 'Invalid score';
  end if;
  select * into prev from kh_private.leaderboard where player_id = pid;
  if found and prev.hidden then return prev.xp; end if;
  -- XP can only grow by one round's worth per submission
  final_xp := greatest(coalesce(prev.xp, 0), least(new_xp, coalesce(prev.xp, 0) + 400));
  insert into kh_private.leaderboard as l (player_id, name, mascot, mascot_color, xp, best_round, streak, achievements, stories_completed)
  values (
    pid, trim(nm), left(coalesce(p ->> 'mascot', ''), 8),
    case when (p ->> 'mascotColor') ~ '^#[0-9a-fA-F]{6}$' then p ->> 'mascotColor' else '#86EF99' end,
    final_xp,
    greatest(0, least(1000, coalesce((p ->> 'bestRound')::int, 0))),
    greatest(0, least(3650, coalesce((p ->> 'streak')::int, 0))),
    coalesce((select array_agg(left(regexp_replace(x, '[<>]', '', 'g'), 40)) from (select jsonb_array_elements_text(p -> 'achievements') x limit 50) t), '{}'),
    greatest(0, least(1000, coalesce((p ->> 'storiesCompleted')::int, 0)))
  )
  on conflict (player_id) do update set
    name = excluded.name, mascot = excluded.mascot, mascot_color = excluded.mascot_color,
    xp = excluded.xp, best_round = greatest(l.best_round, excluded.best_round),
    streak = excluded.streak, achievements = excluded.achievements,
    stories_completed = excluded.stories_completed, updated_at = now();
  return final_xp;
end $function$;
