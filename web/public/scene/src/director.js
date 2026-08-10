/**
 * Sahnenin yönetmeni: kamerayı ve karakterlerin baş/gövde duruşunu
 * zaman çizelgesine göre sürer.
 *
 * Karakterler -Z yönüne bakar, dolayısıyla:
 *   head.rotation.y < 0  →  +X'e (sağa) bakar
 *   head.rotation.x > 0  →  yukarı bakar
 *   torso.rotation.x > 0 →  geriye yaslanır
 */
import * as THREE from 'three';
import { CONFIG, beat } from './config.js';
import { track, smoothTrack, easeInOut, easeOut, noise2, clamp } from './util.js';

const B = CONFIG.beats;

/** Bir karakterin baş ve gövde çizelgesi. `dir` +1 ise sola, -1 ise sağa döner. */
function gazeTracks(dir, delay = 0) {
  const turn = (dir < 0 ? B.boyTurns : B.girlTurns) + delay;

  return {
    // Yana dönüş. Arkadan bakıldığında yüz olmadığı için dönüşün tek okunma
    // yolu siluet; o yüzden açı cömert tutuldu.
    //
    // holdGaze ile lookUpBegin arasındaki değerler BİLEREK aynı: o aralık
    // tam bir duraklama. Araya farklı bir değer koyarsan ikisi birden
    // öne doğru küçük bir dönüş yapıyor, sonra donup kalıyor ve bu ayrı
    // bir mini hareket gibi okunuyor.
    yaw: track([
      { t: B.start,        v: dir * 0.05 },
      { t: turn - 0.7,     v: dir * 0.05 },
      { t: turn + 0.9,     v: dir * 0.78 },
      { t: B.holdGaze,     v: dir * 0.72 },
      { t: B.lookUpBegin,  v: dir * 0.72 },
      { t: B.lookUpEnd,    v: dir * 0.20 },
      { t: B.driftEnd,     v: dir * 0.15 },
    ], easeInOut),

    // Gövde de kafayla birlikte kısmen döner — hareketi siluette asıl
    // görünür kılan bu.
    bodyYaw: track([
      { t: B.start,        v: 0 },
      { t: turn - 0.7,     v: 0 },
      { t: turn + 1.1,     v: dir * 0.26 },
      { t: B.holdGaze,     v: dir * 0.24 },
      { t: B.lookUpBegin,  v: dir * 0.24 },
      { t: B.lookUpEnd,    v: dir * 0.05 },
      { t: B.driftEnd,     v: dir * 0.04 },
    ], easeInOut),

    // Yukarı bakış: uzun ve yavaş, duraklamadan tek hamlede. Kamerayla
    // aynı sebeple smoothTrack — lookUpEnd bir ara anahtar, orada durmamalı.
    pitch: smoothTrack([
      { t: B.start,        v: -0.11 },
      { t: turn,           v: -0.03 },
      { t: B.holdGaze,     v: -0.02 },
      { t: B.lookUpBegin,  v: -0.02 },
      { t: B.lookUpEnd,    v: 0.70 },
      { t: B.driftEnd,     v: 0.79 },
    ]),

    // birbirlerine bakarken hafif baş eğimi, yukarı bakarken düzelir
    roll: track([
      { t: B.start,        v: 0 },
      { t: turn + 0.9,     v: -dir * 0.09 },
      { t: B.holdGaze,     v: -dir * 0.08 },
      { t: B.lookUpBegin,  v: -dir * 0.08 },
      { t: B.lookUpEnd,    v: -dir * 0.02 },
      { t: B.driftEnd,     v: -dir * 0.02 },
    ], easeOut),

    // Yukarı bakınca gövde geriye yaslanır — kafayla birlikte, tek hamlede.
    lean: smoothTrack([
      { t: B.start,        v: -0.05 },
      { t: B.lookUpBegin,  v: -0.05 },
      { t: B.lookUpEnd,    v: 0.12 },
      { t: B.driftEnd,     v: 0.14 },
    ]),

    // Birbirlerine doğru yana yaslanma. Arkadan bakıldığında dönüşü
    // ele veren en güçlü ipucu bu — kafa dönüşü siluette kaybolurken
    // omuz çizgisinin eğilmesi hemen görülüyor.
    tilt: track([
      { t: B.start,        v: 0 },
      { t: turn - 0.5,     v: 0 },
      { t: turn + 1.2,     v: -dir * 0.15 },
      { t: B.holdGaze,     v: -dir * 0.14 },
      { t: B.lookUpBegin,  v: -dir * 0.14 },
      { t: B.lookUpEnd,    v: -dir * 0.03 },
      { t: B.driftEnd,     v: -dir * 0.02 },
    ], easeInOut),
  };
}

/**
 * @param {number} baseY  karakterlerin oturduğu gerçek zemin yüksekliği.
 *   Kamera anahtarlarındaki y değerleri buna göre kaydırılır; böylece
 *   arazi gürültüsünü değiştirsen bile kadraj bozulmaz.
 */
