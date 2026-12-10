begin;
create or replace function public.ideastage_reserve(p_id text,p_user uuid,p_email text,p_chat text,p_prompt text)
returns integer language plpgsql set search_path='' as $$

begin

 if p_email is null or lower(p_email) !~ '^[^@[:space:]]+@thesystemlab[.]com$' then return -3; end if;
 insert into public.ideastage_chat_inputs(id,user_id,email,chat_id,prompt,status) values(p_id,p_user,p_email,p_chat,p_prompt,'pending') on conflict(id) do nothing;
 if not found then return -2; end if;
 return 1;
end;
$$;
revoke all on function public.ideastage_reserve(text,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.ideastage_reserve(text,uuid,text,text,text) to service_role;
commit;
