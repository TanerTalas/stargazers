-- ════════════════════════════════════════════════════════════════════════
-- Sağlık kontrolü
--
-- Ücretsiz katman, projeye bir hafta boyunca yeterli kullanıcı sorgusu
-- gelmezse veritabanını duraklatıyor. Site duraklamışken tamamen çalışmaz:
-- giriş, kayıt, paylaşılan animasyon, iletişim formu — hepsi buraya bağlı.
-- Trafiğin kendisi yetmiyor, çünkü ana sayfa ve sahne veritabanına hiç
-- gitmiyor; ziyaretçi olmadığı bir haftada tek sorgu düşmüyor.
--
-- Bu fonksiyon, `/api/health` ucunun düzenli aralıklarla çağırdığı sorgu.
-- Yaptığı tek iş sunucunun saatini döndürmek; hiçbir tabloya dokunmuyor.
--
-- ── Neden ayrı bir fonksiyon ────────────────────────────────────────────
--
-- `animation_by_slug`'ı boş bir slug'la çağırmak da aynı işi görürdü, ama
-- o fonksiyon `security definer` — RLS'i atlayan bir kapıyı alakasız bir
-- iş için çağırmak, ileride onu değiştirecek kişiyi yanıltır. Sağlık
-- kontrolünün kendi kapısı olsun, ne yaptığı adından okunsun.
--
-- ── Neden anon'a execute verilebiliyor ──────────────────────────────────
--
-- `anon`'un hiçbir tablo izni yok (bkz. 0003_tighten_grants.sql) ve bu
-- fonksiyon o sınırı delmiyor: `security definer` DEĞİL, yani çağıranın
-- yetkisiyle çalışıyor, üstelik okuyacak bir tablosu da yok. Dışarı çıkan
-- tek bilgi sunucunun saati.
-- ════════════════════════════════════════════════════════════════════════

create or replace function public.health()
returns timestamptz
language sql
set search_path = public
stable
as $$
  select now();
$$;

revoke all on function public.health() from public;
grant execute on function public.health() to anon, authenticated, service_role;