export function createDirector(baseY = 0) {
  // config'teki isimli anları saniyeye çevirip kamera izlerini kur
  const keys = CONFIG.camera.keys.map((k) => ({
    t: beat(k.t),
    pos: [k.pos[0], k.pos[1] + baseY, k.pos[2]],
    look: [k.look[0], k.look[1] + baseY, k.look[2]],
  }));
  // smoothTrack: yukarı dönüş iki segmente bölündüğü için `track` ile
  // kamera lookUpEnd'de tam durup yeniden kalkıyordu. Bu eğri ara
  // anahtarlarda hızı kesmez, holdGaze'deki duraklamayı ise korur.
  const camPos = smoothTrack(keys.map((k) => ({ t: k.t, v: k.pos })));
  const camLook = smoothTrack(keys.map((k) => ({ t: k.t, v: k.look })));

  // oğlan sağına (kıza) bakar → dir -1 ; kız soluna bakar → dir +1
  const boyGaze = gazeTracks(-1);
  const girlGaze = gazeTracks(+1, CONFIG.girlDelay);

  const _pos = new THREE.Vector3();
  const _look = new THREE.Vector3();

  const duration = B.driftEnd;

  // Dar ekranlarda kamerayı geri çeken pay (bkz. main.js/fitFraming).
  // Bakış yönü boyunca DEĞİL, düz +Z boyunca uygulanır: sonda bakış yukarı
  // döndüğü için "geri" yönü aşağı-geriye bakıyor ve kamerayı yamacın
  // içine sokuyordu. Düz geri çekmede kamera yüksekliği korunuyor.
  let pull = 0;

  // ── imleç takibi ────────────────────────────────────────────────────────
  // Zaman çizelgesindeki pozun ÜSTÜNE binen ek ofset. Kapalıyken hedef 0
  // olduğu için kafa kendiliğinden nötr poza geri süzülür.
  const P = CONFIG.pointer;
  const pointer = { x: 0, y: 0, active: false };
  const follow = [{ x: 0, y: 0 }, { x: 0, y: 0 }];

  return {
    duration,

    /** @param {number} nx  -1..1 (sağ +)  @param {number} ny  -1..1 (yukarı +) */
    setPointer(nx, ny) { pointer.x = nx; pointer.y = ny; },
    setPointerActive(on) { pointer.active = on; },

    /** Kameranın geri çekilme payı (birim). Dar ekranlarda > 0. */
    setPull(v) { pull = v; },

    /** Karakterlerin duruşu. Serbest kamerada da çalışmaya devam eder. */
    updateCharacters(t, real, boy, girl, dt = 1 / 60) {
      // Hedef ofset. ny negatifken (fare aşağıda) 0'a kırpılıyor:
      // karakterler aşağı bakamaz, yalnızca nötre döner.
      const tx = pointer.active ? clamp(pointer.x, -1, 1) : 0;
      const ty = pointer.active ? clamp(pointer.y, 0, 1) : 0;

      const pairs = [[boy, boyGaze], [girl, girlGaze]];
      for (let i = 0; i < pairs.length; i++) {
        const [c, g] = pairs[i];

        // Üstel yumuşatma — takibi yavaş kılan şey bu. İki karakterin zaman
        // sabiti hafif farklı, yoksa kafalar tıpatıp aynı anda dönüp
        // mekanik duruyor.
        const s = follow[i];
        const k = 1 - Math.exp(-dt / (P.responseTime * (1 + i * 0.15)));
        s.x += (tx - s.x) * k;
        s.y += (ty - s.y) * k;

        c.idle(real);
        // Karakterin yerel eksen yönü. GLB modelleri 180° çevrildiği için
        // pitch ve roll ters işaretli uygulanmalı (bkz. character.js).
        const f = c.flip ?? 1;
        // idle() baş dönüşüne küçük bir salınım ekler, üstüne pozu bindiriyoruz.
        // Ekranda sağ = dünyada +X = negatif yaw, o yüzden s.x çıkarılıyor.
        c.head.rotation.x = (g.pitch(t) + s.y * P.pitch) * f;
        c.head.rotation.y = g.yaw(t) - s.x * P.yaw;
        c.head.rotation.z += g.roll(t) * f;
        c.torso.rotation.x = g.lean(t) * f;
        c.torso.rotation.y = g.bodyYaw(t);
        c.torso.rotation.z = g.tilt(t) * f;
      }
    },

    /**
     * Kameranın zaman çizelgesindeki duruşu.
     * @param {number} t     sahne zamanı (saniye)
     * @param {number} real  gerçek zaman — duraklatınca bile süren titreşim
     */
    updateCamera(t, real, camera) {
      const p = camPos(t);
      const l = camLook(t);
      _pos.set(p[0], p[1], p[2]);
      _look.set(l[0], l[1], l[2]);

      // Zaman çizelgesi bittikten sonra da çok yavaş süzülmeye devam etsin.
      // Yalnızca dikeyde: kamera yatayda kaymamalı.
      const after = Math.max(0, t - duration);
      _pos.y += Math.sin(after * 0.07) * 0.035;
      _look.y += Math.sin(after * 0.05) * 0.12;

      // Dar ekran payı. Sabit bir kaydırma olduğu için zaman çizelgesindeki
      // yaklaşma hareketi olduğu gibi korunuyor, sahne yalnızca uzaktan
      // izleniyor.
      _pos.z += pull;

      // Çok hafif nefes. Yatay bileşen yok — kameranın sağa sola
      // oynaması istenmiyor.
      const h = CONFIG.camera.handheld;
      if (h > 0) {
        _pos.y += noise2(real * 0.22, 5.7) * 0.014 * h;
        _pos.z += noise2(real * 0.17, 11.3) * 0.012 * h;
        _look.y += noise2(real * 0.15, 33.9) * 0.022 * h;
      }

      camera.position.copy(_pos);
      camera.lookAt(_look);
    },
  };
}
