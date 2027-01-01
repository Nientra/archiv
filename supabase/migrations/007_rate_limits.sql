-- Durable rate limiting for serverless API routes (auth & verification endpoints).
-- Safe to run multiple times.

create table if not exists public.rate_limits (
  key text primary key,
  count integer not null default 1,
  reset_at timestamptz not null
);

alter table public.rate_limits enable row level security;

-- No anon/authenticated policies: only the service-role client may call check_rate_limit.
revoke all on table public.rate_limits from anon, authenticated;

create or replace function public.check_rate_limit(
  p_key text,
  p_max integer default 8,
  p_window_seconds integer default 600
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_count integer;
begin
  -- Periodically prune expired buckets cheaply
  if random() < 0.05 then
    delete from public.rate_limits where reset_at <= v_now;
  end if;

  insert into public.rate_limits (key, count, reset_at)
  values (p_key, 1, v_now + make_interval(secs => p_window_seconds))
  on conflict (key) do update set
    count = case
      when rate_limits.reset_at <= v_now then 1
      else rate_limits.count + 1
    end,
    reset_at = case
      when rate_limits.reset_at <= v_now then v_now + make_interval(secs => p_window_seconds)
      else rate_limits.reset_at
    end
  returning count into v_count;

  return v_count > p_max;
end;
$$;

revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
