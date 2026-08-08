/** Gökyüzü kubbesi, yıldız alanı, samanyolu kuşağı ve ay. */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { rand, randInt } from './util.js';

// ─── Gökyüzü kubbesi ────────────────────────────────────────────────────────
// İçten bakılan dev bir küre. Renk, yüksekliğe göre karışıyor;
// üstüne de samanyolunu andıran yumuşak bir bulut bindiriliyor.
const SKY_VERT = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */`
  precision highp float;
  varying vec3 vDir;
  uniform vec3  uZenith, uMid, uHorizon, uGlow;
  uniform float uGlowPower, uNebula, uBandTilt;

  // ucuz 3B gürültü
  float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise(vec3 p){
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p){
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += noise(p) * a; p *= 2.03; a *= 0.5; }
    return s;
  }

  void main() {
    float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);

    // üç kademeli dikey gradyan
    vec3 col = mix(uHorizon, uMid, smoothstep(0.48, 0.72, h));
    col = mix(col, uZenith, smoothstep(0.70, 0.98, h));

    // ufka yakın sıcak parıltı, karakterlerin baktığı yönde biraz daha güçlü
    float horizon = pow(1.0 - abs(vDir.y), uGlowPower);
    float facing  = smoothstep(-0.2, 1.0, -vDir.z) * 0.5 + 0.5;
    col += uGlow * horizon * 0.55 * facing;

    // samanyolu: eğik bir düzleme yakınlığa göre bulut
    vec3 d = normalize(vDir);
    float band = d.y * cos(uBandTilt) - d.x * sin(uBandTilt);
    float bandMask = exp(-band * band * 11.0);
    float clouds = fbm(d * 3.4) * 0.65 + fbm(d * 9.0) * 0.35;
    col += vec3(0.36, 0.40, 0.62) * bandMask * clouds * uNebula;

    // yere doğru karart, arazi ile yumuşak birleşsin
    col *= smoothstep(-0.55, -0.02, vDir.y) * 0.85 + 0.15;

    gl_FragColor = vec4(col, 1.0);
  }
`;

function createDome() {
  const g = new THREE.SphereGeometry(CONFIG.stars.radius * 1.25, 48, 32);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith:    { value: new THREE.Color(CONFIG.sky.zenith) },
      uMid:       { value: new THREE.Color(CONFIG.sky.mid) },
      uHorizon:   { value: new THREE.Color(CONFIG.sky.horizon) },
      uGlow:      { value: new THREE.Color(CONFIG.sky.glow) },
      uGlowPower: { value: CONFIG.sky.glowPower },
      uNebula:    { value: CONFIG.sky.nebula },
      uBandTilt:  { value: CONFIG.stars.bandTilt },
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  return mesh;
}

// ─── Yıldızlar ──────────────────────────────────────────────────────────────
const STAR_VERT = /* glsl */`
  attribute float aSize;
  attribute float aPhase;
  attribute vec3  aColor;
  uniform float uTime, uTwinkle, uPixelRatio;
  varying vec3  vColor;
  varying float vBright;

  void main() {
    vColor = aColor;
    // her yıldız kendi hızında ve fazında parlayıp söner
    float tw = sin(uTime * (0.7 + aPhase * 1.9) + aPhase * 31.4);
    vBright = 1.0 - uTwinkle * 0.5 * (0.5 + 0.5 * tw);

    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uPixelRatio * (260.0 / -mv.z) * (0.65 + vBright * 0.5);
  }
`;

const STAR_FRAG = /* glsl */`
  precision highp float;
  varying vec3  vColor;
  varying float vBright;
  void main() {
    // yumuşak yuvarlak nokta + hafif hale
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float core = smoothstep(0.5, 0.0, d);
    float halo = smoothstep(0.5, 0.12, d) * 0.35;
    float a = core * core + halo;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor * vBright * (1.0 + core * 0.8), a);
  }
`;

/**
 * Küre üstünde düzgün dağılmış rastgele yön, `minY`'nin altı elenir.
 *
 * Eleme (rejection) şart: eskiden ufuk altına düşenlerin y'si KIRPILIYORDU,
 * bu da hepsini aynı düzleme bastırıp normalize edince yoğun bir halka
 * oluşturuyordu — serbest uçuşta yıldızların bazı noktalarda birikmesinin
 * sebebi buydu. Kırpmak dağılımı bozar, elemek bozmaz.
 */
function randomDir(minY = -0.35) {
  const v = new THREE.Vector3();
  for (let i = 0; i < 64; i++) {
    v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1));
    const d2 = v.lengthSq();
    if (d2 > 1 || d2 < 0.02) continue;
    v.normalize();
    if (v.y >= minY) return v;
  }
  return v.set(0, 1, 0);
}

