'use client';

/**
 * Tarayıcıdaki Supabase istemcisi.
 *
 * Oturum httpOnly çerezlerde tutuluyor (localStorage'da değil): sunucu da
 * kim olduğunu bilebilsin diye. Middleware her istekte çerezi tazeliyor,
 * sunucu bileşenleri de aynı çerezden okuyor.
 *
 * Buradaki anahtar tarayıcıya gidiyor ve bunda sakınca yok: anon anahtar
 * tek başına hiçbir şeye yaramaz, hangi satırı görebileceğini
 * veritabanındaki RLS kuralları belirliyor.
 */
import { createBrowserClient } from '@supabase/ssr';

/**
 * Tek bir örnek paylaşılıyor. Her çağrıda yenisini kurmak, oturum
 * değişikliğini dinleyen aboneleri de çoğaltıyor.
 */
let browserClient: ReturnType<typeof createBrowserClient> | null = null;

export function supabaseBrowser() {
  browserClient ??= createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
  return browserClient;
}
