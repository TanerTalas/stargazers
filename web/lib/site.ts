/** Sitenin her yerinde tekrar eden sabitler. */

export const SITE = {
  name: 'Stargazers',
  tagline: 'Write something, send a link. The stars come out for them.',
  /**
   * Mutlak adres — OG önizlemesi ve paylaşılan linkler için gerekli.
   * Vercel'de `NEXT_PUBLIC_SITE_URL` olarak alan adını tanımla.
   */
  url: process.env.NEXT_PUBLIC_SITE_URL || 'https://stargazers.vercel.app',
  author: 'Taner Talas',
  email: 'tanertalas.dev@gmail.com',
  linkedin: 'https://www.linkedin.com/in/tanertalas/',
  github: 'https://github.com/TanerTalas',
} as const;

/** Kullanıcı başına animasyon sınırı. Veritabanı tarafında da zorlanacak. */
export const MAX_ANIMATIONS = 2;

/** Bir animasyondaki en fazla metin bloğu sayısı. */
export const MAX_TEXTS = 4;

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
