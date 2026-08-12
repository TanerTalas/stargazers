'use client';

/**
 * Sayfaların arkasındaki sabit gece göğü: sağ üstte ay parıltısı, altta
 * mor bir yayılma ve kıpırdayan yıldızlar. Sahnenin kendisi değil, onun
 * durgun bir yankısı — three.js yükü olmadan aynı atmosferi versin diye.
 *
 * Yıldızlar sabit tohumlu bir üreteçle dağıtılıyor. Math.random() ile
 * dağıtsaydık sunucunun ürettiği HTML ile tarayıcının ürettiği uyuşmaz ve
 * hydration hatası alırdık; ayrıca dağılım her yenilemede değişirdi.
 *
 * Kaydırınca gökyüzü derinlik kazanıyor: yıldızlar üç derinlik katmanına
 * ayrılmış ve farklı hızlarda kayıyor (bkz. DEPTH).
 */

import { useEffect, useRef } from 'react';

/** Sabit tohumlu üreteç (mulberry32) — aynı tohum, aynı gökyüzü. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Yıldız katmanı ekrandan taşar; kaydırınca yukarı kaydığı için alt kenarı
 * görünür oldu. Taşma payı, en hızlı katmanın toplam yolundan (DEPTH.near)
 * büyük olmak zorunda — küçük kalırsa sayfanın sonunda altta yıldızsız bir
 * bant açılıyor.
 */
const OVERHANG = 0.16;

/**
 * Katmanların kayma miktarı, ekran yüksekliğinin oranı olarak. Sayfanın en
 * üstünde hepsi sıfır, en altında bu değere ulaşıyor.
 *
 * Ekran yüksekliğine oranlı olması bilerek: sabit piksel verirsek uzun
 * sayfalarda pay aşılıp kenar açılıyor, kısa sayfalarda ise hareket hiç
 * fark edilmiyor. Böyle her sayfa baştan sona aynı etkiyi veriyor.
 */
const DEPTH = {
  /** Parıltılar en uzakta — neredeyse sabit, yalnızca ölü durmasınlar diye. */
  glow: 0.022,
  far: 0.036,
  mid: 0.08,
  near: 0.14,
} as const;

/**
 * Yıldızlar boyutlarına göre üç derinliğe ayrılıyor: büyük ve parlak olan
 * yakın, küçük ve sönük olan uzak. Ayrı bir derinlik değeri üretmek yerine
 * boyutu kullanmak, hem gökyüzünün mevcut görünüşünü bozmuyor hem de
 * gerçekte olan ilişkiyi kuruyor — yakın yıldız daha iri görünür.
 */
const STARS = (() => {
  const rand = seeded(20260809);
  const near: Star[] = [];
  const mid: Star[] = [];
  const far: Star[] = [];

  // Katman ekrandan taştığı için aynı yoğunluğu korumak adına yıldız sayısı
  // da taşma oranında artırıldı; sabit kalsaydı gökyüzü seyrekleşirdi.
  const count = Math.round(130 * (1 + 2 * OVERHANG));

  for (let i = 0; i < count; i++) {
    const size = 0.9 + rand() * 1.9;
    const star: Star = {
      left: rand() * 100,
      top: rand() * 100,
      size,
      // Birkaç yıldız sıcak renkli olsun; hepsi mavi olunca gökyüzü tek
      // katmanlı bir doku gibi okunuyor.
      warm: rand() < 0.18,
      blur: 2 + rand() * 5,
      period: 2.6 + rand() * 5,
      // Negatif gecikme: hepsi aynı anda değil, dağınık fazlarda başlasın.
      delay: -rand() * 8,
    };
    (size > 2.17 ? near : size > 1.53 ? mid : far).push(star);
  }

  return { near, mid, far };
})();

type Star = {
  left: number;
  top: number;
  size: number;
  warm: boolean;
  blur: number;
  period: number;
  delay: number;
};

