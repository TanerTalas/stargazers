-- ════════════════════════════════════════════════════════════════════════
-- Stargazers — ilk şema
--
-- Supabase panelinde SQL Editor'e yapıştırıp çalıştır. Bir kez çalışır;
-- tekrar çalıştırmak "already exists" hatası verir, bu normaldir.
--
-- Şema BUILD_GUIDE.md'dekinden iki noktada bilerek ayrılıyor:
--
--  1. `message text` yerine `msgs text[]`. Editör tek bir metin değil,
--     sırayla beliren en fazla dört blok tutuyor.
--  2. Animasyonlarda "herkes okuyabilir" politikası YOK. Kılavuzdaki
--     `for select using (true)` anon anahtarla tabloyu baştan sona
--     listelemeye izin veriyor — slug tahmin edilemez olsa bile herkesin
--     mesajı dökülebilirdi. Onun yerine yalnızca slug ile tek satır
--     döndüren bir fonksiyon var (aşağıda `animation_by_slug`).
-- ════════════════════════════════════════════════════════════════════════

-- ─── profiles ───────────────────────────────────────────────────────────
-- E-posta ve parola Supabase'in kendi `auth.users` tablosunda; buraya
-- yalnızca uygulamaya ait alanlar giriyor.

create table public.profiles (
  id         uuid primary key references auth.users on delete cascade,
  username   text unique not null,
  created_at timestamptz not null default now()
);

-- ─── Kullanıcı adı üretimi ──────────────────────────────────────────────
-- Gökyüzüne ait, kimsenin gerçek adına benzemeyen kelimeler.
-- (Aynı liste arayüzde de var: lib/store.ts)

create or replace function public.random_username()
returns text
language plpgsql
as $$
declare
  adjectives text[] := array['quiet','distant','silver','drifting','northern','amber','gentle','pale'];
  nouns      text[] := array['comet','orbit','meteor','lantern','horizon','nebula','dusk','signal'];
  candidate  text;
  tries      int := 0;
begin
  loop
    candidate :=
      adjectives[1 + floor(random() * array_length(adjectives, 1))::int] || '-' ||
      nouns[1 + floor(random() * array_length(nouns, 1))::int] || '-' ||
      (1000 + floor(random() * 9000))::int;

    exit when not exists (select 1 from public.profiles where username = candidate);

    -- 64 kombinasyon × 9000 sayı; çakışma pratikte olmaz ama sonsuz
    -- döngüye düşme ihtimalini kapatıyoruz.
    tries := tries + 1;
    if tries > 20 then
      candidate := candidate || '-' || substr(gen_random_uuid()::text, 1, 4);
      exit;
    end if;
  end loop;

  return candidate;
end;
$$;

-- Kayıt olan herkese otomatik profil. `security definer`: trigger
-- RLS'e takılmadan yazabilsin diye.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, public.random_username());
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── animations ─────────────────────────────────────────────────────────

-- CHECK içinde alt sorgu kullanılamıyor, o yüzden küçük bir yardımcı.
create or replace function public.longest_text(arr text[])
returns int
language sql
immutable
as $$ select coalesce(max(char_length(x)), 0) from unnest(arr) as x $$;

create table public.animations (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references public.profiles(id) on delete cascade,
  -- Linkteki tahmin edilemez kısa kod. Artan sayı KULLANILMAZ; sırayla
  -- gezip başkasının mesajını okumak mümkün olurdu.
  slug       text unique not null,
  msgs       text[] not null,
  sig        text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- array_length boş dizide NULL döner; CHECK NULL'ı geçerli sayar,
  -- o yüzden coalesce şart.
  constraint msgs_count  check (coalesce(array_length(msgs, 1), 0) between 1 and 4),
  constraint msgs_length check (public.longest_text(msgs) <= 600),
  constraint sig_length  check (char_length(sig) <= 60)
);

create index animations_owner_id_idx on public.animations (owner_id);

-- ─── Kullanıcı başına iki animasyon ─────────────────────────────────────
-- Bu kural arayüzde de var ama oraya güvenilmez: API'ye doğrudan istek
-- atarak aşılabilir. Asıl yeri burası.

create or replace function public.enforce_animation_limit()
returns trigger
language plpgsql
as $$
begin
  if (select count(*) from public.animations where owner_id = new.owner_id) >= 2 then
    raise exception 'animation limit reached' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger animation_limit
  before insert on public.animations
  for each row execute function public.enforce_animation_limit();

-- updated_at kendiliğinden tazelensin
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger animations_touch_updated_at
  before update on public.animations
  for each row execute function public.touch_updated_at();

-- ─── Row Level Security ─────────────────────────────────────────────────
-- RLS açıkken her sorgu, o anki kullanıcının kim olduğuna göre satır satır
-- filtrelenir. Arayüzde bir hata yapılsa bile başkasının verisi dönmez.

alter table public.profiles   enable row level security;
alter table public.animations enable row level security;

-- profil: yalnızca kendi satırın
create policy "own profile read"   on public.profiles for select using (auth.uid() = id);
create policy "own profile update" on public.profiles for update
  using (auth.uid() = id) with check (auth.uid() = id);

-- animasyon: yalnızca sahibi. Paylaşılan link bu politikalardan geçmiyor,
-- aşağıdaki fonksiyonu kullanıyor.
create policy "owner reads"   on public.animations for select using (auth.uid() = owner_id);
create policy "owner inserts" on public.animations for insert with check (auth.uid() = owner_id);
create policy "owner updates" on public.animations for update
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner deletes" on public.animations for delete using (auth.uid() = owner_id);

-- ─── Paylaşılan linkin okuduğu tek kapı ─────────────────────────────────
-- `security definer` olduğu için RLS'i atlar, ama YALNIZCA slug'ı bilinen
-- tek bir satırı ve yalnızca gösterilecek alanları döndürür: sahibi,
-- kimliği, tarihi dışarı çıkmaz. Tabloyu listelemek mümkün değil.

create or replace function public.animation_by_slug(wanted_slug text)
returns table (msgs text[], sig text)
language sql
security definer
set search_path = public
stable
as $$
  select a.msgs, a.sig
  from public.animations a
  where a.slug = wanted_slug;
$$;

revoke all on function public.animation_by_slug(text) from public;
grant execute on function public.animation_by_slug(text) to anon, authenticated;
