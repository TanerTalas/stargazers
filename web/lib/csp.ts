/**
 * İçerik güvenliği politikası.
 *
 * İki ayrı politika var, çünkü iki farklı tür sayfa servis ediyoruz:
 *
 *  - **Uygulama sayfaları** (Next tarafından üretilen HTML) → nonce.
 *    Her isteğe rastgele bir jeton üretiliyor, `proxy.ts` bunu hem CSP
 *    başlığına hem de isteğe koyuyor; Next kendi satır içi script'lerini
 *    o jetonla imzalıyor. Böylece `'unsafe-inline'` gerekmiyor ve
 *    sayfaya sızdırılan bir script çalışmıyor.
 *
 *  - **Sahne** (`public/scene/index.html`) → hash. O dosya statik, Next
 *    ona dokunmuyor, dolayısıyla nonce enjekte edilemiyor. İçindeki tek
 *    satır içi script importmap ve içeriği hiç değişmiyor, o yüzden
 *    SHA-256 özetiyle izin veriliyor.
 */

/**
 * `public/scene/index.html` içindeki importmap script'inin SHA-256 özeti.
 *
 * O dosyadaki importmap'i DEĞİŞTİRİRSEN bu değer de değişmeli, yoksa
 * sahne yüklenmez (tarayıcı script'i engeller). Yeniden hesaplamak için:
 *
 *   node -e "const fs=require('fs'),c=require('crypto');
 *   const h=fs.readFileSync('public/scene/index.html','utf8');
 *   const m=h.match(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/);
 *   console.log('sha256-'+c.createHash('sha256').update(m[1]).digest('base64'))"
 */
export const SCENE_SCRIPT_HASH = "'sha256-XOzT6OF3f/mmmiVkT8ddz2tHeP/fErjSGZmTLlfYj7k='";

const isDev = process.env.NODE_ENV === 'development';

/** Her iki politikada da ortak olan kısımlar. */
function shared(): string[] {
  return [
    "default-src 'self'",
    // Satır içi STİL nitelikleri (`style={{...}}`) her yerde kullanılıyor.
    // Script'in aksine satır içi stil JS çalıştıramaz; riski çok daha
    // düşük ve React'in ürettiği her bileşeni yeniden yazmadan
    // kapatılamıyor.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://unpkg.com https://challenges.cloudflare.com${
      isDev ? ' ws://localhost:* http://localhost:*' : ''
    }`,
    // Sahneyi kendi sayfamıza gömüyoruz; Turnstile de kendi iframe'ini
    // açıyor.
    "frame-src 'self' https://challenges.cloudflare.com",
    // Kendi sayfalarımız dışında kimse bizi çerçeveleyemesin. 'none' DEĞİL:
    // sahne iframe'i aynı kaynaktan geliyor ve 'none' onu da engelliyor.
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ];
}

/** Uygulama sayfaları için: nonce + strict-dynamic. */
export function appCsp(nonce: string): string {
  return [
    ...shared(),
    /*
     * `strict-dynamic`: nonce ile onaylanmış bir script'in yüklediği
     * script'ler de güvenilir sayılıyor. Next'in parça parça yüklediği
     * paketler bu sayede çalışıyor, tek tek adres yazmak gerekmiyor.
     *
     * `strict-dynamic` varken tarayıcı adres tabanlı izinleri (ör.
     * 'self') YOK SAYIYOR — geriye yalnızca nonce kalıyor. Eski
     * tarayıcılar strict-dynamic'i anlamazsa 'self' devreye giriyor.
     *
     * Geliştirmede `unsafe-eval` şart: Turbopack'in sıcak yenilemesi
     * onsuz çalışmıyor. Üretimde yok.
     */
    // Turnstile'ın script'i burada yazılı DEĞİL, gerek yok: onu bizim
    // nonce'lu kodumuz enjekte ediyor ve `strict-dynamic` sayesinde
    // güvenilir sayılıyor.
    `script-src 'nonce-${nonce}' 'strict-dynamic' 'self'${isDev ? " 'unsafe-eval'" : ''}`,
  ].join('; ');
}

/** Sahne sayfası için: importmap'in özeti. */
export function sceneCsp(): string {
  return [
    ...shared(),
    `script-src 'self' ${SCENE_SCRIPT_HASH} https://unpkg.com`,
  ].join('; ');
}
