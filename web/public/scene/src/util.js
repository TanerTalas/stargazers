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
 *
 * DİKKAT: eğri her segmente AYRI AYRI uygulanır, yani `easeInOut` her ara
 * anahtarda hızı sıfırlar. Tek bir hareket birden fazla segmente
 * bölünüyorsa (kameranın yukarı dönüşü gibi) araya duraklama girer —
 * o durumda `smoothTrack` kullan.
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

/**
 * Anahtarlardan geçen, ARA ANAHTARLARDA DURMAYAN çizelge.
 *
 * `track` her segmenti ayrı bir hareket gibi ele alıp başında ve sonunda
 * hızı sıfırlıyor. Kameranın yukarı dönüşü lookUpBegin → lookUpEnd →
 * driftEnd olmak üzere iki segment olduğu için kamera ortada tam durup
 * yeniden kalkıyordu; asıl istenen tek ve kesintisiz bir hareketti.
 *
 * Buradaki eğri monoton kübik Hermite (Fritsch–Carlson). İki özelliği
 * bu iş için tam olarak gerekli:
 *
 *  - **Ara anahtarlarda hız sürekli.** Hareket devam ediyorsa teğet
 *    komşu eğimlerden hesaplanır, sıfırlanmaz. Duraksama yok.
 *  - **Duraklamalar korunur, sarkma olmaz.** İki yanındaki eğimin işareti
 *    farklıysa ya da biri sıfırsa teğet sıfır olur. Yani holdGaze →
 *    lookUpBegin gibi bilerek sabit tutulan aralıklar dümdüz kalır;
 *    Catmull-Rom kullansaydık oralarda salınım (overshoot) olurdu.
 *
 * Uçlarda teğet sıfır: hareket durgunluktan başlar ve durgunluğa oturur.
 */
export function smoothTrack(keys) {
  const n = keys.length;
  const isArray = Array.isArray(keys[0].v);
  const dim = isArray ? keys[0].v.length : 1;
  const at = (k, j) => (isArray ? k.v[j] : k.v);

  // Anahtar aralıkları ve her boyut için teğetler, bir kez hesaplanır.
  const span = [];
  for (let i = 0; i < n - 1; i++) span.push(keys[i + 1].t - keys[i].t || 1);

  const tangents = [];
  for (let j = 0; j < dim; j++) {
    const slope = span.map((h, i) => (at(keys[i + 1], j) - at(keys[i], j)) / h);
    const m = new Array(n).fill(0);
    for (let i = 1; i < n - 1; i++) {
      const a = slope[i - 1], b = slope[i];
      // Yön değiştiriyor ya da bir yanı duruyorsa: teğet 0.
      if (a * b <= 0) continue;
      // Eşit olmayan aralıklar için ağırlıklı harmonik ortalama.
      const h0 = span[i - 1], h1 = span[i];
      m[i] = (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
    }
    // m[0] ve m[n-1] zaten 0 — başta ve sonda hız yok.
    tangents.push(m);
  }

  return (time) => {
    if (time <= keys[0].t) return keys[0].v;
    const last = keys[n - 1];
    if (time >= last.t) return last.v;

    let i = 0;
    while (i < n - 2 && time > keys[i + 1].t) i++;

    const h = span[i];
    const s = (time - keys[i].t) / h;
    const s2 = s * s, s3 = s2 * s;
    // Hermite taban fonksiyonları
    const h00 = 2 * s3 - 3 * s2 + 1;
    const h10 = s3 - 2 * s2 + s;
    const h01 = -2 * s3 + 3 * s2;
    const h11 = s3 - s2;

    const solve = (j) =>
      h00 * at(keys[i], j) + h10 * h * tangents[j][i] +
      h01 * at(keys[i + 1], j) + h11 * h * tangents[j][i + 1];

    return isArray ? keys[0].v.map((_, j) => solve(j)) : solve(0);
  };
}
