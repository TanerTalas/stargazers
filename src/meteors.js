/**
 * Meteor sistemi.
 *
 * Tasarım kararları:
 *  - Hepsi ortak bir yöne düşer (küçük sapmayla). Rastgele yönler verince
 *    çapraz kesişiyorlar ve dağınık duruyor.
 *  - Kadrajın ÜSTÜNDEN girerler: önce gökyüzünde bir hedef nokta seçilir,
 *    sonra meteor o noktanın hareket yönü boyunca yukarı akışına konur.
 *    Böylece yoktan belirmek yerine üstten süzülerek girerler.
 *  - Ardışık meteorlar arasında en az bir açı farkı zorunlu; yoksa
 *    üst üste biniyorlar.
 *  - Sönme iki uçta da smoothstep: ani kaybolma olmuyor.
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { rand, randInt } from './util.js';

const TRAIL_FRAG = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  uniform vec3  uColor;
  uniform float uFade;
  void main() {
    // uv.x: 1 = baş (parlak), 0 = kuyruk (sönük)
    float along  = pow(vUv.x, 3.5);
    // yüksek üs = ince, keskin çekirdek; düşük üs = yayvan leke
    float across = pow(sin(vUv.y * 3.14159265), 3.0);

    float head = smoothstep(0.90, 1.0, vUv.x) * across;
    float a = (along * across * 0.95 + head * 1.7) * uFade;
    if (a < 0.002) discard;
    gl_FragColor = vec4(uColor * (1.15 + head * 2.6), a);
  }
`;

const TRAIL_VERT = `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

const smoothstep01 = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

class Meteor {
  constructor() {
    // Geometriyi kaydır: baş yerelde x=0'da, kuyruk -x yönünde uzanır.
    const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
    geo.translate(-0.5, 0, 0);

    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(CONFIG.meteors.color) },
        uFade:  { value: 0 },
      },
      vertexShader: TRAIL_VERT,
      fragmentShader: TRAIL_FRAG,
      transparent: true,
      // depthWrite kapalı, depthTest AÇIK: gökyüzü kubbesi derinlik yazmadığı
      // için meteorlar orada görünür kalır, ama karakterlerin ve yamacın
      // arkasına düzgün geçerler. Test kapalıyken kafaların önünden geçiyorlardı.
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 500;

    this.alive = false;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.age = 0;
    this.life = 1;
    this.length = 20;
    this.width = 0.5;

    this._m = new THREE.Matrix4();
    this._x = new THREE.Vector3();
    this._y = new THREE.Vector3();
    this._z = new THREE.Vector3();
    this._toCam = new THREE.Vector3();
  }

  /**
   * @param {THREE.Vector3} target  gökyüzünde geçeceği nokta
   * @param {THREE.Vector3} dir     düşüş yönü (birim)
   */
  spawn(target, dir) {
    const C = CONFIG.meteors;

    this.vel.copy(dir).multiplyScalar(rand(...C.speed));
    // hedefin yukarı akışına yerleştir: kadrajın üstünden girsin
    this.pos.copy(target).addScaledVector(dir, -rand(...C.entry));

    this.length = rand(...C.length);
    this.width = rand(...C.width);
    this.life = rand(...C.life);
    this.age = 0;
    this.alive = true;
    this.mesh.visible = true;

    const warm = Math.random() < C.warmChance;
    this.mat.uniforms.uColor.value.set(warm ? C.warmColor : C.color);
  }

  update(dt, camera) {
    if (!this.alive) return;
    this.age += dt;
    if (this.age >= this.life) {
      this.alive = false;
      this.mesh.visible = false;
      return;
    }

    this.pos.addScaledVector(this.vel, dt);

    // İki uçta da yumuşak geçiş. Sönme erken başlar ve uzun sürer;
    // meteor ömrünün sonunda tam sıfıra iner, ani kesilme olmaz.
    const k = this.age / this.life;
    this.mat.uniforms.uFade.value =
      smoothstep01(0, 0.18, k) * smoothstep01(1.0, 0.45, k);

    // Yerel eksenler: x = hareket yönü, z ≈ kameraya bakan normal
    this._x.copy(this.vel).normalize();
    this._toCam.copy(camera.position).sub(this.pos).normalize();
    this._y.crossVectors(this._toCam, this._x);
    if (this._y.lengthSq() < 1e-6) this._y.set(0, 1, 0);
    this._y.normalize();
    this._z.crossVectors(this._x, this._y);

    const e = this._m.elements;
    e[0] = this._x.x * this.length; e[1] = this._x.y * this.length; e[2] = this._x.z * this.length; e[3] = 0;
    e[4] = this._y.x * this.width;  e[5] = this._y.y * this.width;  e[6] = this._y.z * this.width;  e[7] = 0;
    e[8] = this._z.x;               e[9] = this._z.y;               e[10] = this._z.z;              e[11] = 0;
    e[12] = this.pos.x;             e[13] = this.pos.y;             e[14] = this.pos.z;             e[15] = 1;
    this.mesh.matrix.copy(this._m);
    this.mesh.matrixWorld.copy(this._m);
  }
}

