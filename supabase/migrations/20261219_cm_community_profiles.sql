-- 19 Dec 2026 — admin profile pictures, community posts (children + parents, all pre-moderated),
-- edit/delete own posts and comments (WhatsApp-style), moderation for both.
-- Safeguarding: no child accounts (a child's posts belong to their device through a secret token, stored here only as a
-- SHA-256 hash), nothing is public until a teacher approves it, edits go back to review, deletes are soft (moderators keep
-- the record), personal details (links, phone numbers, emails) are refused outright.

-- ---------- shared text checks ----------
create or replace function kh_private.cm_personal(txt text) returns text
language sql immutable set search_path = '' as $$
  select case
    when low ~ '(https?://|www\.|\.com\M|\.net\M|\.org\M)' then 'links'
    when low ~ '[0-9][0-9 ()+-]{7,}[0-9]' then 'phone numbers'
    when low ~ '[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}' then 'email addresses'
  end from (select lower(coalesce(txt, '')) low) s;
$$;

create or replace function kh_private.cm_language(txt text) returns text
language sql immutable set search_path = '' as $$
  select case when lower(coalesce(txt, '')) ~ '\m(damn|hell|stupid|idiot|shut up|hate|kill|sex|porn|fuck|shit|bitch|ass|bastard|crap)\M'
    then 'Possible inappropriate language' end;
$$;

-- device token → owner key (the token itself is never stored)
create or replace function kh_private.cm_owner(tok text) returns text
language sql immutable set search_path = '' as $$
  select case when tok is null or length(tok) < 24 or length(tok) > 128 then null
    else encode(sha256(convert_to(tok, 'UTF8')), 'hex') end;
$$;

-- ---------- 1. admin profiles ----------
alter table kh_private.admins add column if not exists avatar text;

create or replace function public.kh_whoami()
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare a kh_private.admins;
begin
  select * into a from kh_private.my_admin();
  if a.email is null then
    return jsonb_build_object('admin', false, 'email', auth.jwt() ->> 'email',
      'ownerExists', exists (select 1 from kh_private.admins where role = 'owner' and email not like '%@example.com'));
  end if;
  update kh_private.admins set last_seen_at = now() where email = a.email;
  return jsonb_build_object('admin', true, 'email', a.email, 'name', a.name, 'role', a.role, 'avatar', a.avatar,
    'permissions', case when a.role = 'owner' then to_jsonb(kh_private.all_sections()) else to_jsonb(a.permissions) end);
end $function$;

create or replace function public.kh_admins_list()
returns jsonb language plpgsql security definer set search_path = '' as $function$
begin
  if (select role from kh_private.my_admin()) is distinct from 'owner' then raise exception 'Main admin only' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('email', email, 'username', username, 'name', name, 'role', role, 'avatar', avatar,
    'permissions', permissions, 'disabled', disabled, 'createdAt', created_at, 'lastSeenAt', last_seen_at) order by created_at), '[]'::jsonb)
    from kh_private.admins where role = 'subadmin');
end $function$;

-- every admin (owner or sub-admin) edits only their own name and picture
create or replace function public.kh_profile_save(nm text, av text)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare a kh_private.admins;
begin
  select * into a from kh_private.my_admin();
  if a.email is null then raise exception 'Staff only' using errcode = '42501'; end if;
  nm := btrim(coalesce(nm, '')); av := btrim(coalesce(av, ''));
  if length(nm) < 1 or length(nm) > 60 then raise exception 'Please enter a display name (up to 60 characters).'; end if;
  if length(av) > 400 or (av <> '' and not (
       av like 'https://mqmqgjynkocnvfwwhrof.supabase.co/storage/v1/object/public/media/%'
       or av ~ '^/presby-mascots/([a-z]{3,12})/\1-avatar\.webp$'
       or av ~ '^emoji:[^|]{1,16}\|#[0-9A-Fa-f]{6}$')) then
    raise exception 'Choose an uploaded photo or one of the avatars.';
  end if;
  update kh_private.admins set name = nm, avatar = nullif(av, '') where email = a.email;
  return public.kh_whoami();
end $function$;
revoke all on function public.kh_profile_save(text, text) from public, anon;
grant execute on function public.kh_profile_save(text, text) to authenticated;

-- ---------- 2. comments: edit / delete your own ----------
alter table kh_private.cm_comments add column if not exists edited_at timestamptz;
alter table kh_private.cm_comments drop constraint if exists cm_comments_status_check;
alter table kh_private.cm_comments add constraint cm_comments_status_check check (status in ('pending', 'approved', 'rejected', 'deleted'));

