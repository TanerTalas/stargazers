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
import { track, easeInOut, easeOut, noise2 } from './util.js';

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

    // yukarı bakış: uzun ve yavaş, duraklamadan tek hamlede
    pitch: track([
      { t: B.start,        v: -0.11 },
      { t: turn,           v: -0.03 },
      { t: B.holdGaze,     v: -0.02 },
      { t: B.lookUpBegin,  v: -0.02 },
      { t: B.lookUpEnd,    v: 0.70 },
      { t: B.driftEnd,     v: 0.79 },
    ], easeInOut),

    // birbirlerine bakarken hafif baş eğimi, yukarı bakarken düzelir
    roll: track([
      { t: B.start,        v: 0 },
      { t: turn + 0.9,     v: -dir * 0.09 },
      { t: B.holdGaze,     v: -dir * 0.08 },
      { t: B.lookUpBegin,  v: -dir * 0.08 },
      { t: B.lookUpEnd,    v: -dir * 0.02 },
      { t: B.driftEnd,     v: -dir * 0.02 },
    ], easeOut),

    // yukarı bakınca gövde geriye yaslanır
    lean: track([
      { t: B.start,        v: -0.05 },
      { t: B.lookUpBegin,  v: -0.05 },
      { t: B.lookUpEnd,    v: 0.12 },
      { t: B.driftEnd,     v: 0.14 },
    ], easeInOut),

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
  const camPos = track(keys.map((k) => ({ t: k.t, v: k.pos })), easeInOut);
  const camLook = track(keys.map((k) => ({ t: k.t, v: k.look })), easeInOut);

  // oğlan sağına (kıza) bakar → dir -1 ; kız soluna bakar → dir +1
  const boyGaze = gazeTracks(-1);
  const girlGaze = gazeTracks(+1, CONFIG.girlDelay);

  const _pos = new THREE.Vector3();
  const _look = new THREE.Vector3();

  const duration = B.driftEnd;

  return {
    duration,

    /** Karakterlerin duruşu. Serbest kamerada da çalışmaya devam eder. */
    updateCharacters(t, real, boy, girl) {
      for (const [c, g] of [[boy, boyGaze], [girl, girlGaze]]) {
        c.idle(real);
        // Karakterin yerel eksen yönü. GLB modelleri 180° çevrildiği için
        // pitch ve roll ters işaretli uygulanmalı (bkz. character.js).
        const f = c.flip ?? 1;
        // idle() baş dönüşüne küçük bir salınım ekler, üstüne pozu bindiriyoruz
        c.head.rotation.x = g.pitch(t) * f;
        c.head.rotation.y = g.yaw(t);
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
