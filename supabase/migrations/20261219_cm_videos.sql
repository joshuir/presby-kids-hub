-- Watch & learn videos (19 Dec 2026): the new cm.videos collection is managed by the same people as
-- the Bible questions. Only adds 'videos' to the section map; every other mapping is unchanged.
-- Public visitors see only published videos (kh_public_collection already filters by status), and the
-- video questions live in cm.questions where drafts (AI suggestions) never leave the database.
create or replace function kh_private.section_for(col text)
 returns text
 language sql
 immutable
 set search_path to ''
as $function$
  select case
    when col like 'cm.%' then (
      case
        when substr(col, 4) in ('classes','lessons','questions','mascots','products','events','teachers','resources') then substr(col, 4)
        when substr(col, 4) in ('units','videos') then 'questions'
        when substr(col, 4) = 'posts' then 'blog'
        when substr(col, 4) = 'gallery' then 'gallery'
        when substr(col, 4) in ('settings','faqs','milestones','heroes','blocks','custompages') then 'pages'
        else null end)
    when col in ('classes','lessons','questions','mascots','products') then col
    when col in ('settings','testimonials','policies','milestones','constitution') then 'pages'
    when col = 'posts' then 'blog'
    when col = 'events' then 'events'
    when col = 'teachers' then 'teachers'
    else null end;
$function$;