create or replace function public.cm_comment_edit(cid bigint, cli text, txt text)
returns text language plpgsql security definer set search_path = '' as $function$
declare p text; f text;
begin
  txt := btrim(coalesce(txt, ''));
  if (length(txt) < 2 and not kh_private.cm_valid_emoji(txt)) or length(txt) > 600 then raise exception 'Comments must be between 2 and 600 characters.'; end if;
  if cli is null or length(cli) < 8 or length(cli) > 64 then raise exception 'Invalid request'; end if;
  p := kh_private.cm_personal(txt);
  if p is not null then raise exception 'Please don''t share %. Teachers keep everyone safe here.', p; end if;
  f := kh_private.cm_language(txt);
  update kh_private.cm_comments set body = txt, edited_at = now(), status = 'pending', moderated_at = null,
    flagged = f is not null, flag_reason = f
  where id = cid and client_id = cli and status <> 'deleted';
  if not found then raise exception 'You can only change your own comments.'; end if;
  return 'pending';
end $function$;

create or replace function public.cm_comment_delete(cid bigint, cli text)
returns void language plpgsql security definer set search_path = '' as $function$
begin
  if cli is null or length(cli) < 8 or length(cli) > 64 then raise exception 'Invalid request'; end if;
  update kh_private.cm_comments set status = 'deleted', moderated_at = now() where id = cid and client_id = cli;
  if not found then raise exception 'You can only delete your own comments.'; end if;
end $function$;

-- this device's own comments, including ones still waiting for a teacher
create or replace function public.cm_comments_mine(cli text)
returns jsonb language sql stable security definer set search_path = '' as $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'postId', post_id, 'name', name, 'body', body, 'status', status,
    'reply', reply, 'replyBy', reply_by, 'createdAt', created_at, 'editedAt', edited_at) order by created_at desc), '[]'::jsonb)
  from (select * from kh_private.cm_comments
        where cli is not null and length(cli) between 8 and 64 and client_id = cli and status <> 'deleted'
        order by created_at desc limit 200) c;
$function$;

-- ---------- 3. community posts ----------
create table if not exists kh_private.cm_posts (
  id bigint generated always as identity primary key,
  author_kind text not null check (author_kind in ('child', 'parent')),
  author_name text not null,
  class_name text,
  parent_uid uuid,
  owner_hash text,
  body text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'deleted')),
  flagged boolean not null default false,
  flag_reason text,
  note text,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  moderated_at timestamptz,
  moderated_by text
);
alter table kh_private.cm_posts enable row level security;   -- no policies: reached only through the functions below
revoke all on kh_private.cm_posts from public, anon, authenticated;
create index if not exists cm_posts_status_idx on kh_private.cm_posts (status, created_at desc);
create index if not exists cm_posts_owner_idx on kh_private.cm_posts (owner_hash);
create index if not exists cm_posts_parent_idx on kh_private.cm_posts (parent_uid);

create or replace function kh_private.cm_post_id(pid text) returns bigint
language sql immutable set search_path = '' as $$
  select case when pid ~ '^c-[0-9]{1,18}$' then substr(pid, 3)::bigint end;
$$;

create or replace function kh_private.cm_post_json(p kh_private.cm_posts, mine boolean)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', 'c-' || p.id, 'kind', p.author_kind,
    'name', split_part(p.author_name, ' ', 1), 'className', p.class_name, 'body', p.body,
    'createdAt', p.created_at, 'edited', p.edited_at is not null)
    || case when mine then jsonb_build_object('status', p.status, 'note', p.note, 'editedAt', p.edited_at) else '{}'::jsonb end;
$$;

create or replace function public.cm_post_add(kind text, nm text, cls text, txt text, tok text)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare h text; uid uuid := auth.uid(); per text; f text; rec kh_private.cm_posts;
begin
  txt := btrim(coalesce(txt, '')); nm := btrim(coalesce(nm, '')); cls := nullif(btrim(coalesce(cls, '')), '');
  if (length(txt) < 2 and not kh_private.cm_valid_emoji(txt)) or length(txt) > 1000 then raise exception 'Posts must be between 2 and 1000 characters.'; end if;
  if kind = 'parent' then
    if uid is null or not exists (select 1 from kh_private.parents where user_id = uid) then
      raise exception 'Please sign in to your parent account first.' using errcode = '42501';
    end if;
    if nm = '' then select split_part(coalesce(name, ''), ' ', 1) into nm from kh_private.parents where user_id = uid; end if;
  elsif kind = 'child' then
    h := kh_private.cm_owner(tok);
    if h is null then raise exception 'Invalid request'; end if;
    uid := null;
  else
    raise exception 'Invalid request';
  end if;
  if length(nm) < 1 or length(nm) > 30 then raise exception 'Please add a first name or nickname (up to 30 characters).'; end if;
  if cls is not null and length(cls) > 40 then raise exception 'Invalid class'; end if;
  per := coalesce(kh_private.cm_personal(txt), kh_private.cm_personal(nm));
  if per is not null then raise exception 'Please don''t share %. Teachers keep everyone safe here.', per; end if;
  if (select count(*) from kh_private.cm_posts
      where created_at > now() - interval '1 hour' and ((h is not null and owner_hash = h) or (uid is not null and parent_uid = uid))) >= 5 then
    raise exception 'You''ve posted a few times already — please try again later.';
  end if;
  if (select count(*) from kh_private.cm_posts where created_at > now() - interval '1 minute') > 30 then
    raise exception 'Lots of posts right now — please try again shortly.';
  end if;
  f := coalesce(kh_private.cm_language(txt || ' ' || nm), case when nm ~ '\S+\s+\S+\s+\S+' then 'Name may be a full name' end);
  insert into kh_private.cm_posts (author_kind, author_name, class_name, parent_uid, owner_hash, body, flagged, flag_reason)
  values (kind, nm, cls, uid, h, txt, f is not null, f) returning * into rec;
  return kh_private.cm_post_json(rec, true);
