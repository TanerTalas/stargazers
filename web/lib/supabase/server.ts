/**
 * Sunucudaki Supabase istemcileri.
 *
 * İki ayrı istemci var ve karıştırılmamaları önemli:
 *
 *  - `supabaseServer()` — o anki kullanıcının çerezini kullanır, yani
 *    RLS altında ve yalnızca onun görebildiği satırlarla çalışır.
 *  - `supabaseAdmin()` — service_role anahtarıyla RLS'i ATLAR. Yalnızca
 *    kullanıcının kendi başına yapamayacağı, sunucunun onun adına yapması
 *    gereken işler için (bkz. kullanıcı adıyla giriş).
 */
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';

/** Giriş yapmış kullanıcının kimliğiyle çalışan istemci. */
export async function supabaseServer() {
  const store = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            // Sunucu bileşeninden çerez yazılamıyor. Oturumu middleware
            // zaten her istekte tazeliyor, o yüzden buradaki başarısızlık
            // zararsız.
          }
        },
      },
    },
  );
}

/**
 * RLS'i atlayan yönetim istemcisi. **Asla istemciye sızmamalı** — bu dosya
 * yalnızca sunucuda çalışan kodlardan import edilmeli.
 *
 * Anahtar tanımlı değilse null döner; çağıran taraf bunu kullanıcıya
 * anlaşılır bir hataya çevirmekle yükümlü.
 */
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;

  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
