/**
 * Turnstile token doğrulaması (sunucu tarafı).
 *
 * Tarayıcıdan gelen token tek başına bir şey ifade etmiyor; Cloudflare'a
 * sorup gerçekten o site için üretilmiş mi diye teyit etmek gerekiyor.
 * Bu iş gizli anahtarla yapılıyor, o yüzden yalnızca sunucuda.
 */

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * @returns doğrulama geçtiyse true.
 *
 * Gizli anahtar tanımlı değilse doğrulama ATLANIYOR ve true dönüyor.
 * Bilinçli bir tercih: Turnstile kurulmamış bir kurulumda (depoyu yeni
 * klonlamış biri, ya da anahtarı henüz almamış olmamız) iletişim formunun
 * tamamen kilitlenmesi, korumasız kalmasından daha kötü — form zaten hız
 * sınırıyla korunuyor. Yapılandırıldığı anda kendiliğinden devreye
 * giriyor. Günlüğe düşüyor ki fark edilmeden kalmasın.
 */
export async function verifyTurnstile(token: unknown, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;

  if (!secret) {
    console.warn('[turnstile] TURNSTILE_SECRET_KEY yok, bot doğrulaması atlanıyor');
    return true;
  }

  if (typeof token !== 'string' || !token) return false;

  try {
    const body = new URLSearchParams({ secret, response: token });
    // Cloudflare IP'yi isteğe bağlı alıyor; verince aynı token'ın başka
    // bir yerden tekrar kullanılması zorlaşıyor.
    if (ip && ip !== 'unknown') body.set('remoteip', ip);

    const res = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body,
    });

    const data = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (!data.success) {
      console.info('[turnstile] doğrulama başarısız', data['error-codes']);
    }
    return Boolean(data.success);
  } catch (err) {
    // Cloudflare'a ulaşılamadı. Formu kapatmak yerine geçiriyoruz;
    // arkasında hız sınırı zaten duruyor.
    console.warn('[turnstile] doğrulama servisine ulaşılamadı', err);
    return true;
  }
}
