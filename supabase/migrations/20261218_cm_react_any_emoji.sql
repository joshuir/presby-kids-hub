-- 18 Dec 2026 (Jacq): richer reactions + a "+" that opens the device's own emoji keyboard.
-- cm_react accepted 8 fixed emoji; it now accepts any single emoji (skin tones, flags, ZWJ sequences),
-- never text, numbers or markup, and at most 24 different emoji per post.

create or replace function kh_private.cm_valid_emoji(e text) returns boolean
language sql immutable set search_path to '' as $$
  select e is not null
    and char_length(e) between 1 and 10
    and e ~ '^[\u00A9\u00AE\u203C\u2049\u2122\u2139\u2194-\u21AA\u231A-\u23FF\u24C2\u25AA-\u27BF\u2934\u2935\u2B05-\u2B55\u3030\u303D\u3297\u3299\U0001F000-\U0001FAFF\u200D\uFE0F\u20E3\U000E0020-\U000E007F0-9#*]+$'
    and e ~ '[^0-9#*\u200D\uFE0F\u20E3]'
$$;

create or replace function public.cm_react(pid text, emoji text, delta integer)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
#variable_conflict use_column
declare n integer; e text := emoji;
begin
  if not kh_private.cm_valid_post(pid) then raise exception 'Invalid post'; end if;
  if not kh_private.cm_valid_emoji(e) then raise exception 'Invalid reaction'; end if;
  if delta not in (-1, 1) then raise exception 'Invalid change'; end if;
  if delta = 1
     and not exists (select 1 from kh_private.cm_reactions where post_id = pid and emoji = e)
     and (select count(*) from kh_private.cm_reactions where post_id = pid) >= 24 then
    raise exception 'This post already has lots of different reactions — pick one of those.';
  end if;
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
