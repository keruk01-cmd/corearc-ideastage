begin;
alter table public.ideastage_chat_inputs add column if not exists response_kind text
 check(response_kind in ('plan','needs_clarification','unsupported'));
alter table public.ideastage_workspace_items add column if not exists source_request_id text;
alter table public.ideastage_workspace_items add column if not exists parent_version_id text;

create or replace function public.ideastage_publish_version_part(p_owner uuid,p_item text,p_stamp text,p_part integer,p_parts integer,p_data text,p_request text,p_parent text)
returns boolean language plpgsql set search_path='' as $$
begin
 if p_item !~ '^version:[a-zA-Z0-9_-]{1,100}$' or (p_parent is not null and p_parent !~ '^[a-zA-Z0-9:_-]{1,100}$') then
  raise exception 'invalid version';
 end if;
 if not public.ideastage_workspace_put(p_owner,p_item,p_stamp,p_part,p_parts,p_data) then return false; end if;
 update public.ideastage_workspace_items i set
  source_request_id=coalesce(i.source_request_id,(select r.id from public.ideastage_chat_inputs r where r.id=p_request and r.user_id=p_owner)),
  parent_version_id=coalesce(i.parent_version_id,p_parent)
 where i.owner_id=p_owner and i.item=p_item and i.stamp=p_stamp;
 return true;
end;
$$;
revoke all on function public.ideastage_publish_version_part(uuid,text,text,integer,integer,text,text,text) from public,anon,authenticated;
grant execute on function public.ideastage_publish_version_part(uuid,text,text,integer,integer,text,text,text) to service_role;
notify pgrst, 'reload schema';
commit;
