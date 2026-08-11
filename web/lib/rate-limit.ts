/**
 * Basit hız sınırı.
 *
 * Sabit pencere, bellekte. Kasıtlı olarak sade tutuldu — bir dış servise
 * (Upstash gibi) bağlanmadan da açık uçları kapatıyor.
 *
 * ── Sınırları bilerek kabul ediyoruz ────────────────────────────────────
 *
 * Vercel'de her sunucu örneğinin kendi belleği var, yani sayaç örnekler
 * arasında paylaşılmıyor: trafik dağılırsa gerçek sınır yazdığımızın
 * katı kadar olabilir. Örnek uyandığında sayaç da sıfırlanıyor.
 *
 * Bu, kararlı bir saldırganı durdurmaz. Amacı da o değil: kazara oluşan
 * döngüleri, basit betikleri ve formun art arda gönderilmesini kesiyor.
 * Gerçek koruma için Turnstile (bot) ve paylaşımlı bir sayaç (Upstash)
 * gerekiyor — ikisi de yapılacaklar listesinde.
 */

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