export function createMeteors(scene) {
  const C = CONFIG.meteors;
  const group = new THREE.Group();
  const pool = [];
  for (let i = 0; i < C.poolSize; i++) {
    const m = new Meteor();
    pool.push(m);
    group.add(m.mesh);
  }
  scene.add(group);

  const baseDir = new THREE.Vector3(...C.direction).normalize();
  const R = CONFIG.stars.radius * 0.72;

  let next = rand(...C.firstDelay);
  const recent = [];   // son hedef yönleri — üst üste binmeyi engellemek için

  /** Kameranın izlediği gökyüzü parçasında bir hedef nokta seçer. */
  function pickTarget() {
    for (let attempt = 0; attempt < 12; attempt++) {
      const az = rand(-C.spread, C.spread);
      const el = rand(...C.elevation);
      const t = new THREE.Vector3(
        Math.cos(el) * Math.sin(az) * R,
        Math.sin(el) * R,
        -Math.cos(el) * Math.cos(az) * R
      );
      const n = t.clone().normalize();
      const tooClose = recent.some((r) => n.angleTo(r) < C.minSeparation);
      if (!tooClose || attempt === 11) {
        recent.push(n);
        if (recent.length > 5) recent.shift();
        return t;
      }
    }
    return null;
  }

  /** Ortak yöne küçük bir sapma ekler — hepsi tıpatıp aynı olmasın. */
  function jitteredDir() {
    const d = baseDir.clone();
    const axis = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
    d.applyAxisAngle(axis, rand(-C.dirJitter, C.dirJitter));
    return d.normalize();
  }

  const launch = () => {
    const free = pool.find((m) => !m.alive);
    if (!free) return;
    const target = pickTarget();
    if (target) free.spawn(target, jitteredDir());
  };

  return {
    group,
    /**
     * @param {boolean} enabled  false ise yeni meteor doğmaz; hâlihazırda
     *   düşmekte olanlar yolunu tamamlar (ani kesilme olmaz).
     */
    update(dt, camera, enabled = true) {
      if (!enabled) next = rand(...C.firstDelay);
      if (enabled) next -= dt;
      if (enabled && next <= 0) {
        if (Math.random() < C.burstChance) {
          const n = randInt(...C.burstCount);
          for (let i = 0; i < n; i++) setTimeout(launch, i * rand(280, 700));
        } else {
          launch();
        }
        next = rand(...C.interval);
      }
      // Grup dünya uzayında sabit kalır (birim matris), böylece
      // her meteorun elle kurduğu matrixWorld olduğu gibi geçerli olur.
      for (const m of pool) m.update(dt, camera);
    },
  };
}
