begin;
alter table public.ideastage_workspace_items add column if not exists directory jsonb;
alter table public.ideastage_workspace_items add column if not exists directory_stamp text;

create or replace function public.ideastage_workspace_put_indexed(p_owner uuid,p_item text,p_stamp text,p_part integer,p_parts integer,p_data text,p_version jsonb,p_directory jsonb)
returns boolean language plpgsql set search_path='' as $$
declare complete boolean;
begin
 if p_item like 'version:%' then
  complete:=public.ideastage_publish_version_part(p_owner,p_item,p_stamp,p_part,p_parts,p_data,p_version->>'requestId',p_version->>'parent');
 else
  complete:=public.ideastage_workspace_put(p_owner,p_item,p_stamp,p_part,p_parts,p_data);
 end if;
 if complete and p_directory is not null and octet_length(p_directory::text)<=8192 then
  update public.ideastage_workspace_items set directory=p_directory,directory_stamp=p_stamp
   where owner_id=p_owner and item=p_item and stamp=p_stamp and directory_stamp is distinct from p_stamp;
 end if;
 return complete;
end;
$$;
revoke all on function public.ideastage_workspace_put_indexed(uuid,text,text,integer,integer,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.ideastage_workspace_put_indexed(uuid,text,text,integer,integer,text,jsonb,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
