/**
 * Sayfaların arkasındaki sabit gece göğü: sağ üstte ay parıltısı, altta
 * mor bir yayılma ve kıpırdayan yıldızlar. Sahnenin kendisi değil, onun
 * durgun bir yankısı — three.js yükü olmadan aynı atmosferi versin diye.
 *
 * Yıldızlar sabit tohumlu bir üreteçle dağıtılıyor. Math.random() ile
 * dağıtsaydık sunucunun ürettiği HTML ile tarayıcının ürettiği uyuşmaz ve
 * hydration hatası alırdık; ayrıca dağılım her yenilemede değişirdi.
 */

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

const STARS = (() => {
  const rand = seeded(20260809);
  return Array.from({ length: 130 }, () => {
    const size = 0.9 + rand() * 1.9;
    return {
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
  });
})();

export function SkyBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* ay parıltısı — sahnedeki ay gibi sağ üstte, çok yavaş nefes alır */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(1000px 680px at 88% -10%, rgba(143,180,255,.22) 0%, rgba(116,146,214,.075) 38%, transparent 68%)',
          animation: 'sg-moon 11s ease-in-out infinite',
        }}
      />
      {/* alttan gelen mor yayılma — sahnedeki ufuk parıltısının karşılığı */}
      <div
        className="absolute inset-0"
        style={{
          background: 'radial-gradient(1300px 760px at 46% 118%, rgba(74,66,112,.16) 0%, transparent 62%)',
        }}
      />
      <div className="absolute inset-0">
        {STARS.map((s, i) => (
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
    </div>
  );
}
