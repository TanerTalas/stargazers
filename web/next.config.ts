import type { NextConfig } from 'next';
import { sceneCsp } from './lib/csp';

/**
 * CSP'yi BURADA yalnızca sahne için tanımlıyoruz.
 *
 * Uygulama sayfalarının CSP'si `proxy.ts`'te üretiliyor, çünkü her isteğe
 * özel bir nonce içeriyor ve `next.config` statik. İkisini birden buraya
 * koyarsak tarayıcı iki ayrı CSP başlığı görüp ikisinin KESİŞİMİNİ
 * uyguluyor; nonce'lu politika hash'li olanı da kısıtlayıp sahneyi
 * kırıyordu.
 */
const commonHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Aynı sebeple DENY değil SAMEORIGIN: sahne iframe'i kendi kaynağımızdan.
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  /*
   * Paylaşılan linkteki slug'ın dışarı sızmaması için önemli: bu başlık
   * olmadan, animasyon sayfasından footer'daki LinkedIn/GitHub bağlantısına
   * tıklayan birinin referrer'ında tam adres (slug dahil) karşı tarafa
   * gidiyor.
   */
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  },
  // Tarayıcılar http üzerinde bunu yok sayıyor, yerelde zararsız.
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: '/:path*', headers: commonHeaders },
      { source: '/scene/:path*', headers: [{ key: 'Content-Security-Policy', value: sceneCsp() }] },
    ];
  },
};

export default nextConfig;
