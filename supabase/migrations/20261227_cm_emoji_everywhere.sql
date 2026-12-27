-- 27 Dec 2026 (Jacq): every emoji a visitor picks must reach the blog.
-- Replaces the never-applied 20261218_cm_react_any_emoji.sql. The live cm_react accepted 8 fixed emoji only, so half of
-- the site's own quick reactions and every searched / keyboard emoji were refused. Now: any single emoji (skin tones,
-- flags, keycaps, joined families), never text, numbers or markup, at most 24 different ones per post; and a comment
-- may be one emoji on its own (it is 1 character to the database, which asked for 2).

create or replace function kh_private.cm_valid_emoji(e text) returns boolean
language sql immutable set search_path to '' as $$
  select e is not null
    and char_length(e) between 1 and 12
    and (
      e ~ '^[0-9#*]\uFE0F?\u20E3$'
      or (
        e ~ '^[\u00A9\u00AE\u203C\u2049\u2122\u2139\u2194-\u21AA\u231A-\u23FF\u24C2\u25AA-\u27BF\u2934\u2935\u2B05-\u2B55\u3030\u303D\u3297\u3299\U0001F000-\U0001FAFF\u200D\uFE0F\U000E0020-\U000E007F]+$'
        and e ~ '[^\u200D\uFE0F\U000E0020-\U000E007F]'
      )
    )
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
     and not exists (select 1 from kh_private.cm_reactions where post_id = pid and emoji = e and count > 0)
     and (select count(*) from kh_private.cm_reactions c where c.post_id = pid and c.count > 0) >= 24 then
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

-- the same function as before, except the length rule and number emoji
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
  if not kh_private.cm_valid_post(pid) then raise exception 'Invalid post'; end if;
  nm := btrim(coalesce(nm, '')); txt := btrim(coalesce(txt, ''));
  -- number emoji count as digits, so a phone number spelled 0️⃣2️⃣4️⃣… is still flagged for the moderator
  low := regexp_replace(lower(txt || ' ' || nm), '[\uFE0F\u20E3]', '', 'g');
  if length(nm) < 1 or length(nm) > 40 then raise exception 'Please enter a name (up to 40 characters).'; end if;
  if (length(txt) < 2 and not kh_private.cm_valid_emoji(txt)) or length(txt) > 600 then raise exception 'Comments must be between 2 and 600 characters.'; end if;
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
