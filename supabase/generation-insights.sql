create table if not exists public.ideastage_generation_timings (
 id uuid primary key, created_at timestamptz not null default now(), model text not null,
 effort text not null, outcome text not null, stages_ms jsonb not null, total_ms bigint not null
);
create table if not exists public.ideastage_approved_models (
 owner_id uuid not null references auth.users(id) on delete cascade, signature text not null,
 plan jsonb not null, primary key(owner_id,signature)
);
alter table public.ideastage_generation_timings enable row level security;
alter table public.ideastage_approved_models enable row level security;
revoke all on public.ideastage_generation_timings, public.ideastage_approved_models from public,anon,authenticated;
grant select,insert on public.ideastage_generation_timings to service_role;
grant select,insert,update on public.ideastage_approved_models to service_role;
create or replace view public.ideastage_stage_latency with (security_invoker=true) as
select model,effort,outcome,stage.key as stage,count(*) as samples,
 round((percentile_cont(0.5) within group(order by stage.value::numeric)/1000)::numeric,2) as median_seconds,
 round((percentile_cont(0.9) within group(order by stage.value::numeric)/1000)::numeric,2) as p90_seconds
from public.ideastage_generation_timings
cross join lateral jsonb_each_text(stages_ms || jsonb_build_object('total',total_ms)) stage
where created_at >= now() - interval '30 days'
group by model,effort,outcome,stage.key;
revoke all on public.ideastage_stage_latency from public,anon,authenticated;
grant select on public.ideastage_stage_latency to service_role;
