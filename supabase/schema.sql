create table if not exists public.cloud_saves (
  slot_id text primary key,
  passphrase_hash text not null,
  player_name text not null,
  payload jsonb not null,
  highest_rift integer not null default 0,
  max_level integer not null default 1,
  updated_at timestamptz not null default now()
);
create table if not exists public.rift_leaderboard (
  slot_id text primary key,
  player_name text not null,
  highest_rift integer not null,
  best_time_sec integer not null,
  total_dps integer not null,
  updated_at timestamptz not null default now()
);
alter table public.cloud_saves enable row level security;
alter table public.rift_leaderboard enable row level security;
revoke all on table public.cloud_saves from anon, authenticated;
revoke all on table public.rift_leaderboard from anon, authenticated;

drop function if exists public.upsert_cloud_save(text, text, text, jsonb, integer, integer, integer, integer);
create or replace function public.upsert_cloud_save(p_slot_id text, p_passphrase_hash text, p_player_name text, p_payload jsonb, p_highest_rift integer default 0, p_max_level integer default 1, p_best_time_sec integer default 0, p_total_dps integer default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare existing_hash text; saved_at timestamptz;
begin
  select passphrase_hash into existing_hash from public.cloud_saves where slot_id = p_slot_id;
  if existing_hash is not null and existing_hash <> p_passphrase_hash then raise exception 'INVALID_PASSPHRASE'; end if;
  insert into public.cloud_saves (slot_id, passphrase_hash, player_name, payload, highest_rift, max_level, updated_at)
  values (p_slot_id, p_passphrase_hash, p_player_name, p_payload, greatest(0, p_highest_rift), greatest(1, p_max_level), now())
  on conflict (slot_id) do update set player_name = excluded.player_name, payload = excluded.payload, highest_rift = excluded.highest_rift, max_level = excluded.max_level, updated_at = now();
  select updated_at into saved_at from public.cloud_saves where slot_id = p_slot_id;
  if p_highest_rift > 0 then
    insert into public.rift_leaderboard (slot_id, player_name, highest_rift, best_time_sec, total_dps, updated_at)
    values (p_slot_id, p_player_name, p_highest_rift, greatest(0, p_best_time_sec), greatest(0, p_total_dps), now())
    on conflict (slot_id) do update set player_name = excluded.player_name, highest_rift = greatest(public.rift_leaderboard.highest_rift, excluded.highest_rift), best_time_sec = case when excluded.highest_rift > public.rift_leaderboard.highest_rift then excluded.best_time_sec else least(public.rift_leaderboard.best_time_sec, coalesce(nullif(excluded.best_time_sec, 0), public.rift_leaderboard.best_time_sec)) end, total_dps = greatest(public.rift_leaderboard.total_dps, excluded.total_dps), updated_at = now();
  end if;
  return jsonb_build_object('payload', p_payload, 'player_name', p_player_name, 'highest_rift', p_highest_rift, 'max_level', p_max_level, 'updated_at', saved_at);
end; $$;

drop function if exists public.load_cloud_save(text, text);
create or replace function public.load_cloud_save(p_slot_id text, p_passphrase_hash text)
returns table(payload jsonb, player_name text, highest_rift integer, max_level integer, updated_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare stored_hash text;
begin
  select cloud_saves.passphrase_hash into stored_hash from public.cloud_saves where slot_id = p_slot_id;
  if stored_hash is null then raise exception 'CLOUD_SAVE_NOT_FOUND'; end if;
  if stored_hash <> p_passphrase_hash then raise exception 'INVALID_PASSPHRASE'; end if;
  return query select cloud_saves.payload, cloud_saves.player_name, cloud_saves.highest_rift, cloud_saves.max_level, cloud_saves.updated_at from public.cloud_saves where cloud_saves.slot_id = p_slot_id;
end; $$;

drop function if exists public.get_rift_leaderboard(integer);
create or replace function public.get_rift_leaderboard(p_limit integer default 20)
returns table(rank bigint, player_name text, highest_rift integer, best_time_sec integer, total_dps integer, updated_at timestamptz)
language sql security definer set search_path = public as $$
  select row_number() over (order by highest_rift desc, best_time_sec asc, total_dps desc, updated_at asc), player_name, highest_rift, best_time_sec, total_dps, updated_at from public.rift_leaderboard order by highest_rift desc, best_time_sec asc, total_dps desc, updated_at asc limit greatest(1, least(coalesce(p_limit, 20), 100));
$$;
revoke all on function public.upsert_cloud_save(text, text, text, jsonb, integer, integer, integer, integer) from public;
revoke all on function public.load_cloud_save(text, text) from public;
revoke all on function public.get_rift_leaderboard(integer) from public;
grant execute on function public.upsert_cloud_save(text, text, text, jsonb, integer, integer, integer, integer) to anon, authenticated;
grant execute on function public.load_cloud_save(text, text) to anon, authenticated;
grant execute on function public.get_rift_leaderboard(integer) to anon, authenticated;
