/**
 * Hız sınırı.
 *
 * Sayaç PAYLAŞIMLI: Postgres'teki `hit_rate_limit` fonksiyonu tutuyor
 * (bkz. supabase/migrations/0004_rate_limits.sql). Yani bütün sunucu
 * örnekleri aynı sayacı artırıyor ve sınır gerçekten yazdığımız kadar.
 *
 * Bellekteki sayaç yedek olarak duruyor: veritabanına ulaşılamazsa ya da
 * service_role anahtarı tanımlı değilse devreye giriyor. Tek başına
 * yetersizdi (her örneğin kendi belleği var, örnek uyanınca sıfırlanıyor)
 * ama hiç sınır olmamasından iyi.
 *
 * Hâlâ eksik olan: bot koruması. Hız sınırı aynı IP'den gelen seli
 * kesiyor, dağıtık bir botneti kesmiyor — onun için Turnstile gerekiyor
 * ve o listede duruyor.
 */
import { supabaseAdmin } from './supabase/server';

type Window = { count: number; resetAt: number };

const buckets = new Map<string, Window>();

/** Bellek sonsuza kadar büyümesin: her temizlikte süresi dolanlar atılıyor. */
let lastSweep = 0;

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, win] of buckets) {
    if (win.resetAt <= now) buckets.delete(key);
  }
}

export type RateLimitResult = {
  ok: boolean;
  /** Sınır aşıldıysa kaç saniye sonra tekrar denenebilir. */
  retryAfter: number;
};

/**
 * Paylaşımlı sayaç. Uçlardan çağrılması gereken fonksiyon bu.
 *
 * Veritabanına ulaşılamazsa sessizce bellekteki sayaca düşüyor: hız
 * sınırının çökmesi, ucun tamamen kapanmasından da tamamen açılmasından
 * da iyi bir orta yol.
 *
 * @param key      sayacın kimliği — genelde "uç adı:IP"
 * @param limit    pencere başına izin verilen istek
 * @param windowMs pencere uzunluğu (ms)
 */
export async function rateLimitShared(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const admin = supabaseAdmin();
  if (!admin) return rateLimit(key, limit, windowMs);

  try {
    const { data, error } = await admin.rpc('hit_rate_limit', {
      bucket: key,
      max_hits: limit,
      window_seconds: Math.round(windowMs / 1000),
    });

    if (error || !data || data.length === 0) {
      console.warn('[rate-limit] paylaşımlı sayaç kullanılamadı, belleğe düşülüyor', error);
      return rateLimit(key, limit, windowMs);
    }

    return { ok: data[0].allowed, retryAfter: data[0].retry_after };
  } catch (err) {
    console.warn('[rate-limit] paylaşımlı sayaç kullanılamadı, belleğe düşülüyor', err);
    return rateLimit(key, limit, windowMs);
  }
}

/**
 * Bellekteki yedek sayaç. Doğrudan çağırma — `rateLimitShared` kullan.
 *
 * @param key    sayacın kimliği — genelde "uç adı:IP"
 * @param limit  pencere başına izin verilen istek
 * @param windowMs pencere uzunluğu (ms)
 */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const win = buckets.get(key);

  if (!win || win.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }

  win.count += 1;
  if (win.count > limit) {
    return { ok: false, retryAfter: Math.ceil((win.resetAt - now) / 1000) };
  }

  return { ok: true, retryAfter: 0 };
}

/**
 * İsteğin geldiği IP.
 *
 * Vercel `x-forwarded-for` başlığını kendisi yazıyor ve dışarıdan gelen
 * değeri eziyor, yani orada güvenilir. Kendi sunucunda çalıştırıyorsan
 * proxy'nin bunu doğru ayarladığından emin ol — aksi halde herkes bu
 * başlığı uydurup sınırı atlayabilir.
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') ?? 'unknown';
}

/** 429 cevabı, `Retry-After` başlığıyla. */
export function tooManyRequests(retryAfter: number, message: string): Response {
  return new Response(JSON.stringify({ error: message }), {
    status: 429,
    headers: {
      'content-type': 'application/json',
      'retry-after': String(retryAfter),
    },
  });
}
