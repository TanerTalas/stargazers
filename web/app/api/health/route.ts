/**
 * Sağlık kontrolü.
 *
 * İki iş görüyor:
 *
 *  1. **Veritabanını uyanık tutar.** Supabase'in ücretsiz katmanı, bir
 *     hafta boyunca yeterli kullanıcı sorgusu görmediği projeyi
 *     duraklatıyor ve duraklamışken site tamamen çalışmıyor. Sitenin
 *     kendi trafiği yetmiyor: ana sayfa ve sahne veritabanına hiç
 *     gitmiyor. Bu uç, düzenli aralıklarla tetiklenip tek bir küçük
 *     sorgu atıyor (bkz. supabase/migrations/0005_health.sql).
 *  2. **Gerçekten sağlık raporu verir.** Veritabanına ulaşılamıyorsa
 *     503 dönüyor, yani dışarıdaki izleyici uyarı üretebiliyor.
 *
 * Tetikleyen iki kaynak var, biri diğerinin yedeği: `vercel.json`'daki
 * günlük cron ve repo dışında elle kurulmuş bir izleyici (15 dakikada
 * bir). Vercel'in Hobby planı günde birden sık cron'a izin vermiyor,
 * tek başına eşiğin sınırında kalıyordu.
 *
 * Gizli anahtar bilerek yok: uç dışarıdan da çağrılacak, hiçbir veri
 * sızdırmıyor ve hız sınırlı. Bir ortam değişkeni daha eklemek,
 * Vercel'de senkron tutulacak bir şey daha demekti.
 */
import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
import { clientIp, rateLimit, tooManyRequests } from '@/lib/rate-limit';

/**
 * Cevap ASLA önbelleğe alınmamalı. Alınırsa uç veritabanına hiç gitmez ve
 * bütün mekanizma sessizce boşa çalışır — duraklama uyarısı gelene kadar
 * her şey yolunda görünür.
 */
export const dynamic = 'force-dynamic';

/**
 * Veritabanı cevap vermiyorsa ne kadar bekleneceği. Sınır olmadan
 * `fetch` fonksiyonun ömrü bitene kadar asılı kalıyor; sağlık kontrolü
 * "cevap yok" haberini hızlı vermeli, uzun uzun beklememeli.
 */
const TIMEOUT_MS = 8_000;

function payload(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { 'cache-control': 'no-store' },
  });
}

export async function GET(request: Request) {
  // Paylaşımlı sayaç (`rateLimitShared`) DEĞİL: o her çağrıda Postgres'e
  // yazıyor. Sağlık ucu kötüye kullanılırsa sınırın kendisi yük üretmesin;
  // bellekteki sayaç burada yeterli.
  const limit = rateLimit(`health:${clientIp(request)}`, 30, 60_000);
  if (!limit.ok) {
    return tooManyRequests(limit.retryAfter, 'Too many requests.');
  }

  const started = Date.now();

  try {
    // Kullanıcının kimliğiyle çalışan istemci: sorgu anon anahtarla
    // gidiyor, service_role'e ihtiyaç yok. Fonksiyon tabloya dokunmadığı
    // için oturum olup olmaması sonucu değiştirmiyor.
    const supabase = await supabaseServer();
    const { data, error } = await supabase
      .rpc('health')
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));

    if (error) throw error;

    return payload(
      { ok: true, db: 'up', latencyMs: Date.now() - started, time: data },
      200,
    );
  } catch (err) {
    console.error('[health] veritabanına ulaşılamadı', err);
    return payload({ ok: false, db: 'down', latencyMs: Date.now() - started }, 503);
  }
}
