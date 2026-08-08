/** Yamaç, üstündeki çim ve ufuktaki uzak tepe siluetleri. */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { fbm, smoothstep, rand } from './util.js';

/**
 * Arazinin yükseklik fonksiyonu. Karakterler bunu kullanarak
 * tam zemine oturuyor, çim de buna göre serpiliyor.
 *
 * z büyükken düz tepe, z küçülünce dik iniş.
 */
export function terrainHeight(x, z) {
  const T = CONFIG.terrain;

  // kenar çizgisi düz olmasın diye hafif dalgalandır
  const wobble = fbm(x * 0.12, 7.3, 2) * T.edgeWobble;
  const t = smoothstep(T.dropEnd, T.dropStart + wobble, z);

  // Aksiyonun geçtiği bölgeyi düzleştir. Kamera ve karakter yükseklikleri
  // tek bir zemin referansına göre ayarlanıyor; burada tümsek olursa
  // kamera yere gömülüyor ya da karakterler havada kalıyor.
  const d = Math.hypot(x, z - T.flatCenterZ);
  const flat = smoothstep(T.flatRadius, T.flatRadius + 10, d);

  // tepedeki yumuşak dalgalanma
  const roll = (fbm(x * 0.085, z * 0.085, 4) * T.rollAmp
              + fbm(x * 0.30, z * 0.30, 3) * T.rollAmp * 0.22) * flat;

  // düşüşün profili: kenardan sonra hızlanarak iner
  const fall = Math.pow(1 - t, 1.5) * T.dropDepth;
  return roll * t - fall;
}

// ─── Yamaç yüzeyi ───────────────────────────────────────────────────────────
function createGround() {
  const T = CONFIG.terrain;
  const geo = new THREE.PlaneGeometry(T.size, T.size, T.segments, T.segments);
  geo.rotateX(-Math.PI / 2);   // XZ düzlemine yatır

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, terrainHeight(x, z));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(CONFIG.terrain.color),
    roughness: 0.97,
    metalness: 0.0,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  // Mesh'i KAYDIRMA. terrainHeight() dünya koordinatıyla çağrılıyor;
  // buraya bir offset koyarsan karakterler ve çim yüzeyden kopar.
  return mesh;
}

// ─── Çim ────────────────────────────────────────────────────────────────────
/** Üç parçalı, uca doğru incelen tek bir çim yaprağı. */
function bladeGeometry() {
  const g = new THREE.BufferGeometry();
  const verts = [], uvs = [], idx = [];
  const SEG = 3;
  for (let i = 0; i <= SEG; i++) {
    const v = i / SEG;
    const w = (1 - v) * 0.5 + 0.04;   // yukarı gittikçe incelir
    verts.push(-w, v, 0, +w, v, 0);
    uvs.push(0, v, 1, v);
  }
  for (let i = 0; i < SEG; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function createGrass(uniforms) {
  const G = CONFIG.grass;
  const geo = bladeGeometry();

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(G.color),
    roughness: 1.0,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  // Rüzgârı ve uç aydınlatmasını hazır malzemeye enjekte ediyoruz;
  // böylece three.js'in ışıklandırması olduğu gibi çalışmaya devam eder.
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWind = { value: G.wind };
    shader.uniforms.uTipColor = { value: new THREE.Color(G.tipColor) };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `
        #include <common>
        uniform float uTime, uWind;
        varying float vH;
      `)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vH = uv.y;
        // yaprağın dibi sabit, ucu salınır
        vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sway = sin(uTime * 1.35 + wp.x * 0.9 + wp.z * 0.7)
                   + 0.5 * sin(uTime * 2.7 + wp.x * 1.9);
        float bend = pow(vH, 1.8) * uWind * 0.30;
        transformed.x += sway * bend;
        transformed.z += cos(uTime * 1.1 + wp.z * 0.8) * bend * 0.6;
      `);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `
        #include <common>
        uniform vec3 uTipColor;
        varying float vH;
      `)
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        // uçlar gökyüzünden ışık alıyormuş gibi açılsın
        diffuseColor.rgb = mix(diffuseColor.rgb, uTipColor, pow(vH, 2.0) * 0.85);
      `);
  };

  const mesh = new THREE.InstancedMesh(geo, mat, G.count);
  mesh.frustumCulled = false;

  const [xMin, xMax, zMin, zMax] = G.area;
  const [clearX, clearZ, clearR] = G.cameraClear;
  const dummy = new THREE.Object3D();
  let n = 0;

  for (let i = 0; i < G.count; i++) {
    const x = rand(xMin, xMax);
    const z = rand(zMin, zMax);

    const y = terrainHeight(x, z);

    // uçurumun aşağısına çim ekme
    if (y < -1.5) continue;

    // Kameraya yaklaştıkça yaprakları kısalt. Tamamen silersen altta
    // çıplak bir şerit kalıyor; olduğu gibi bırakırsan objektifin
    // dibindeki yapraklar ekranı kaplayan dikenlere dönüşüyor.
    const d = Math.hypot(x - clearX, z - clearZ);
    const near = 0.14 + 0.86 * smoothstep(clearR * 0.35, clearR, d);
    if (d < clearR * 0.16) continue;   // tam objektifin önündekiler

    dummy.position.set(x, y, z);
    dummy.rotation.set(rand(-0.12, 0.12), rand(0, Math.PI * 2), rand(-0.16, 0.16));
    const h = rand(...G.height) * near;
    dummy.scale.set(h * rand(0.5, 0.85), h, h);
    dummy.updateMatrix();
    mesh.setMatrixAt(n++, dummy.matrix);
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

// ─── Uzaktaki tepeler ───────────────────────────────────────────────────────
/** Ufka derinlik katan, gittikçe soluklaşan siluet katmanları. */
function createRidges() {
  const group = new THREE.Group();
  const LAYERS = [
    { dist: 120, height: 11, color: '#0b0f1b', seed: 3.1 },
    { dist: 190, height: 17, color: '#101627', seed: 8.7 },
    { dist: 280, height: 26, color: '#151c31', seed: 15.2 },
  ];

  for (const L of LAYERS) {
    // Geniş tut: dar kalırsa katmanın yan kenarı kadraja dikey çizgi olarak girer.
    const W = L.dist * 7.0;
    const N = 120;
    const shape = new THREE.Shape();
    shape.moveTo(-W / 2, -60);

    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const x = -W / 2 + u * W;
      const h = (fbm(u * 4.5 + L.seed, L.seed, 4) * 0.5 + 0.5) * L.height
              + fbm(u * 13 + L.seed, L.seed * 2, 3) * L.height * 0.16;
      shape.lineTo(x, h - L.height * 0.35);
    }
    shape.lineTo(W / 2, -60);
    shape.closePath();

    const mesh = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      // depthWrite açık olmalı: kapalıyken arkadaki yıldızlar tepelerin
      // içinden görünüyordu.
      new THREE.MeshBasicMaterial({ color: new THREE.Color(L.color) })
    );
    mesh.position.set(0, -4, -L.dist);
    mesh.renderOrder = -800;
    group.add(mesh);
  }
  return group;
}

// ─── Dışa açılan API ────────────────────────────────────────────────────────
export function createTerrain(scene) {
  const uniforms = { uTime: { value: 0 } };
  const group = new THREE.Group();

  group.add(createGround());
  if (CONFIG.grass.enabled) group.add(createGrass(uniforms));
  if (CONFIG.terrain.ridges) group.add(createRidges());

  scene.add(group);

  return {
    group,
    update(t) { uniforms.uTime.value = t; },
  };
}
