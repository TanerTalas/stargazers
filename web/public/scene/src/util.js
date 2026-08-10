/** Gürültü fonksiyonları, yumuşatma eğrileri ve küçük yardımcılar. */

// ─── Deterministik değer gürültüsü (aynı tohum = aynı manzara) ──────────────
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** 2B değer gürültüsü, -1..1 arası. */
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = fade(xf), v = fade(yf);

  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);

  const top = a + (b - a) * u;
  const bot = c + (d - c) * u;
  return (top + (bot - top) * v) * 2 - 1;
}

/** Katmanlı gürültü — doğal görünen düzensizlik için. */
export function fbm(x, y, octaves = 4, lacunarity = 2.0, gain = 0.5) {
  let sum = 0, amp = 1, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise2(x * freq, y * freq) * amp;
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return sum / norm;
}

// ─── Eğriler ────────────────────────────────────────────────────────────────
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** a'da 0, b'de 1; arada yumuşak S eğrisi. */
export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Başı ve sonu yavaş, ortası hızlı — kamera ve kafa hareketleri için. */
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Yavaşça yerine oturan hareket — bakış değiştirmede daha doğal. */
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);

// ─── Rastgelelik ────────────────────────────────────────────────────────────
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/**
 * İki anahtar arasında yumuşak geçiş yapan basit bir zaman çizelgesi.
 * keys: [{ t: saniye, v: sayı ya da sayı dizisi }]
 */
export function track(keys, ease = easeInOut) {
  return (time) => {
    if (time <= keys[0].t) return keys[0].v;
    const last = keys[keys.length - 1];
    if (time >= last.t) return last.v;

    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i], b = keys[i + 1];
      if (time >= a.t && time <= b.t) {
        const k = ease((time - a.t) / (b.t - a.t || 1));
        if (Array.isArray(a.v)) return a.v.map((av, j) => lerp(av, b.v[j], k));
        return lerp(a.v, b.v, k);
      }
    }
    return last.v;
  };
}
