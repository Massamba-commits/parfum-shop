create table if not exists public.seneora_message_rate_limits (
  bucket_key text not null,
  window_start timestamptz not null,
  request_count integer not null check (request_count > 0),
  primary key (bucket_key, window_start)
);

create index if not exists seneora_message_rate_limits_window_idx
  on public.seneora_message_rate_limits (window_start);

alter table public.seneora_message_rate_limits enable row level security;
revoke all on table public.seneora_message_rate_limits from public, anon, authenticated;
grant all on table public.seneora_message_rate_limits to service_role;

create or replace function public.seneora_consume_message_rate_limit(
  p_bucket_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window_start timestamptz;
  v_rows integer;
begin
  if p_bucket_key is null or length(p_bucket_key) > 96
    or p_limit < 1 or p_limit > 100
    or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'invalid_message_rate_limit';
  end if;

  v_window_start := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );

  insert into public.seneora_message_rate_limits (bucket_key, window_start, request_count)
  values (p_bucket_key, v_window_start, 1)
  on conflict (bucket_key, window_start) do update
  set request_count = public.seneora_message_rate_limits.request_count + 1
  where public.seneora_message_rate_limits.request_count < p_limit;

  get diagnostics v_rows = row_count;

  delete from public.seneora_message_rate_limits
  where window_start < now() - interval '1 day';

  return v_rows > 0;
end;
$$;

revoke all on function public.seneora_consume_message_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.seneora_consume_message_rate_limit(text, integer, integer)
  to service_role;
