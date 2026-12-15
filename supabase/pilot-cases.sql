-- Separate, opt-in submissions. No application request logs or chat transcripts.
begin;
create extension if not exists pg_cron;
create table public.ideastage_pilot_consents (
  device_hash text primary key check (device_hash ~ '^[a-f0-9]{64}$'),
  accepted_at timestamptz not null default now(),
  policy text not null default 'pilot-1'
);
create table public.ideastage_pilot_cases (
  id uuid primary key,
  device_hash text not null references public.ideastage_pilot_consents(device_hash) on delete cascade,
  created_at timestamptz not null default now(),
  memo text not null check (length(memo)<=500),
  ink_png text not null check (length(ink_png) between 32 and 180000 and left(ink_png,8)='iVBORw0K')
);
create index ideastage_pilot_device on public.ideastage_pilot_cases(device_hash,created_at);
alter table public.ideastage_pilot_consents enable row level security;
alter table public.ideastage_pilot_cases enable row level security;
revoke all on public.ideastage_pilot_consents,public.ideastage_pilot_cases from public,anon,authenticated,service_role;
create function public.ideastage_pilot_submit(p_action text,p_hash text,p_id uuid,p_memo text,p_ink text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(810147102);
  if p_action='withdraw' then
    delete from public.ideastage_pilot_consents where device_hash=p_hash;
    return true;
  end if;
  if p_action='enable' then
    if (select count(*) from public.ideastage_pilot_consents)>=250 then return false; end if;
    insert into public.ideastage_pilot_consents(device_hash) values (p_hash) on conflict do nothing;
    return true;
  end if;
  if not exists(select 1 from public.ideastage_pilot_consents where device_hash=p_hash and accepted_at>now()-interval '30 days') then return false; end if;
  if p_action='remove' then
    delete from public.ideastage_pilot_cases where device_hash=p_hash and id=p_id;
    return true;
  end if;
  if p_action='submit' and
    (select count(*) from public.ideastage_pilot_cases where device_hash=p_hash and created_at>now()-interval '1 day')<60 and
    (select count(*) from public.ideastage_pilot_cases)<3000 then
    insert into public.ideastage_pilot_cases(id,device_hash,memo,ink_png) values (p_id,p_hash,p_memo,p_ink);
    return true;
  end if;
  return false;
end;
$$;
revoke all on function public.ideastage_pilot_submit(text,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.ideastage_pilot_submit(text,text,uuid,text,text) to service_role;
select cron.schedule('ideastage-pilot-cleanup','21 * * * *',
  $task$delete from public.ideastage_pilot_consents where accepted_at <= now()-interval '30 days'$task$);
notify pgrst,'reload schema';
commit;
