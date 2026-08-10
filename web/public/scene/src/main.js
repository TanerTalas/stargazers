/** Sahneyi kurar, döngüyü sürer, arayüzü bağlar. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { CONFIG, beat } from './config.js';
import { createSky } from './sky.js';
import { createMeteors } from './meteors.js';
import { createTerrain } from './terrain.js';
import { createCharacter } from './character.js';
import { createDirector } from './director.js';

// ─── Renderer ───────────────────────────────────────────────────────────────
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = CONFIG.post.exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, innerWidth / innerHeight, 0.05, 1400);

// ─── Işıklar ────────────────────────────────────────────────────────────────
// Ay arkada duruyor: karakterler öne düşen siluetler, kenarları ışık alıyor.
const moonDir = new THREE.Vector3(...CONFIG.moon.dir).normalize();

const moonLight = new THREE.DirectionalLight(0xbcd2ff, 3.6);
moonLight.position.copy(moonDir).multiplyScalar(30);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
moonLight.shadow.camera.near = 1;
moonLight.shadow.camera.far = 60;
moonLight.shadow.camera.left = -6;
moonLight.shadow.camera.right = 6;
moonLight.shadow.camera.top = 6;
moonLight.shadow.camera.bottom = -6;
moonLight.shadow.bias = -0.0012;
scene.add(moonLight);

// Gökyüzünden gelen yumuşak dolgu. Düşük tutulmalı: yamacın yüzeyi yukarı
// baktığı için bu ışığı tam alıyor ve zemin hızla parlıyor. Karakterler
// yandan/arkadan aydınlandığı için buradan az etkileniyorlar.
const hemi = new THREE.HemisphereLight(0x4c5c92, 0x080b14, 0.5);
scene.add(hemi);

// Karakterlerin kenarlarını çizen soğuk kontur ışığı. Kameranın arkasından
// değil, hafif yandan-arkadan gelir; siluetin çizgisi böyle ortaya çıkıyor.
const rim = new THREE.DirectionalLight(0x9fc0ff, 2.2);
rim.position.set(-3.5, 2.2, -3.0);
scene.add(rim);

// ufuktan gelen çok hafif sıcak dolgu, yüzleri ölü göstermesin
const warmFill = new THREE.DirectionalLight(0x6a5a7a, 0.35);
warmFill.position.set(2.5, 0.6, 4);
scene.add(warmFill);

// ─── Sahne içeriği ──────────────────────────────────────────────────────────
const sky = createSky(scene);
const meteors = createMeteors(scene);

// GLB yüklemeleri asenkron — modüller üst seviye await destekliyor.
const W = CONFIG.world;
const [terrain, boy, girl] = await Promise.all([
  createTerrain(scene),
  createCharacter(CONFIG.boy, 'boy'),
  createCharacter(CONFIG.girl, 'girl'),
]);

// İkisini de aynı yüksekliğe oturt: yamaç eğimli olduğu için biri
// diğerinden alçak kalırsa yan yana oturmuş görünmüyorlar.
const baseY = (terrain.heightAt(W.boyX, W.sitZ) + terrain.heightAt(W.girlX, W.sitZ)) / 2;

function place(ch, x, yawToward) {
  ch.root.position.set(x, baseY, W.sitZ);
  ch.root.rotation.y = yawToward;
  scene.add(ch.root);
}
place(boy, W.boyX, -0.13);   // gövdesi kıza doğru azıcık dönük
place(girl, W.girlX, 0.13);

const director = createDirector(baseY);

// Meteorlar bu andan itibaren yağar (config.meteors.startAt)
const meteorStart = beat(CONFIG.meteors.startAt) ?? 0;

// ─── Post-processing ────────────────────────────────────────────────────────
const VIGNETTE_GRAIN = {
  uniforms: {
    tDiffuse: { value: null },
    uAmount:  { value: CONFIG.post.vignette },
    uGrain:   { value: CONFIG.post.grain },
    uSeed:    { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
  `,
  fragmentShader: /* glsl */`
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform float uAmount, uGrain, uSeed;

    // sin() tabanlı hash KULLANMA. Büyük argümanlarda (piksel koordinatı +
    // zaman ofseti) float hassasiyeti bozuluyor ve gürültü yerine yapılı
    // desen çıkıyordu; ofset periyodik olduğu için de aynı bozukluk aynı
    // yerde tekrar tekrar beliriyordu. Bu sürüm bit karıştırmaya dayanıyor.
    float hash(vec2 p){
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      // köşeleri karart
      vec2 d = vUv - 0.5;
      float v = 1.0 - dot(d, d) * uAmount * 2.4;
      c.rgb *= clamp(v, 0.0, 1.0);
      // Gren aynı zamanda dither görevi görür: gökyüzü gradyanındaki
      // 8-bit bantlanmayı kırar. Tohum her kare yenileniyor — periyodik
      // bir zaman ifadesi kullanırsan desen o periyotla geri geliyor.
      float n = hash(gl_FragCoord.xy + uSeed);
      c.rgb += (n - 0.5) * uGrain;
      gl_FragColor = c;
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

let bloomPass = null;
if (CONFIG.post.bloom) {
  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(innerWidth, innerHeight),
    CONFIG.post.bloomStrength,
    CONFIG.post.bloomRadius,
    CONFIG.post.bloomThreshold
  );
  composer.addPass(bloomPass);
}
const grainPass = new ShaderPass(VIGNETTE_GRAIN);
composer.addPass(grainPass);
composer.addPass(new OutputPass());

// ─── Serbest kamera (isteğe bağlı) ──────────────────────────────────────────
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.dampingFactor = 0.08;
orbit.target.set(0, 0.8, -1.2);
orbit.enabled = false;

// ─── Dar ekran kadrajı ──────────────────────────────────────────────────────
// three.js'te fov dikeydir; ekran daraldıkça yatay görüş açısı çöküyor ve
// telefonda iki çocuk kadrajın dışında kalıyor. Karakterlerin oturduğu
// düzlemde en az CONFIG.camera.fit.halfWidth kadar yatay yarı-genişlik
// görünsün diye önce fov açılır, yetmezse kamera düz geriye çekilir.
// Geniş ekranlarda ikisi de devreye girmez: değerler olduğu gibi kalır.
const toRad = (d) => (d * Math.PI) / 180;
const toDeg = (r) => (r * 180) / Math.PI;

// En dar an: kameranın karakterlere en çok yaklaştığı anahtar.
const nearestZ = Math.min(...CONFIG.camera.keys.map((k) => k.pos[2]));

function fitFraming() {
  const F = CONFIG.camera.fit;
  const aspect = innerWidth / innerHeight;
  const d0 = nearestZ - W.sitZ;

  // İstenen yarı-genişliğin gerektirdiği tan(fov/2) — d0 mesafesinde.
  const needTan = F.halfWidth / (aspect * d0);
  const baseTan = Math.tan(toRad(CONFIG.camera.fov) / 2);
  const tan = Math.min(Math.max(baseTan, needTan), Math.tan(toRad(F.maxFov) / 2));

  camera.fov = toDeg(2 * Math.atan(tan));
  camera.aspect = aspect;
  camera.updateProjectionMatrix();

  // fov tavana dayandıysa kalanı mesafeyle kapat.
  const needed = F.halfWidth / (aspect * tan);
  director.setPull(Math.min(Math.max(0, needed - d0), F.maxPull));
}

// ─── Arayüz ─────────────────────────────────────────────────────────────────
const ui = {
  play:     document.getElementById('play'),
  replay:   document.getElementById('replay'),
  free:     document.getElementById('free'),
  collapse: document.getElementById('collapse'),
  panel:    document.getElementById('panel'),
  sign:     document.getElementById('sign'),
};

let sceneTime = 0;
let playing = true;
let freeCam = false;

// ?t=8.5 ile belirli bir ana atlayıp durdurur — beat'leri incelemek için
const params = new URLSearchParams(location.search);
if (params.has('t')) {
  sceneTime = parseFloat(params.get('t')) || 0;
  playing = false;
}

const setPlaying = (v) => {
  playing = v;
  ui.play.textContent = v ? 'Pause' : 'Resume';
};
setPlaying(playing);

const setFreeCam = (v) => {
  freeCam = v;
  orbit.enabled = v;
  ui.free.setAttribute('aria-pressed', String(v));
  if (v) orbit.target.set(0, 0.8, -1.2);
};

// Panel intro boyunca gizli. Bir kez göründükten sonra kalıcı: "baştan
// başlat"tan sonra tekrar 14 saniye kaybolsa kullanıcı arayüzü bozuk sanıyor.
// Gömülü mod (?ui=0): panel ve imza gizli, dış sayfa postMessage ile sürer.
const embedded = params.get('ui') === '0';
if (embedded) { ui.panel.classList.add('gone'); ui.sign.classList.add('gone'); }
const post = (m) => { try { parent.postMessage({ sg: 1, ...m }, '*'); } catch {} };

addEventListener('message', (e) => {
  const d = e.data;
  if (!d || d.sg !== 1 || !d.cmd) return;
  if (d.cmd === 'play')    setPlaying(true);
  if (d.cmd === 'pause')   setPlaying(false);
  if (d.cmd === 'seek')    sceneTime = Math.max(0, +d.t || 0);
  if (d.cmd === 'restart') { sceneTime = 0; setPlaying(true); }
});

let revealed = false;
const reveal = () => {
  if (revealed || embedded) return;
  revealed = true;
  ui.panel.classList.remove('hidden');
  ui.sign.classList.remove('hidden');
};

// ?t= ile açıldıysa sahne zaten inceleniyor demektir, paneli bekletme.
if (params.has('t')) reveal();

ui.play.onclick = () => setPlaying(!playing);
ui.replay.onclick = () => { sceneTime = 0; setPlaying(true); };
ui.free.onclick = () => setFreeCam(!freeCam);
ui.collapse.onclick = () => ui.panel.classList.toggle('collapsed');

// ─── İmleç takibi ───────────────────────────────────────────────────────────
// Dokunmatik cihazlarda tamamen kapalı: gerçek bir imleç yok, parmakla
// dokunma "son konum"da takılı kalıp kafayı orada dondururdu.
const canFollow = CONFIG.pointer.enabled
  && matchMedia('(hover: hover) and (pointer: fine)').matches;
let pointerSeen = false;

if (canFollow) {
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    pointerSeen = true;
    director.setPointer(
      (e.clientX / innerWidth) * 2 - 1,
      -((e.clientY / innerHeight) * 2 - 1)   // yukarı = +
    );
  }, { passive: true });
}

addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); setPlaying(!playing); }
  if (e.key === 'r' || e.key === 'R') ui.replay.click();
  if (e.key === 'f' || e.key === 'F') setFreeCam(!freeCam);
  if (e.key === 'h' || e.key === 'H') {
    ui.panel.classList.toggle('gone');
    ui.sign.classList.toggle('gone');
  }
});

// ─── Döngü ──────────────────────────────────────────────────────────────────
const clock = new THREE.Clock();
let real = 0;
let lastPost = -1;

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  real += dt;

  if (playing) {
    sceneTime += dt;
    if (CONFIG.loop && sceneTime > director.duration) sceneTime = 0;
  }

  // Baş takibi yalnızca intro bittikten sonra ve serbest kamera kapalıyken.
  director.setPointerActive(
    canFollow && pointerSeen && !freeCam && sceneTime >= director.duration
  );
  director.updateCharacters(sceneTime, real, boy, girl, dt);

  // serbest kamerada yönetmen kameraya karışmaz, yoksa ikisi çakışır
  if (freeCam) orbit.update();
  else director.updateCamera(sceneTime, real, camera);

  sky.update(real, camera);
  // Meteorlar çocuklar başını kaldırmaya başlayınca yağmaya başlar.
  meteors.update(dt, camera, sceneTime >= meteorStart);
  terrain.update(real);
  grainPass.uniforms.uSeed.value = Math.random() * 1000;

  if (sceneTime >= director.duration) reveal();

  if (embedded && real - lastPost > 0.05) {
    lastPost = real;
    post({ type: 'time', t: sceneTime, duration: director.duration, playing });
  }

  composer.render();
  requestAnimationFrame(frame);
}

addEventListener('resize', () => {
  fitFraming();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  if (bloomPass) bloomPass.setSize(innerWidth, innerHeight);
});

// Konsoldan kurcalamak için: window.SG.scene, window.SG.meteors ...
window.SG = { THREE, scene, camera, renderer, sky, meteors, terrain, boy, girl, director };

fitFraming();
document.getElementById('loading').classList.add('gone');
if (embedded) post({ type: 'ready', duration: director.duration });
frame();