function createStars() {
  const { count, bandCount, radius, sizeMin, sizeMax, bandTilt } = CONFIG.stars;
  const total = count + bandCount;

  const pos = new Float32Array(total * 3);
  const size = new Float32Array(total);
  const phase = new Float32Array(total);
  const color = new Float32Array(total * 3);

  // yıldız renkleri: çoğu beyazımsı, azı mavi ya da amber
  const palette = [
    new THREE.Color('#ffffff'), new THREE.Color('#dfe8ff'), new THREE.Color('#fff2dd'),
    new THREE.Color('#c3d4ff'), new THREE.Color('#ffd9b0'),
  ];
  const weights = [0.46, 0.24, 0.16, 0.09, 0.05];

  for (let i = 0; i < total; i++) {
    let dir;
    if (i < count) {
      dir = randomDir();
    } else {
      // Samanyolu kuşağı: eğik bir büyük çember çevresinde dar şerit.
      // Ufuk altına düşenler yeniden örneklenir — kırpılırsa kuşağın iki
      // ucu tek bir yayda toplanıp göze batan kümeler oluşturuyor.
      const axis = new THREE.Vector3(0, 0, 1);
      dir = new THREE.Vector3();
      for (let k = 0; k < 64; k++) {
        const a = rand(0, Math.PI * 2);
        const off = (Math.random() + Math.random() + Math.random() - 1.5) * 0.20;
        dir.set(Math.cos(a), off, Math.sin(a)).normalize().applyAxisAngle(axis, bandTilt);
        if (dir.y >= -0.35) break;
      }
    }

    pos[i * 3 + 0] = dir.x * radius;
    pos[i * 3 + 1] = dir.y * radius;
    pos[i * 3 + 2] = dir.z * radius;

    // parlaklık dağılımı: çok sayıda sönük, az sayıda parlak yıldız
    const t = Math.pow(Math.random(), 3.1);
    size[i] = sizeMin + (sizeMax - sizeMin) * t + (i >= count ? 0.15 : 0);
    phase[i] = Math.random();

    let r = Math.random(), acc = 0, c = palette[0];
    for (let k = 0; k < weights.length; k++) {
      acc += weights[k];
      if (r <= acc) { c = palette[k]; break; }
    }
    const dim = 0.55 + t * 0.45;
    color[i * 3 + 0] = c.r * dim;
    color[i * 3 + 1] = c.g * dim;
    color[i * 3 + 2] = c.b * dim;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime:       { value: 0 },
      uTwinkle:    { value: CONFIG.stars.twinkle },
      uPixelRatio: { value: Math.min(devicePixelRatio, 2) },
    },
    vertexShader: STAR_VERT,
    fragmentShader: STAR_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

// ─── Ay ─────────────────────────────────────────────────────────────────────
const MOON_FRAG = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  uniform vec3  uColor;
  uniform float uCore;    // diskin yarıçapı (0..0.5)
  void main() {
    float d = length(vUv - 0.5);
    float disc = smoothstep(uCore, uCore * 0.82, d);
    // Gauss sönümü: düzlemin kenarına varmadan tamamen sıfırlanır, yoksa
    // ayın etrafında quad'ın kare sınırı görünür hale geliyor.
    float glow = exp(-d * d * 42.0) * 0.5;
    float a = clamp(disc + glow, 0.0, 1.0);
    if (a < 0.0004) discard;
    gl_FragColor = vec4(uColor * (0.30 + disc * 1.35), a);
  }
`;

function createMoon() {
  const { size, glow, color } = CONFIG.moon;
  const geo = new THREE.PlaneGeometry(glow, glow);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uCore:  { value: (size / glow) * 0.5 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: MOON_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  const d = new THREE.Vector3(...CONFIG.moon.dir).normalize();
  mesh.position.copy(d.multiplyScalar(CONFIG.moon.distance));
  mesh.frustumCulled = false;
  mesh.renderOrder = -900;
  return mesh;
}

// ─── Dışa açılan API ────────────────────────────────────────────────────────
export function createSky(scene) {
  const group = new THREE.Group();
  const dome = createDome();
  const stars = createStars();
  group.add(dome, stars);

  let moon = null;
  if (CONFIG.moon.enabled) {
    moon = createMoon();
    group.add(moon);
  }

  scene.add(group);

  return {
    group,
    /** Kubbe ve ay kamerayı takip eder; hep sonsuzdaymış gibi durur. */
    update(t, camera) {
      stars.material.uniforms.uTime.value = t;
      group.position.copy(camera.position);
      if (moon) moon.lookAt(camera.position);
    },
  };
}
