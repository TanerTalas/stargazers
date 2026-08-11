-- ════════════════════════════════════════════════════════════════════════
-- İzinleri daralt
--
-- 0002'den sonra izinlere bakınca iki şey görüldü:
--
--  1. `anon` rolünde REFERENCES, TRIGGER ve TRUNCATE duruyordu. Bunları
--     biz vermedik, Supabase'in şema varsayılanlarından geliyorlar.
--     TRUNCATE tabloyu tamamen boşaltır ve anon anahtar herkesin elinde.
--
--     Şu an ulaşılabilir değil: anon anahtarla yalnızca PostgREST'e ve
--     auth'a erişiliyor, PostgREST ise TRUNCATE göndermiyor. Yani açık
--     değil — ama durmasının da bir gerekçesi yok. Bir gün dinamik SQL
--     çalıştıran bir fonksiyon eklenirse bedava bir silah olur.
--
--     anon'un paylaşılan linki okumak için tabloya İHTİYACI YOK:
--     `animation_by_slug` security definer, yani fonksiyonun sahibinin
--     yetkisiyle çalışıyor. (0002'den önce anon'un hiçbir tablo izni
--     yokken de fonksiyon sorunsuz cevap veriyordu — denendi.)
--
--  2. `service_role`'ün veri izni hiç yoktu. Kullanıcı adıyla giriş için
--     onu kullanacağız: kullanıcı e-posta yerine username yazdığında
--     sunucu bunu e-postaya çevirmek zorunda ve bu iş anon anahtarla
--     yapılamaz. Şimdi vermezsek o özelliği yazarken anlaşılmaz bir
--     "permission denied" ile karşılaşırdık.
--
--     RLS'i zaten atlayan bir yönetim rolüne yarım yetki vermek ileride
--     kafa karıştırıcı hatalar doğuruyor; tam DML veriliyor.
-- ════════════════════════════════════════════════════════════════════════

revoke all on public.animations from anon;
revoke all on public.profiles   from anon;

grant select, insert, update, delete on public.animations to service_role;
grant select, insert, update, delete on public.profiles   to service_role;
