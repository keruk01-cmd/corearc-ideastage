begin;
create table if not exists public.ideastage_workspace_items (
 owner_id uuid not null references auth.users on delete cascade,
 item text not null, stamp text collate "C" not null, parts integer not null,
 primary key(owner_id,item)
);
create table if not exists public.ideastage_workspace_parts (
 owner_id uuid not null references auth.users on delete cascade, item text not null,
 stamp text collate "C" not null, part integer not null, bytes bytea not null,
 touched_at timestamptz not null default now(), primary key(owner_id,item,stamp,part)
);
alter table public.ideastage_workspace_items enable row level security;
alter table public.ideastage_workspace_parts enable row level security;
revoke all on public.ideastage_workspace_items,public.ideastage_workspace_parts from public,anon,authenticated;
grant select,insert,update on public.ideastage_workspace_items to service_role;
grant select,insert,update,delete on public.ideastage_workspace_parts to service_role;

create or replace function public.ideastage_workspace_put(p_owner uuid,p_item text,p_stamp text,p_part integer,p_parts integer,p_data text)
returns boolean language plpgsql set search_path='' as $$
declare current_stamp text; n integer;
begin
 if length(p_item)>220 or p_item !~ '^(version|note|setting):' or p_stamp !~ '^[0-9]{13}-[a-zA-Z0-9-]{1,40}$'
 or p_parts not between 1 and 512 or p_part not between 0 and p_parts-1 or length(p_data)>524288 then raise exception 'invalid record'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text||p_item,0));
 select stamp into current_stamp from public.ideastage_workspace_items where owner_id=p_owner and item=p_item;
 if current_stamp is not null and (p_item like 'version:%' or current_stamp collate "C">=p_stamp collate "C") then return true; end if;
 insert into public.ideastage_workspace_parts(owner_id,item,stamp,part,bytes)
 values(p_owner,p_item,p_stamp,p_part,decode(p_data,'base64')) on conflict do nothing;
 select count(*) into n from public.ideastage_workspace_parts where owner_id=p_owner and item=p_item and stamp=p_stamp and part<p_parts;
 if n<>p_parts then return false; end if;
 insert into public.ideastage_workspace_items values(p_owner,p_item,p_stamp,p_parts)
 on conflict(owner_id,item) do update set stamp=excluded.stamp,parts=excluded.parts;
 delete from public.ideastage_workspace_parts where owner_id=p_owner and item=p_item and stamp<p_stamp collate "C";
 return true;
end $$;
create or replace function public.ideastage_workspace_part(p_owner uuid,p_item text,p_stamp text,p_part integer)
returns text language sql stable set search_path='' as $$
 select translate(encode(p.bytes,'base64'),chr(10),'') from public.ideastage_workspace_parts p
 join public.ideastage_workspace_items i using(owner_id,item,stamp)
 where p.owner_id=p_owner and p.item=p_item and p.stamp=p_stamp and p.part=p_part
$$;
revoke all on function public.ideastage_workspace_put(uuid,text,text,integer,integer,text), public.ideastage_workspace_part(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.ideastage_workspace_put(uuid,text,text,integer,integer,text), public.ideastage_workspace_part(uuid,text,text,integer) to service_role;
commit;
