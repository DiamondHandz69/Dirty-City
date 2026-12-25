-- Apply once in a dedicated Supabase project.
begin;
create schema underground;
revoke all on schema underground from public, anon, authenticated;
create table underground.posts (
 id uuid primary key default gen_random_uuid(),
 author uuid not null, parent_id uuid references underground.posts(id) on delete cascade,
 category text not null check (category in ('Movie talk','Fan theories','Next chapter','General')),
 body text not null check (char_length(body) between 1 and 500),
 created_at timestamptz not null default now(), approved boolean not null default false
);
create index ug_author_time on underground.posts(author,created_at desc);
create index ug_public_time on underground.posts(approved,created_at desc);
create index ug_parent on underground.posts(parent_id);
create table underground.likes (post_id uuid references underground.posts(id) on delete cascade, author uuid not null, primary key(post_id,author));
alter table underground.posts enable row level security;
alter table underground.likes enable row level security;
revoke all on all tables in schema underground from public,anon,authenticated;
create function public.ug_submit(message_body text, channel text, parent uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); b text := trim(message_body); c text := channel;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false') <> 'true' then raise exception 'Guest required'; end if;
 if b is null or char_length(b) not between 1 and 500 or b ~* '(https?://|www\.|[[:alnum:]_-]+\.(com|net|org|xyz|fun|io)([^[:alnum:]]|$))' then raise exception 'Invalid message'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,0));
 if (select count(*) from underground.posts p where p.author=u and p.created_at>now()-interval '1 minute') >= 3 or
 (select count(*) from underground.posts p where p.author=u and p.created_at>now()-interval '1 day') >= 30 then raise exception 'Rate limit'; end if;
 if parent is not null then
 select p.category into c from underground.posts p where p.id=parent and p.approved and p.parent_id is null;
 if not found then raise exception 'Reply target unavailable'; end if;
 end if;
 insert into underground.posts(author,parent_id,category,body) values(u,parent,c,b);
end $$;
create function public.ug_feed() returns table(id uuid,parent_id uuid,category text,body text,created_at timestamptz,alias text,likes bigint)
language sql stable security definer set search_path = '' as $$
 with roots as (select p.id from underground.posts p where p.approved and p.parent_id is null order by p.created_at desc limit 40),
 visible as (select p.* from underground.posts p join roots r on r.id=p.id
 union all select child.* from roots r cross join lateral (select p.* from underground.posts p where p.parent_id=r.id and p.approved order by p.created_at desc limit 20) child)
 select v.id,v.parent_id,v.category,v.body,v.created_at,'Ghost_'||substr(md5(v.author::text),1,8),(select count(*) from underground.likes l where l.post_id=v.id)
 from visible v order by v.created_at desc
$$;
create function public.ug_like(target uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false') <> 'true' then raise exception 'Guest required'; end if;
 if not exists(select 1 from underground.posts p where p.id=target and p.approved and (p.parent_id is null or exists(select 1 from underground.posts root where root.id=p.parent_id and root.approved))) then raise exception 'Unavailable'; end if;
 insert into underground.likes(post_id,author) values(target,u) on conflict do nothing;
end $$;
revoke all on function public.ug_submit(text,text,uuid), public.ug_feed(), public.ug_like(uuid) from public,anon,authenticated;
grant execute on function public.ug_feed() to anon,authenticated;
grant execute on function public.ug_submit(text,text,uuid), public.ug_like(uuid) to authenticated;
commit;
-- Moderator, using a private SQL editor:
-- select id, category, body, created_at from underground.posts where not approved order by created_at;
-- update underground.posts set approved=true where id='POST_UUID';
-- delete from underground.posts where id='POST_UUID';
