/** Sitenin her yerinde tekrar eden sabitler. */

/**
 * Sitenin mutlak adresi.
 *
 * Sosyal medya önizlemesi, paylaşılan linkler, robots ve sitemap buna
 * bağlı; yanlışsa hiçbir yerde önizleme çıkmıyor ve sitemap olmayan bir
 * adresi gösteriyor.
 *
 * Sırayla deneniyor:
 *
 *  1. `NEXT_PUBLIC_SITE_URL` — kendi alan adını aldığında tek doğru kaynak.
 *  2. Vercel'in kendi verdiği üretim adresi. Bu sayede değişkeni elle
 *     tanımlamayı unutsan bile canlı site doğru adresi biliyor. Eskiden
 *     buraya uydurma bir alan adı yazılıydı ve deploy edilen adresle
 *     tutmayınca bütün önizlemeler 404 veriyordu.
 *  3. Yerel geliştirme.
 *
 * Sondaki eğik çizgi kırpılıyor: adresin sonuna yol ekleniyor, çift çizgi
 * bozuk link üretir.
 */
function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  // Vercel bunu Next projelerinde kendisi tanımlıyor (üretim alan adı,
  // deployment'a özel olan değil).
  const vercel = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL;

  const raw = explicit || (vercel ? `https://${vercel}` : 'http://localhost:3000');
  return raw.replace(/\/+$/, '');
}

export const SITE = {
  name: 'Stargazers',
  tagline: 'Write something, send a link. The stars come out for them.',
  url: resolveSiteUrl(),
  author: 'Taner Talas',
  email: 'tanertalas.dev@gmail.com',
  linkedin: 'https://www.linkedin.com/in/tanertalas/',
  github: 'https://github.com/TanerTalas',
} as const;

/** Kullanıcı başına animasyon sınırı. Veritabanı tarafında da zorlanacak. */
export const MAX_ANIMATIONS = 2;

/** Bir animasyondaki en fazla metin bloğu sayısı. */
export const MAX_TEXTS = 4;

/**
 * Bir metin bloğundaki en fazla karakter.
 *
 * Veritabanındaki `msgs_length` kısıtıyla AYNI OLMAK ZORUNDA
 * (supabase/migrations/0001_init.sql). Buradaki sayı yalnızca kullanıcıyı
 * uyarmak için; asıl sınır orada, çünkü arayüz atlatılabiliyor. İkisi
 * ayrışırsa kullanıcı yazdığını kaydedemiyor ve sebebini anlamıyor.
 */
export const MAX_MESSAGE = 600;

/** İmza uzunluğu — yine şemadaki `sig_length` ile aynı. */
export const MAX_SIGNATURE = 60;

/**
 * E-postayla gelen doğrulama kodunun en fazla kaç hane olabileceği.
 *
 * Supabase'de kod uzunluğu ayarlanabiliyor (Authentication → Sign In /
 * Providers → Email OTP Length) ve varsayılan 6 değil. Alanı 6'ya
 * kilitlemiştik; sekiz haneli kod gelince son iki hane hiç girilemiyordu
 * ve kullanıcı sebebini anlayamadan "geçersiz kod" alıyordu.
 *
 * Burada ÜST SINIR tutuluyor, tam uzunluk değil: kodu Supabase doğruluyor,
 * bizim işimiz kullanıcının yazdığını kesmemek. Panelde uzunluk
 * değiştirilse bile alan çalışmayı sürdürüyor.
 */
export const MAX_OTP = 8;

/** Metin girilmediğinde önizlemede gösterilen örnek cümle. */
export const DEFAULT_MSG = 'I want to be with you forever';

/**
 * Home'daki "Preview the scene" bunu gösterir.
 *
 * Sahneyi çıplak göstermek yanıltıcıydı: ziyaretçi animasyonu görüyor ama
 * sitenin asıl vaadini — kendi sözlerinin oraya binmesini — görmüyordu.
 * Cümle sahnenin kendi anlamını tekrar ediyor (aynı göğü paylaşan iki kişi)
 * ve romantik olduğu kadar bir arkadaşa da yazılabilir.
 *
 * Editördeki placeholder'dan (`DEFAULT_MSG`) bilerek farklı: iki yerde aynı
 * cümleyi görmek örnek değil tekrar gibi duruyor.
 */
export const EXAMPLE_ANIMATION = {
  msgs: ['Wherever you are, we are under the same sky'],
  sig: 'Taner',
} as const;

/** Gömülü sahnenin adresi. `ui=0` panel ve imzayı gizler. */
export const SCENE_SRC = '/scene/index.html?ui=0';
