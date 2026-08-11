import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV === 'development';

/**
 * İçerik güvenliği politikası.
 *
 * Sitenin dışarıyla üç teması var, üçü de burada açıkça yazılı:
 *   - sahne three.js'i unpkg.com'dan çekiyor (public/scene/index.html'deki
 *     importmap)
 *   - veri Supabase'e gidiyor
 *   - başka hiçbir dış kaynak yok (yazı tipleri next/font ile kendi
 *     sunucumuzdan servis ediliyor, analitik yok)
 *
 * ── `'unsafe-inline'` neden duruyor ──────────────────────────────────────
 *
 * Next hidratasyon verisini satır içi script olarak basıyor; bunu kapatmak
 * için her isteğe nonce üretip sayfaya geçirmek gerekiyor. O yapılmadığı
 * sürece satır içi script engellenemiyor.
 *
 * Yani bu CSP satır içi XSS'e karşı KORUMUYOR. Yine de değerli: dışarıdan
 * script yüklenmesini, verinin tanımadığımız bir adrese gönderilmesini,
 * formun başka bir yere post edilmesini ve sayfanın çerçevelenmesini
 * engelliyor. Asıl XSS koruması React'in kaçış yapması — bu yüzden
 * kullanıcı metni hiçbir yerde `dangerouslySetInnerHTML` ile basılmıyor.
 */
const csp = [
  "default-src 'self'",
  // `unsafe-eval` yalnızca geliştirmede: Turbopack'in sıcak yenilemesi
  // onsuz çalışmıyor. Üretim derlemesinde eval'e ihtiyaç yok.
  `script-src 'self' 'unsafe-inline' https://unpkg.com${isDev ? " 'unsafe-eval'" : ''}`,
  // Sahne ve arayüz baştan sona satır içi stil kullanıyor.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://unpkg.com${
    isDev ? ' ws://localhost:* http://localhost:*' : ''
  }`,
  // Sahneyi kendi sayfamıza gömüyoruz.
  "frame-src 'self'",
  // Kendi sayfalarımız dışında kimse bizi çerçeveleyemesin (clickjacking).
  // 'none' DEĞİL: sahne iframe'i aynı kaynaktan geliyor ve 'none' onu da
  // engelliyor.
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  // Aynı sebeple DENY değil SAMEORIGIN: sahne iframe'i kendi kaynağımızdan.
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  /*
   * Paylaşılan linkteki slug'ın dışarı sızmaması için önemli: bu başlık
   * olmadan, animasyon sayfasından footer'daki LinkedIn/GitHub bağlantısına
   * tıklayan birinin referrer'ında tam adres (slug dahil) karşı tarafa
   * gidiyor.
   */
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
  // Tarayıcılar http üzerinde bunu yok sayıyor, yerelde zararsız.
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
