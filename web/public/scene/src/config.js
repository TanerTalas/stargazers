/**
 * Sahnenin tüm ayarları burada. 3D bilmeden de oynayabilmen için
 * her değerin ne yaptığı yanına yazılı. Dosyayı kaydet, sayfayı yenile.
 */

/**
 * .glb dosyalarının kökü. Sahne `web/public/scene/` altında durduğu için
 * modeller aynı deploy'dan, `/assets/` yolundan servis ediliyor — dış bir
 * CDN'e bağımlılık yok, geliştirirken internet gerekmiyor.
 *
 * Modelleri başka bir yerden servis etmek istersen tek değiştirmen gereken
 * yer burası, örneğin:
 *   'https://cdn.jsdelivr.net/gh/TanerTalas/stargazers@main/assets/'
 */
const ASSETS = '/assets/';

export const CONFIG = {
  // ─── Sahne yerleşimi ──────────────────────────────────────────────────────
  // Karakterler -Z yönüne, yamacın aşağı indiği tarafa bakar.
  // Kamera +Z tarafında, yani arkalarında durur.
  world: {
    edgeZ: 0,          // yamacın kırıldığı çizgi
    boyX: -0.46,       // oğlanın yatay konumu
    girlX: +0.46,      // kızın yatay konumu
    // Kenardan biraz geride otursunlar: terrain.dropStart'ın gerisinde
    // kalırlarsa yamacın dudağı onları yarı yarıya kapatıyor.
    sitZ: 0.75,
  },

  // ─── Zaman çizelgesi (saniye) ─────────────────────────────────────────────
  // Sahne bu anahtar anlar arasında yumuşak geçiş yapar.
  beats: {
    start:        0.0,   // ufka bakarak otururlar
    boyTurns:     3.0,   // oğlan başını kıza çevirir
    girlTurns:    4.0,   // kız da ona döner (director'da +girlDelay)
    holdGaze:     6.4,   // bir süre birbirlerine bakarlar
    lookUpBegin:  7.4,   // duraklama biter, başlar kalkmaya başlar
    lookUpEnd:   11.6,   // gökyüzüne bakıyorlar (~4 sn süren asıl hareket)
    driftEnd:    14.5,   // kısa kapanış, sahne burada durur
  },
  girlDelay:      1.0,   // kız oğlandan bu kadar sonra döner

  // ─── İmleç takibi ─────────────────────────────────────────────────────────
  // Intro bittikten sonra karakterlerin başı fareyi yavaşça takip eder.
  // Dokunmatik cihazlarda ve serbest kamerada devre dışı.
  pointer: {
    enabled:      true,
    yaw:          0.26,   // yatayda en fazla sapma (radyan, ~15°)
    pitch:        0.17,   // yukarıda en fazla ek eğim (radyan, ~10°)
    // Aşağı bakış YOK: fare aşağı inince kafa nötr poza döner, altına inmez.
    responseTime: 0.9,    // yumuşatma zaman sabiti (sn) — büyüdükçe yavaşlar
  },
  loop: false,           // true yaparsan sahne başa sarar

  // ─── Gökyüzü ──────────────────────────────────────────────────────────────
  sky: {
    zenith:   '#05060f',   // tepe rengi
    mid:      '#101a3a',   // orta kuşak
    horizon:  '#2a3358',   // ufka yakın
    glow:     '#4a4270',   // ufuktaki sıcak parıltı
    glowPower: 7.0,        // parıltının ne kadar dar olduğu (büyük = daha dar)
    nebula:   0.35,        // samanyolu bulutunun yoğunluğu (0 = kapalı)
  },

  stars: {
    count:       5200,   // dağınık yıldız sayısı
    bandCount:   3400,   // samanyolu kuşağındaki ek yıldızlar
    radius:      420,    // yıldız küresinin yarıçapı
    sizeMin:     0.7,
    sizeMax:     3.4,
    twinkle:     0.55,   // 0 = sabit, 1 = çok kıpırdak
    bandTilt:    0.62,   // samanyolu kuşağının eğimi (radyan)
  },

  // Ay artık gökyüzünde GÖRÜNMÜYOR (enabled: false) — ama bu bloğu silme:
  // `dir` sahnenin ana ışığının yönü (main.js). Karakterlerin arkasını
  // aydınlatıp siluetlerini çizen tek şey o; kaldırırsan sahne düzleşir.
  // Yani ay görünmez oldu, ışığı kaldı.
  moon: {
    enabled:  false,
    dir:      [-0.34, 0.46, -0.82],  // ışığın geldiği yön (ay çizilmese de geçerli)
    distance: 300,
    size:     11,
    glow:     46,
    color:    '#cfe0ff',
  },

  // ─── Meteorlar ────────────────────────────────────────────────────────────
  meteors: {
    poolSize:     10,     // aynı anda var olabilecek en fazla meteor
    // Meteor yağmurunun başladığı an (beats içindeki bir isim). Bundan
    // önce gökyüzü sakin; çocuklar başını kaldırınca yağmaya başlıyor.
    startAt:      'lookUpBegin',
    firstDelay:   [0.4, 1.2],   // başladıktan sonra ilk meteora kadar (sn)
    interval:     [1.3, 3.0],   // iki meteor arası bekleme aralığı (sn)
    burstChance:  0.10,   // arada bir gelen ikili/üçlü geçiş ihtimali
    burstCount:   [2, 3],

    // Hepsi bu yöne düşer. Rastgele yön verirsen çapraz kesişiyorlar.
    // Aşağı bileşen baskın olmalı ki kadrajın üstünden girsinler.
    direction:    [0.34, -0.90, -0.26],
    dirJitter:    0.06,   // ortak yönden izin verilen sapma (radyan)

    // Gökyüzünde geçecekleri hedef bölge. spread = ön yönden sapma,
    // elevation = ufuktan yükseklik (radyan).
    // Kamera en fazla ~35° yukarı bakıyor; hedefi bunun üstüne koyarsan
    // meteorlar hiç kadraja girmiyor.
    spread:       0.62,
    elevation:    [0.16, 0.62],
    minSeparation: 0.26,  // ardışık meteorlar arası en az açı (radyan)
    // Hedefin ne kadar yukarı akışından başlar. hız × ömür'den KÜÇÜK
    // olmalı, yoksa meteor hedefe varamadan sönüyor.
    entry:        [45, 85],

    // Yavaş ve sakin. hız × ömür = kat edilen yol.
    speed:        [26, 42],
    life:         [4.0, 6.0],
    length:       [26, 58],
    width:        [1.4, 3.2],
    color:        '#eaf2ff',
    warmColor:    '#ffd9a8',  // bazıları sıcak tonda düşer
    warmChance:   0.28,
  },

  // ─── Yamaç ────────────────────────────────────────────────────────────────
  // Prosedürel arazi yerine GLB mesh. Model 1.9 x 0.49 x 1.76 birimlik bir
  // tepe; sırtı z ≈ -0.5 civarında, oradan -Z'ye doğru iniyor.
  terrain: {
    model:    ASSETS + 'hill.glb',
    scale:    14,          // modeli sahne ölçeğine büyütür
    offset:   [0, 7.3],    // [x, z] — sırtı world.sitZ'nin hemen önüne getirir
    fieldRes: 192,         // yükseklik ızgarası çözünürlüğü (yerleşim için)
    // Tepe yuvarlak olduğu için yüzeyin çoğu ay ışığını dik alıyor;
    // prosedürel düz araziye göre çok daha koyu bir renk gerekiyor.
    color:    '#0c1017',
  },

  grass: {
    // Kapalı. Bu çim eski düz prosedürel arazi için ayarlanmıştı; heykel
    // gibi modellenmiş tepenin üstünde yapraklar dağınık çam ağacı gibi
    // okunuyor ve zemini gereksiz aydınlatıyor. Tepenin kendi yüzey
    // detayı yeterli. Açmak istersen yaprakları çok daha kısa ve
    // yoğun yapman, rengini de zeminle yakınlaştırman gerekir.
    enabled:  false,
    count:    38000,   // performans sorunu olursa düşür ya da kapat
    // Kameranın durduğu z ≈ 2'nin ilerisinde bitmeli, yoksa objektifin
    // dibindeki çimler ekranı kaplayan bir duvara dönüşüyor.
    // zMax kameranın başlangıç z'sini (4.7) geçmeli, yoksa objektifle
    // çimin bittiği yer arasında çıplak bir şerit kalıyor.
    area:     [-10, 10, -0.9, 7.6],  // [xMin, xMax, zMin, zMax]
    // Kameraya yakın yaprakların kısaltılacağı bölge: [x, z, yarıçap]
    cameraClear: [0, 5.0, 3.4],
    minY:     -2.0,   // yamacın bu yüksekliğin altına çim ekilmez
    height:   [0.05, 0.13],
    wind:     0.5,
    color:    '#0e131c',
    tipColor: '#2b3750',   // uçlar gökyüzünden ışık alır
  },

  // ─── Karakterler ──────────────────────────────────────────────────────────
  // Gece sahnesi: renkler koyu, biçimi arkadan gelen ay ışığı çiziyor.
  // GLB sürümü: modeller assets/ altında, iskelet + ağırlık eklenmiş halleri.
  // standHeight = ayakta boy (birim), hipFraction = kalçanın tabandan oranı.
  // Figür kalçaya kadar zeminin altına gömülüyor; oturma izlenimi böyle veriliyor.
  boy: {
    model: ASSETS + 'boy_rigged.glb',
    top:   '#1e2c3a',
    standHeight: 1.45,
    hipFraction: 0.275,
  },
  girl: {
    model: ASSETS + 'girl_rigged.glb',
    top:   '#2e1f2b',
    standHeight: 1.36,
    hipFraction: 0.275,
  },

  // ─── Kamera ───────────────────────────────────────────────────────────────
  camera: {
    fov:   38,
    // Zaman çizelgesindeki anahtar duruşlar: [konum, baktığı nokta]
    // Kamera çocukların baş hizasının ALTINDA kalmalı; yoksa gökyüzü yerine
    // karanlık yamaca karşı siluet oluyorlar.
    // y değerleri zemine göredir; director bunlara oturma yüksekliğini ekler.
    //
    // Kamera TAM ARKADA ve ORTADA durur (x = 0) — sağa sola hiç kaymaz.
    // Sadece iki hareketi var:
    //   1) z boyunca yavaşça yaklaşır (arkadan zoom gibi)
    //   2) çocuklar başını kaldırırken bakışı yukarı kayar
    // Kamera yüksekliği baş hizasının altında kalmalı, yoksa çocuklar
    // gökyüzü yerine karanlık yamaca karşı siluet oluyor.
    // holdGaze ve lookUpBegin anahtarları BİLEREK aynı: o aralık tam bir
    // duraklama. Aralarına farklı bir değer koyarsan, kamera holdGaze'de
    // sıfır hıza inip 1.6 saniyelik kısa bir segmentte yeniden hızlanıyor
    // ve asıl yaklaşmadan bile hızlı, göze batan bir itiş oluşuyor.
    //
    // Yaklaşma start → holdGaze arasında tamamlanır, sonra yalnızca
    // bakış yukarı kayar.
    //
    // Bu anahtarlar smoothTrack ile sürülüyor (director.js): ara
    // anahtarlarda hız kesilmez, yalnızca değeri aynı bırakılan
    // aralıklar (holdGaze → lookUpBegin) düz durur. lookUpEnd yukarı
    // dönüşün ORTASINDA bir anahtar — orada durmamalı, sadece hareketin
    // hızını biçimlendiriyor.
    keys: [
      // Yaklaşma mesafesi bilinçli olarak kısa: eğrinin tepe hızı
      // ortalamanın çok üstünde, uzun tutarsan yumuşak bir kaydırma
      // yerine itiş gibi hissediliyor.
      { t: 'start',       pos: [0, 0.48, 5.26], look: [0, 0.80, -0.80] },
      { t: 'holdGaze',    pos: [0, 0.46, 4.45], look: [0, 0.84, -0.95] },
      { t: 'lookUpBegin', pos: [0, 0.46, 4.45], look: [0, 0.84, -0.95] },
      { t: 'lookUpEnd',   pos: [0, 0.45, 4.25], look: [0, 2.05, -2.80] },
      { t: 'driftEnd',    pos: [0, 0.44, 4.20], look: [0, 2.55, -3.70] },
    ],
    handheld: 0.18,   // çok hafif nefes; yatayda kaydırmaz (0 = sabit tripod)

    // ─── Dar ekranlarda kadraj (telefon / portre) ───────────────────────────
    // three.js'te fov DİKEYdir: ekran daralınca dikey açı sabit kalır, yatay
    // açı çöker ve iki çocuk kadrajın dışında kalır. Aşağıdaki değerler her
    // yeniden boyutlandırmada kamerayı bu bantta tutar (bkz. main.js/fitFraming).
    //
    // Önce fov açılır, yetmezse kamera düz geriye çekilir — ikisi birden,
    // çünkü yalnız fov açmak balıkgözü, yalnız geri çekmek de çocukları
    // uzaktaki iki noktaya çeviriyor.
    fit: {
      // Karakterlerin oturduğu düzlemde kadraja girmesi gereken yatay
      // yarı-genişlik (birim). İkisinin siluetleri toplam ±0.83 kaplıyor;
      // aradaki fark kenar boşluğu.
      halfWidth: 1.15,
      maxFov:    50,    // fov bunun üstüne çıkmaz (perspektif bozulmasın)
      maxPull:   3.5,   // kamera en fazla bu kadar birim geri çekilir
    },
  },

  // ─── Görüntü işleme ───────────────────────────────────────────────────────
  post: {
    bloom:      true,
    bloomStrength: 0.62,
    bloomRadius:   0.75,
    bloomThreshold: 0.16,
    vignette:   0.58,
    grain:      0.035,
    exposure:   1.05,
  },
};

/** Zaman çizelgesindeki isimli anı saniyeye çevirir. */
export const beat = (name) => CONFIG.beats[name];
