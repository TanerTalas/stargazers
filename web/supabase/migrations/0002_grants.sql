-- ════════════════════════════════════════════════════════════════════════
-- Tablo izinleri (GRANT)
--
-- 0001 çalıştıktan sonra ortaya çıkan eksik. Ayrı dosya çünkü uygulanmış
-- bir migration'ı geriye dönük düzenlemek, aynı şemayı sonradan sıfırdan
-- kuracak birinin elindekiyle bizimkini ayrıştırır.
--
-- ── Neden gerekliydi ────────────────────────────────────────────────────
--
-- Postgres'te iki ayrı katman var:
--
--   GRANT  → tabloya dokunabilir misin?
--   RLS    → dokunabiliyorsan HANGİ SATIRLARI görürsün?
--
-- 0001 yalnızca RLS politikalarını yazıyordu. Yeni Supabase projeleri
-- `public` şemasındaki tablolara otomatik GRANT vermediği için sıra
-- politikalara hiç gelmiyor, her istek "permission denied for table"
-- dönüyordu — giriş yapmış kullanıcı kendi animasyonu için bile.
--
-- ── Kime ne veriliyor ───────────────────────────────────────────────────
--
-- `authenticated`: tabloların kendisine erişim. Hangi satırları
--   göreceğini 0001'deki politikalar belirliyor (yalnızca kendi satırları).
--
-- `anon`: HİÇBİR TABLO İZNİ YOK, bilerek. Giriş yapmamış ziyaretçinin
--   tek ihtiyacı paylaşılan linki açmak; onu da `animation_by_slug`
--   fonksiyonu karşılıyor (0001'de yetkisi verildi). Böylece tabloyu
--   listelemek mümkün değil: slug'ı bilmeden tek satır bile okunamaz.
-- ════════════════════════════════════════════════════════════════════════

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on public.animations to authenticated;
grant select, update                 on public.profiles   to authenticated;
