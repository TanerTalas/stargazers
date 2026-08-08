/**
 * Yamaç: GLB mesh + üstünde instanced çim.
 *
 * Model (assets/hill.glb) Meshy'den geliyor — normal, UV ve materyal yok,
 * sadece POSITION. Normaller yüklenirken hesaplanıyor.
 *
 * Karakterlerin ve çimin yüzeye oturabilmesi için mesh'ten bir **yükseklik
 * ızgarası** çıkarılıyor: her vertex kendi hücresine düşüyor, hücrede en
 * yüksek Y tutuluyor. Sonra iki doğrusal ara değerle örnekleniyor. Raycast
 * yerine bunu kullanıyoruz; 324 bin üçgene karşı on binlerce ışın atmak
 * yükleme süresini dakikalara çıkarırdı.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CONFIG } from './config.js';
import { rand, smoothstep } from './util.js';

const loader = new GLTFLoader();

// ─── Yükseklik ızgarası ─────────────────────────────────────────────────────
function buildHeightField(object, res) {
  const box = new THREE.Box3().setFromObject(object);
  const minX = box.min.x, minZ = box.min.z;
  const spanX = box.max.x - minX, spanZ = box.max.z - minZ;

  const h = new Float32Array(res * res).fill(-Infinity);
  const v = new THREE.Vector3();

  object.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      const gx = Math.min(res - 1, Math.max(0, Math.floor(((v.x - minX) / spanX) * res)));
      const gz = Math.min(res - 1, Math.max(0, Math.floor(((v.z - minZ) / spanZ) * res)));
      const k = gz * res + gx;
      if (v.y > h[k]) h[k] = v.y;
    }
  });

  // Boş hücreleri komşularından doldur (mesh kenarlarında birkaç tane olur)
  for (let pass = 0; pass < 4; pass++) {
    let filled = 0;
    for (let z = 0; z < res; z++) {
      for (let x = 0; x < res; x++) {
        const k = z * res + x;
        if (h[k] !== -Infinity) continue;
        let sum = 0, n = 0;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, nz = z + dz;
          if (nx < 0 || nz < 0 || nx >= res || nz >= res) continue;
          const nv = h[nz * res + nx];
          if (nv !== -Infinity) { sum += nv; n++; }
        }
        if (n) { h[k] = sum / n; filled++; }
      }
    }
    if (!filled) break;
  }
  for (let i = 0; i < h.length; i++) if (h[i] === -Infinity) h[i] = box.min.y;

  return {
    box,
    /** Dünya (x,z) noktasındaki yüzey yüksekliği. */
    sample(x, z) {
      const fx = ((x - minX) / spanX) * res - 0.5;
      const fz = ((z - minZ) / spanZ) * res - 0.5;
      const x0 = Math.min(res - 2, Math.max(0, Math.floor(fx)));
      const z0 = Math.min(res - 2, Math.max(0, Math.floor(fz)));
      const tx = Math.min(1, Math.max(0, fx - x0));
      const tz = Math.min(1, Math.max(0, fz - z0));
      const a = h[z0 * res + x0],       b = h[z0 * res + x0 + 1];
      const c = h[(z0 + 1) * res + x0], d = h[(z0 + 1) * res + x0 + 1];
      return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
    },
    shift(dy) { for (let i = 0; i < h.length; i++) h[i] += dy; },
  };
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

function createGrass(uniforms, heightAt) {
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
    const y = heightAt(x, z);

    // yamacın çok aşağısına çim ekme
    if (y < CONFIG.grass.minY) continue;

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

// ─── Dışa açılan API ────────────────────────────────────────────────────────
export async function createTerrain(scene) {
  const T = CONFIG.terrain;
  const uniforms = { uTime: { value: 0 } };
  const group = new THREE.Group();

  const gltf = await loader.loadAsync(T.model);
  const hill = gltf.scene;

  hill.scale.setScalar(T.scale);
  hill.position.set(T.offset[0], 0, T.offset[1]);
  hill.updateMatrixWorld(true);

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(T.color),
    roughness: 0.97,
    metalness: 0.0,
  });
  hill.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.computeVertexNormals();   // modelde normal yok
    o.material = mat;
    o.receiveShadow = true;
  });

  // Yükseklik ızgarasını kur, sonra tepeyi dikeyde kaydır: karakterlerin
  // oturduğu noktadaki yüzey tam y = 0'a gelsin. Kamera anahtarları da
  // bu referansa göre yazıldığı için kadraj kendiliğinden tutuyor.
  const field = buildHeightField(hill, T.fieldRes);
  const h0 = field.sample(0, CONFIG.world.sitZ);
  hill.position.y = -h0;
  hill.updateMatrixWorld(true);
  field.shift(-h0);

  const heightAt = (x, z) => field.sample(x, z);

  group.add(hill);
  if (CONFIG.grass.enabled) group.add(createGrass(uniforms, heightAt));
  scene.add(group);

  return {
    group,
    heightAt,
    update(t) { uniforms.uTime.value = t; },
  };
}