export function SkyBackdrop() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Hareket azaltma tercihi varsa gökyüzü sabit kalıyor.
    if (!root.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Her katman kendi derinliğini taşıyor; sıraya bağlı bir eşleme yok, JSX
    // yeniden düzenlenince kaymalar karışmıyor.
    const moving = [...root.current.querySelectorAll<HTMLElement>('[data-depth]')].map((el) => ({
      el,
      depth: Number(el.dataset.depth),
    }));

    let raf = 0;

    const apply = () => {
      raf = 0;
      const vh = window.innerHeight;
      const range = document.documentElement.scrollHeight - vh;
      // Kaydırılamayan sayfada (giriş, hesap) katmanlar başlangıçta kalır.
      const progress = range > 8 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0;

      for (const { el, depth } of moving) {
        // translate3d: hareket kompozitörde kalsın, her karede yeniden
        // yerleşim (layout) tetiklemesin.
        el.style.transform = `translate3d(0, ${(-progress * vh * depth).toFixed(1)}px, 0)`;
      }
    };

    // Kaydırma olayı ekranın tazelenme hızından sık gelebiliyor; bir karede
    // birden fazla kez yazmanın karşılığı yok.
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);

    // Sayfa yüksekliği değişince oran da değişiyor (rota geçişi, beliren
    // bölümler, açılan hata mesajı). Kaydırma olayı beklenmez — konum
    // değişmeden de kayma miktarının yeniden hesaplanması gerekiyor.
    const observer = new ResizeObserver(schedule);
    observer.observe(document.documentElement);

    apply();

    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      observer.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // Yıldız katmanları ekranın altına ve üstüne taşıyor; kayarken kenar
  // açılmasın diye.
  const spread = {
    top: `${(-OVERHANG * 100).toFixed(0)}%`,
    height: `${((1 + 2 * OVERHANG) * 100).toFixed(0)}%`,
  };

  return (
    <div ref={root} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/*
        Ay parıltısı — sahnedeki ay gibi sağ üstte, çok yavaş nefes alır.

        İki katman: dıştaki kaydırmayla kayıyor, içteki nefes alıyor.
        Tek elemanda toplanamıyor, çünkü `sg-moon` da transform (scale)
        animasyonu yapıyor ve CSS animasyonu inline stili eziyor — kayma
        sessizce hiç uygulanmıyordu.
      */}
      <div data-depth={DEPTH.glow} className="absolute inset-0">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(1000px 680px at 88% -10%, rgba(143,180,255,.22) 0%, rgba(116,146,214,.075) 38%, transparent 68%)',
            animation: 'sg-moon 11s ease-in-out infinite',
          }}
        />
      </div>
      {/* alttan gelen mor yayılma — sahnedeki ufuk parıltısının karşılığı */}
      <div
        data-depth={DEPTH.glow}
        className="absolute inset-0"
        style={{
          background: 'radial-gradient(1300px 760px at 46% 118%, rgba(74,66,112,.16) 0%, transparent 62%)',
        }}
      />
      {([
        [STARS.far, DEPTH.far],
        [STARS.mid, DEPTH.mid],
        [STARS.near, DEPTH.near],
      ] as const).map(([group, depth]) => (
        <div key={depth} data-depth={depth} className="absolute inset-x-0" style={spread}>
          {group.map((s, i) => (
            <div
              key={i}
              className="absolute rounded-full"
              style={{
                left: `${s.left.toFixed(2)}%`,
                top: `${s.top.toFixed(2)}%`,
                width: `${s.size.toFixed(2)}px`,
                height: `${s.size.toFixed(2)}px`,
                background: s.warm ? '#ffe6c4' : '#dfe9ff',
                boxShadow: `0 0 ${s.blur.toFixed(1)}px rgba(200,220,255,.55)`,
                animation: `sg-twinkle ${s.period.toFixed(2)}s ease-in-out ${s.delay.toFixed(2)}s infinite`,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