end $function$;

create or replace function public.cm_post_edit(pid text, txt text, tok text)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare per text; f text; rec kh_private.cm_posts; h text := kh_private.cm_owner(tok); uid uuid := auth.uid();
begin
  txt := btrim(coalesce(txt, ''));
  if (length(txt) < 2 and not kh_private.cm_valid_emoji(txt)) or length(txt) > 1000 then raise exception 'Posts must be between 2 and 1000 characters.'; end if;
  per := kh_private.cm_personal(txt);
  if per is not null then raise exception 'Please don''t share %. Teachers keep everyone safe here.', per; end if;
  f := kh_private.cm_language(txt);
  update kh_private.cm_posts set body = txt, edited_at = now(), status = 'pending', note = null, moderated_at = null,
    flagged = f is not null, flag_reason = f
  where id = kh_private.cm_post_id(pid) and status <> 'deleted'
    and ((h is not null and owner_hash = h) or (uid is not null and parent_uid = uid))
  returning * into rec;
  if rec.id is null then raise exception 'You can only change your own posts.'; end if;
  return kh_private.cm_post_json(rec, true);
end $function$;

create or replace function public.cm_post_delete(pid text, tok text)
returns void language plpgsql security definer set search_path = '' as $function$
declare h text := kh_private.cm_owner(tok); uid uuid := auth.uid();
begin
  update kh_private.cm_posts set status = 'deleted', moderated_at = now()
  where id = kh_private.cm_post_id(pid) and status <> 'deleted'
    and ((h is not null and owner_hash = h) or (uid is not null and parent_uid = uid));
  if not found then raise exception 'You can only delete your own posts.'; end if;
end $function$;

create or replace function public.cm_posts_public()
returns jsonb language sql stable security definer set search_path = '' as $function$
  select coalesce(jsonb_agg(kh_private.cm_post_json(p, false) order by p.created_at desc), '[]'::jsonb)
  from (select * from kh_private.cm_posts where status = 'approved' order by created_at desc limit 200) p;
$function$;

create or replace function public.cm_posts_mine(tok text)
returns jsonb language sql stable security definer set search_path = '' as $function$
  select coalesce(jsonb_agg(kh_private.cm_post_json(p, true) order by p.created_at desc), '[]'::jsonb)
  from (select * from kh_private.cm_posts
        where status <> 'deleted'
          and ((kh_private.cm_owner(tok) is not null and owner_hash = kh_private.cm_owner(tok))
            or (auth.uid() is not null and parent_uid = auth.uid()))
        order by created_at desc limit 100) p;
$function$;

create or replace function public.cm_admin_posts()
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
begin
  perform kh_private.require('blog');
  return coalesce((select jsonb_agg(jsonb_build_object('id', 'c-' || id, 'kind', author_kind, 'name', author_name, 'className', class_name,
      'body', body, 'status', status, 'flagged', flagged, 'flagReason', flag_reason, 'note', note, 'createdAt', created_at,
      'editedAt', edited_at, 'moderatedBy', moderated_by) order by created_at desc)
    from (select * from kh_private.cm_posts order by created_at desc limit 500) p), '[]'::jsonb);
end $function$;

create or replace function public.cm_admin_post_set(pid text, st text, nt text)
returns void language plpgsql security definer set search_path = '' as $function$
begin
  perform kh_private.require('blog');
  if st not in ('pending', 'approved', 'rejected') then raise exception 'Invalid status'; end if;
  update kh_private.cm_posts set status = st, moderated_at = now(), moderated_by = (kh_private.my_admin()).name,
    note = nullif(btrim(coalesce(nt, '')), '')
  where id = kh_private.cm_post_id(pid) and status <> 'deleted';
end $function$;

revoke all on function public.cm_admin_posts() from public, anon;
revoke all on function public.cm_admin_post_set(text, text, text) from public, anon;
grant execute on function public.cm_admin_posts() to authenticated;
grant execute on function public.cm_admin_post_set(text, text, text) to authenticated;
