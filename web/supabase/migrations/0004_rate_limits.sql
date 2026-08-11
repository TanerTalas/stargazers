-- ════════════════════════════════════════════════════════════════════════
-- Paylaşımlı hız sayacı
--
-- Sayaç önce yalnızca sunucunun belleğindeydi. Vercel'de her örneğin kendi
-- belleği olduğu için gerçek sınır, yazdığımızın örnek sayısı kadar katı
-- oluyordu; örnek uyandığında da sayaç sıfırlanıyordu.
--
-- Yeni bir servis (Upstash gibi) eklemek yerine elimizdeki Postgres
-- kullanılıyor: sayaç tek bir yerde, bütün örnekler aynı satırı artırıyor.
-- Bu ölçekte maliyeti bir küçük upsert; site zaten her istekte veritabanına
-- gidiyor.
-- ════════════════════════════════════════════════════════════════════════

create table public.rate_limits (
  key      text primary key,
  count    int not null,
  reset_at timestamptz not null
);

-- Süresi dolmuş satırları temizlemek için; aşağıdaki fonksiyon ara sıra
-- kendisi süpürüyor.
create index rate_limits_reset_at_idx on public.rate_limits (reset_at);

/*
 * Bir kovaya vuruş ekler ve izin verilip verilmediğini döndürür.
 *
 * Tek ifadede yapılıyor (`insert ... on conflict do update`): iki ayrı
 * sorgu olsaydı aynı anda gelen istekler birbirinin sayacını ezip sınırı
 * atlatabilirdi.
 *
 * `security definer`: tabloya kimsenin doğrudan erişimi yok, yalnızca bu
 * fonksiyon üzerinden ve yalnızca sunucudan (service_role) çağrılıyor.
 * Anahtarı sunucu belirliyor; kullanıcı başkasının kovasını dolduramaz.
 */
create or replace function public.hit_rate_limit(
  bucket         text,
  max_hits       int,
  window_seconds int
)
returns table (allowed boolean, retry_after int)
language plpgsql
security definer
set search_path = public
as $$
declare
  now_ts  timestamptz := now();
  new_cnt int;
  ends_at timestamptz;
begin
  insert into public.rate_limits as rl (key, count, reset_at)
  values (bucket, 1, now_ts + make_interval(secs => window_seconds))
  on conflict (key) do update
    set count = case
                  when rl.reset_at <= now_ts then 1
                  else rl.count + 1
                end,
        reset_at = case
                     when rl.reset_at <= now_ts
                       then now_ts + make_interval(secs => window_seconds)
                     else rl.reset_at
                   end
  returning rl.count, rl.reset_at into new_cnt, ends_at;

  -- Ara sıra çöp topla; ayrı bir zamanlanmış işe gerek kalmasın.
  if random() < 0.01 then
    delete from public.rate_limits where reset_at < now_ts - interval '1 hour';
  end if;

  return query
    select new_cnt <= max_hits,
           greatest(0, ceil(extract(epoch from (ends_at - now_ts))))::int;
end;
$$;

-- Tabloya kimse doğrudan dokunamıyor; fonksiyonu da yalnızca sunucu çağırıyor.
alter table public.rate_limits enable row level security;

revoke all on function public.hit_rate_limit(text, int, int) from public;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;
