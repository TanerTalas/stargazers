/**
 * GLB karakter yükleyici.
 *
 * Meshy'den gelen boy.glb / girl.glb tek parça mesh; iskeletleri yoktu.
 * `assets/*_rigged.glb` dosyaları bu modellere kemik + skinning ağırlığı
 * eklenmiş halleri (14 kemik: hips, spine, chest, head, kollar, bacaklar).
 * Sahnenin ihtiyacı olan tek şey `head` ve `spine` eklemlerini döndürebilmek.
 *
 * Oturma pozu: modeller ayakta modellenmiş ve bacakları oturur pozisyona
 * katlayacak ağırlıklandırma yok. Bunun yerine figür kalça hizasına kadar
 * zeminin altına gömülüyor — kameradan (tam arkadan) bakınca oturuyor
 * görünüyorlar, bacaklar zaten yamacın içinde kalıyor.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

/**
 * @param {object} palette  config.js'teki boy/girl bloğu
 * @param {'boy'|'girl'} type
 */
export async function createCharacter(palette, type) {
  const gltf = await loader.loadAsync(palette.model);
  const model = gltf.scene;

  // ── kemikleri isimden bul ────────────────────────────────────────────────
  const bones = {};
  model.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  for (const need of ['head', 'spine']) {
    if (!bones[need]) throw new Error(`${palette.model}: bone '${need}' not found`);
  }

  // ── gece paleti: modeller renksiz geliyor, koyu siluete boyuyoruz ────────
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.top),
    roughness: 0.9,
    metalness: 0.0,
  });
  model.traverse((o) => {
    if (!o.isMesh && !o.isSkinnedMesh) return;
    o.material = mat;
    o.castShadow = true;
    o.receiveShadow = true;
    o.frustumCulled = false;   // skinning sonrası sınır kutusu güvenilir değil
  });

  // ── ölçek ve yerleşim ────────────────────────────────────────────────────
  // Bind duruşundaki ölçüler alınır (henüz poz verilmedi).
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const s = palette.standHeight / size.y;
  model.scale.setScalar(s);

  // Bu modellerin yüzü kendi yerel uzayında +Z'ye bakıyor. Sahnedeki
  // karakterler -Z'ye (uçuruma) bakmalı, kamera arkalarında; o yüzden
  // 180° çeviriyoruz.
  model.rotation.y = Math.PI;

  // Kalçayı y = 0'a getir, yatayda ortala. Kalçanın altı zeminin altında
  // kalır; oturma izlenimini bu veriyor.
  // 180° dönüş yatay merkez ofsetinin işaretini de çeviriyor.
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(
    center.x * s,
    -(box.min.y * s) - palette.hipFraction * palette.standHeight,
    center.z * s
  );

  // Dış sarmalayıcı: sahne bunu konumlandırıp döndürür, iç dönüşüm bozulmaz.
  const root = new THREE.Group();
  root.add(model);

  const phase = Math.random() * Math.PI * 2;
  const head = bones.head;
  const torso = bones.spine;
  const baseTorsoY = torso.position.y;

  return {
    root, head, torso, type, bones, model,

    // Model 180° çevrildiği için kemiklerin yerel X ve Z eksenleri de
    // ters döndü: yönetmen pitch / roll değerlerini bu katsayıyla çarpar.
    // Y ekseni (yaw) dönüşten etkilenmiyor, o yüzden ayrı katsayı yok.
    flip: -1,

    /** Sürekli çalışan mikro hareket. Yönetmen bunun üstüne poz bindirir. */
    idle(t) {
      const b = Math.sin(t * 0.9 + phase);
      torso.position.y = baseTorsoY + b * 0.004;
      head.rotation.z = Math.sin(t * 0.53 + phase) * 0.018;
    },
  };
}
