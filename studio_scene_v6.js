import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const PLAN_URL = window.__PLAN_URL__ || 'https://cdn.jsdelivr.net/gh/snk2k26/kanitsal-office-3d@main/studio_plan.json';
const EMP_BASE = 'https://cdn.jsdelivr.net/gh/trebeljahr/quaternius-showcase@main/public/glb/';
const ANIMS_URL = 'https://cdn.jsdelivr.net/gh/snk2k26/kanitsal-office-3d@main/office_anims.glb';
const MIXAMO_BASE = 'https://cdn.jsdelivr.net/gh/snk2k26/kanitsal-office-3d@main/';
const MIXAMO_URLS = {
  Typing:      MIXAMO_BASE + 'typing.fbx',
  Walk:        MIXAMO_BASE + 'walk.fbx',
  SittingIdle: MIXAMO_BASE + 'sitting_idle.fbx'
};
const fbxLoader = new FBXLoader();

// Floor plan world meters (derived verbatim from 35x27_home_office__studio_3d_floor_plan.glb):
// Outer: X [0.00..10.67], Y [0.00..2.74], Z [0.00..8.23]
// Main Studio (Vinyl wood): X [0.17..6.65], Z [4.02..8.06]
// Top-Left Control Room (Carpet): X [0.17..5.12], Z [0.17..3.91] (door Z=3.95, X=2.0..3.2)
// Hallway (Vinyl wood): X [5.24..6.65], Z [0.17..8.06]
// Top-Right Archive Room (Carpet): X [6.76..10.50], Z [0.17..2.69] (door X=6.7, Z=1.0..1.7)
// Mid-Right Bath (Tile): X [6.76..10.50], Z [2.80..5.28] (door X=6.7, Z=3.6..4.3)
// Bottom-Right Edit/Script Room (Carpet): X [6.76..10.50], Z [5.39..8.06] (door X=6.7, Z=6.4..7.1)

const OVERVIEW_CAM = { pos: [-4.6, 8.9, 14.5], target: [5.15, 0.72, 4.15] };

const ZONES = [
  { id: 'analyst',  label: 'YT Analizci',   pos: [2.60, 1.62, 0.90], cam: [2.60, 2.25, 3.25], target: [2.60, 0.92, 0.72], kind: 'agent' },
  { id: 'hunter',   label: 'Konu Avcısı',   pos: [4.28, 1.62, 1.95], cam: [2.35, 2.25, 3.05], target: [4.40, 0.92, 1.92], kind: 'agent' },
  { id: 'verifier', label: 'Doğrulayıcı',   pos: [8.85, 1.62, 1.45], cam: [7.15, 2.25, 2.40], target: [9.05, 0.95, 1.25], kind: 'agent' },
  { id: 'writer',   label: 'Senarist',      pos: [9.05, 1.62, 6.02], cam: [7.25, 2.30, 7.65], target: [9.15, 0.92, 6.45], kind: 'agent' },
  { id: 'packager', label: 'Paketleme',     pos: [9.05, 1.62, 7.42], cam: [7.25, 2.30, 5.75], target: [9.15, 0.92, 7.15], kind: 'agent' },
  { id: 'inbox',    label: 'Onay Kutusu',   pos: [3.68, 1.18, 7.68], cam: [2.15, 2.05, 9.75], target: [3.65, 0.74, 7.62], kind: 'prop', icon: '📬' },
  { id: 'printer',  label: 'Arşiv Atölye',  pos: [2.68, 1.48, 6.95], cam: [1.48, 1.48, 8.28], target: [2.78, 0.92, 6.88], kind: 'prop', icon: '🖨️' },
  { id: 'kitchen',  label: 'Mutfak',        pos: [1.18, 1.92, 4.35], cam: [1.45, 2.48, 6.72], target: [1.05, 0.86, 4.35], kind: 'prop', icon: '☕' },
  { id: 'activity', label: 'Aktivite',      pos: [1.15, 1.32, 7.15], cam: [-0.25, 2.45, 9.25], target: [1.35, 0.65, 7.05], kind: 'prop', icon: '🎱' },
  { id: 'aquarium', label: 'Akvaryum',      pos: [0.68, 1.60, 2.12], cam: [3.05, 1.75, 2.75], target: [0.58, 1.16, 2.12], kind: 'prop', icon: '🐠' },
  { id: 'tv',       label: 'Stüdyo TV',     pos: [6.42, 2.05, 5.26], cam: [1.55, 2.48, 7.55], target: [5.60, 0.98, 5.35], kind: 'prop', icon: '📺' }
];

// ================= THREE.JS RENDERER & ATMOSPHERE =================
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.16;
renderer.setClearColor('#110c1e', 1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#120d21');
scene.fog = new THREE.Fog('#120d21', 26, 48);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(...OVERVIEW_CAM.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(...OVERVIEW_CAM.target);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 1.15;
controls.maxDistance = 26;
controls.maxPolarAngle = Math.PI / 2.06;
controls.update();

// Lighting — Cozy Purple Twilight + Warm Honey Studio Glow (Mendebur Lemur Signature!)
const hemiLight = new THREE.HemisphereLight('#c4a9ff', '#2b1824', 0.68);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight('#ffd7a6', 0.96);
keyLight.position.set(-4, 15, 13);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -10; keyLight.shadow.camera.right = 14;
keyLight.shadow.camera.top = 12; keyLight.shadow.camera.bottom = -10;
keyLight.shadow.bias = -0.0004;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#9f7aff', 0.62);
rimLight.position.set(14, 9, -6);
scene.add(rimLight);

// Rich ambient room pools
const rgbLights = [];
function addMoodPoint(x, y, z, color, intensity = 3.2, dist = 6.2, registerRgb = false) {
  const pl = new THREE.PointLight(color, intensity, dist, 1.5);
  pl.position.set(x, y, z);
  scene.add(pl);
  if (registerRgb) rgbLights.push(pl);
  return pl;
}
addMoodPoint(3.4, 2.1, 5.6, '#ffb469', 3.9, 8.5);         // Warm center studio lounge
addMoodPoint(6.0, 1.9, 5.26, '#b86bff', 3.1, 5.8, true);  // TV wall purple halo
addMoodPoint(2.5, 1.9, 0.85, '#b366ff', 3.6, 6.0, true);  // Triple monitor battlestation glow
addMoodPoint(1.5, 2.0, 5.3, '#ffbe82', 2.8, 5.5);         // Production/coffee corner warm glow
addMoodPoint(8.8, 2.1, 1.35, '#ffbe70', 4.9, 6.8);        // Archive room bright warm glow
addMoodPoint(8.9, 2.1, 6.70, '#c86cff', 3.6, 6.2, true);  // Edit/Script room RGB glow
addMoodPoint(8.6, 2.1, 4.0, '#cfe8ff', 2.8, 5.0);         // Modern crisp bathroom light
addMoodPoint(5.95, 2.1, 3.3, '#ffae66', 3.2, 6.0);        // Hallway warm glow

// Deep floating architectural plinth under the studio
const plinth = new THREE.Mesh(
  new THREE.BoxGeometry(11.35, 0.42, 8.95),
  new THREE.MeshStandardMaterial({ color: '#161124', roughness: 0.78, metalness: 0.16 })
);
plinth.position.set(5.335, -0.31, 4.115);
plinth.receiveShadow = true;
scene.add(plinth);
// Subtle RGB rim strip beneath the floating studio slab
const plinthRim = new THREE.Mesh(
  new THREE.BoxGeometry(11.42, 0.04, 9.02),
  new THREE.MeshBasicMaterial({ color: '#8f52ff', transparent: true, opacity: 0.48 })
);
plinthRim.position.set(5.335, -0.105, 4.115);
scene.add(plinthRim);

// ================= PROCEDURAL PBR CANVAS TEXTURES =================
function makeWoodFloorTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
  const ctx = c.getContext('2d');
  const bc = document.createElement('canvas'); bc.width = 512; bc.height = 512;
  const bctx = bc.getContext('2d');
  // Base warm honey-walnut (Lemur studio floor!)
  ctx.fillStyle = '#7e3f23'; ctx.fillRect(0, 0, 1024, 1024);
  bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, 512, 512);
  const rows = 12, rh = 1024 / rows;
  const hues = ['#9a4f2c', '#8b4425', '#a95c34', '#7b3b20', '#964b29', '#a25530'];
  for (let r = 0; r < rows; r++) {
    let x = (r % 3) * -170;
    while (x < 1024) {
      const pw = 240 + ((r * 73 + Math.abs(x) * 19) % 160);
      ctx.fillStyle = hues[(r * 5 + Math.floor((x + 400) / 140)) % hues.length];
      ctx.fillRect(x, r * rh, pw - 2, rh - 2);
      // Wood grain streaks
      ctx.strokeStyle = 'rgba(42,16,6,0.16)'; ctx.lineWidth = 1.6;
      for (let g = 0; g < 12; g++) {
        const gy = r * rh + 4 + (g / 12) * (rh - 8);
        ctx.beginPath(); ctx.moveTo(x, gy);
        ctx.bezierCurveTo(x + pw * 0.35, gy + ((g % 2) ? 3 : -3), x + pw * 0.7, gy - 2, x + pw - 2, gy + 1);
        ctx.stroke();
      }
      // Slight glossy plank sheen variation
      ctx.fillStyle = 'rgba(255,210,165,0.045)';
      ctx.fillRect(x + 2, r * rh + 2, pw - 6, rh * 0.35);
      // Plank seam dark
      ctx.strokeStyle = '#3c1b0c'; ctx.lineWidth = 2.4;
      ctx.strokeRect(x, r * rh, pw, rh);
      // Bump seam
      bctx.strokeStyle = '#202020'; bctx.lineWidth = 2;
      bctx.strokeRect(x * 0.5, r * rh * 0.5, pw * 0.5, rh * 0.5);
      x += pw;
    }
  }
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(0.32, 0.32); map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(bc); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(0.32, 0.32);
  return { map, bump };
}

function makePlasterTex(baseHex = '#3b3056', grainAlpha = 0.06) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d'); ctx.fillStyle = baseHex; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * grainAlpha;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,245,255,${a})` : `rgba(8,5,16,${a * 1.4})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Subtle vertical gradient warmer near floor
  const gr = ctx.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, 'rgba(130,90,255,0.08)'); gr.addColorStop(1, 'rgba(18,12,28,0.22)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.28, 0.35); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeCarpetTex(baseHex = '#2a243b') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d'); ctx.fillStyle = baseHex; ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      const v = Math.random();
      ctx.fillStyle = v > 0.5 ? 'rgba(255,248,255,0.045)' : 'rgba(5,3,10,0.09)';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.9, 0.9); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeTileTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#383d4c'; ctx.fillRect(0, 0, 512, 512);
  const s = 128;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    ctx.fillStyle = (x + y) % 2 === 0 ? '#42495b' : '#3a4052';
    ctx.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(x * s + 6, y * s + 6, s - 12, s * 0.4);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.55, 0.55); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeRugTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#dbd5ca'; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 18000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,252,245,0.22)' : 'rgba(130,120,105,0.16)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 2);
  }
  ctx.strokeStyle = 'rgba(180,168,150,0.35)'; ctx.lineWidth = 10; ctx.strokeRect(20, 20, 472, 472);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Auto box-mapped UVs for the GLB floor plan triangles so textures NEVER stretch
function buildGeometryWithBoxUV(tris) {
  const pos = new Float32Array(tris.length * 9);
  const uv = new Float32Array(tris.length * 6);
  for (let i = 0; i < tris.length; i++) {
    const t = tris[i];
    const ax = t[3] - t[0], ay = t[4] - t[1], az = t[5] - t[2];
    const bx = t[6] - t[0], by = t[7] - t[1], bz = t[8] - t[2];
    const nx = Math.abs(ay * bz - az * by);
    const ny = Math.abs(az * bx - ax * bz);
    const nz = Math.abs(ax * by - ay * bx);
    for (let v = 0; v < 3; v++) {
      const x = t[v * 3], y = t[v * 3 + 1], z = t[v * 3 + 2];
      pos[i * 9 + v * 3] = x; pos[i * 9 + v * 3 + 1] = y; pos[i * 9 + v * 3 + 2] = z;
      if (ny >= nx && ny >= nz) { uv[i * 6 + v * 2] = x; uv[i * 6 + v * 2 + 1] = z; }
      else if (nx >= nz) { uv[i * 6 + v * 2] = z; uv[i * 6 + v * 2 + 1] = y; }
      else { uv[i * 6 + v * 2] = x; uv[i * 6 + v * 2 + 1] = y; }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// ================= AUTO-GROUNDING GLB FURNITURE HELPER =================
const loader = new GLTFLoader();
function placeGLB(relPath, { x, z, y = 0, rotY = 0, targetH = null, targetW = null, tint = null, rough = null, metal = null } = {}) {
  return new Promise((resolve) => {
    loader.load(EMP_BASE + relPath, (gltf) => {
      const m = gltf.scene;
      m.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true;
          if (o.material && (tint || rough !== null || metal !== null)) {
            o.material = o.material.clone();
            if (tint) o.material.color.multiply(new THREE.Color(tint));
            if (rough !== null) o.material.roughness = rough;
            if (metal !== null) o.material.metalness = metal;
          }
        }
      });
      m.rotation.set(0, rotY, 0);
      m.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(m);
      const sz = new THREE.Vector3(); box.getSize(sz);
      let s = 1;
      if (targetH && sz.y > 0.001) s = targetH / sz.y;
      else if (targetW && Math.max(sz.x, sz.z) > 0.001) s = targetW / Math.max(sz.x, sz.z);
      m.scale.multiplyScalar(s);
      m.updateMatrixWorld(true);
      const box2 = new THREE.Box3().setFromObject(m);
      const center = new THREE.Vector3(); box2.getCenter(center);
      m.position.set(x - center.x, y - box2.min.y, z - center.z);
      scene.add(m);
      resolve(m);
    }, undefined, () => resolve(null));
  });
}

// ================= LIVE CANVASTEXTURE SCREENS =================
// 1) Giant Studio TV — Live @kanitsalarsiv
const tvCanvas = document.createElement('canvas'); tvCanvas.width = 1024; tvCanvas.height = 576;
const tvTex = new THREE.CanvasTexture(tvCanvas); tvTex.colorSpace = THREE.SRGBColorSpace;
function paintTV(live) {
  const ctx = tvCanvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 1024, 576);
  g.addColorStop(0, '#140f26'); g.addColorStop(1, '#26133a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 576);
  // Top accent bar
  ctx.fillStyle = '#e26038'; ctx.fillRect(36, 32, 952, 6);
  // Channel badge
  ctx.fillStyle = '#f0a84c'; ctx.font = 'bold 42px Georgia, serif'; ctx.fillText('KANITSAL ARŞİV', 44, 92);
  ctx.fillStyle = '#7fe8e4'; ctx.font = 'bold 21px system-ui, sans-serif'; ctx.fillText('@kanitsalarsiv  ·  CANLI STÜDYO MONİTÖRÜ', 44, 126);
  // YT live pills
  const ch = live?.channel;
  const stats = [
    ['ABONE', ch ? String(ch.subscribers) : '13', '#57d694'],
    ['TOPLAM İZLENME', ch ? ch.totalViews.toLocaleString('tr-TR') : '4.576', '#f0a84c'],
    ['VİDEO SAYISI', ch ? String(ch.videoCount) : '6', '#4ed6d2']
  ];
  stats.forEach(([lbl, val, col], i) => {
    const x = 44 + i * 318;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath(); ctx.roundRect(x, 154, 298, 126, 16); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#b9acc9'; ctx.font = 'bold 18px system-ui, sans-serif'; ctx.fillText(lbl, x + 22, 194);
    ctx.fillStyle = col; ctx.font = 'bold 54px system-ui, sans-serif'; ctx.fillText(val, x + 22, 254);
  });
  // Video cards / bar chart
  const vids = (live?.videos || [
    { title: 'Devrim (1961)', views: 1439 },
    { title: 'Vecihi Hürkuş', views: 1256 },
    { title: 'Çiçero (1943)', views: 1207 },
    { title: 'Mincemeat', views: 717 },
    { title: 'Abdülhamid v2', views: 605 }
  ]).slice(0, 5);
  const maxV = Math.max(100, ...vids.map(v => v.views || 0));
  ctx.fillStyle = 'rgba(10,7,18,0.62)';
  ctx.beginPath(); ctx.roundRect(44, 304, 936, 206, 16); ctx.fill();
  ctx.fillStyle = '#d3c8e2'; ctx.font = 'bold 18px system-ui, sans-serif'; ctx.fillText('SON YAYINLAR — İZLENME PERFORMANSI', 68, 338);
  vids.forEach((v, i) => {
    const bx = 76 + i * 180;
    const bh = Math.max(16, Math.round((v.views / maxV) * 102));
    const bg = ctx.createLinearGradient(0, 474 - bh, 0, 474);
    bg.addColorStop(0, i === vids.length - 1 ? '#ff9f43' : '#a96eff');
    bg.addColorStop(1, i === vids.length - 1 ? '#e25c35' : '#4ed6d2');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(bx, 474 - bh, 128, bh, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 21px system-ui, sans-serif'; ctx.fillText((v.views || 0).toLocaleString('tr-TR'), bx + 8, 464 - bh);
    ctx.fillStyle = '#c5bad4'; ctx.font = '15px system-ui, sans-serif'; ctx.fillText((v.title || '').slice(0, 14), bx + 2, 496);
  });
  // Bottom app chips (Lemur TV vibe!)
  const chips = [['YouTube', '#d9483b'], ['Analitik', '#e28832'], ['Radar', '#8f52ff'], ['3D Yazıcı', '#32a8d9'], ['Onaylar', '#3bb878']];
  chips.forEach(([t, c], i) => {
    const x = 44 + i * 190;
    ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x, 522, 174, 34, 10); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillText(t, x + 52, 545);
  });
  tvTex.needsUpdate = true;
}
paintTV(null);

function makeMonitorTex(title, color, lines) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 300;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f0c1d'; ctx.fillRect(0, 0, 512, 300);
  ctx.fillStyle = color; ctx.fillRect(0, 0, 512, 34);
  ctx.fillStyle = '#0f0c1d'; ctx.font = 'bold 17px system-ui, sans-serif'; ctx.fillText(title, 16, 23);
  lines.forEach((ln, i) => {
    ctx.fillStyle = i % 2 === 0 ? '#dfd6ec' : '#7ee6de';
    ctx.font = '15px monospace'; ctx.fillText(ln, 18, 68 + i * 30);
  });
  // Mini graph bar
  for (let i = 0; i < 8; i++) {
    const h = 24 + ((i * 37) % 68);
    ctx.fillStyle = color; ctx.globalAlpha = 0.72;
    ctx.fillRect(28 + i * 58, 282 - h, 38, h);
  }
  ctx.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makePlaqueTex(tier) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 320;
  const ctx = c.getContext('2d');
  const col = tier === 'gold' ? '#e5b84b' : tier === 'silver' ? '#cfd6de' : '#c9854c';
  ctx.fillStyle = '#1b1428'; ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = col; ctx.lineWidth = 10; ctx.strokeRect(10, 10, 236, 300);
  ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(48, 70, 160, 112, 22); ctx.fill();
  ctx.fillStyle = '#1b1428'; ctx.beginPath(); ctx.moveTo(114, 102); ctx.lineTo(156, 126); ctx.lineTo(114, 150); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2e8da'; ctx.font = 'bold 20px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('KANITSAL ARŞİV', 128, 232);
  ctx.fillStyle = col; ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(tier === 'gold' ? '1.000.000' : tier === 'silver' ? '100.000' : 'İLK HEDEF', 128, 260);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ================= BUILD LEMUR-STYLE DECORATIVE SHELL & HERO PROPS =================
function addFairyLights(points, bulbColors = ['#ffd97d', '#ff7fb0', '#70e0ff', '#c99eff']) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const wireGeo = new THREE.TubeGeometry(curve, 48, 0.009, 6, false);
  scene.add(new THREE.Mesh(wireGeo, new THREE.MeshBasicMaterial({ color: '#2b203a' })));
  const count = 24;
  for (let i = 0; i <= count; i++) {
    const pt = curve.getPoint(i / count);
    const col = bulbColors[i % bulbColors.length];
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 10, 10),
      new THREE.MeshBasicMaterial({ color: col })
    );
    bulb.position.set(pt.x, pt.y - 0.032, pt.z);
    scene.add(bulb);
  }
}

function addHexWallPanels(originX, originY, originZ, rotY, colors) {
  const g = new THREE.Group();
  g.position.set(originX, originY, originZ);
  g.rotation.y = rotY;
  const r = 0.145;
  const offsets = [
    [0, 0], [0.27, 0.16], [0.27, -0.16], [0.54, 0], [0.81, 0.16], [0.81, -0.16], [-0.27, 0.16]
  ];
  offsets.forEach(([ox, oy], i) => {
    const col = colors[i % colors.length];
    const hex = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, 0.028, 6),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.45, roughness: 0.25 })
    );
    hex.rotation.x = Math.PI / 2;
    hex.rotation.z = Math.PI / 6;
    hex.position.set(ox, oy, 0);
    g.add(hex);
  });
  scene.add(g);
  return g;
}

// ---------- HERO 1: GIANT STUDIO TV WALL (on solid X=6.65 wall BEFORE Z=6.4 doorway!) ----------
function buildTVWall() {
  const g = new THREE.Group();
  // Centered at Z=5.26 on solid acoustic walnut slat panel (covers Z: 4.18..6.34 — zero doorway bleed!)
  g.position.set(6.58, 0, 5.26);
  g.rotation.y = -Math.PI / 2;

  // Walnut Acoustic Slat Feature Wall backing (Lemur/YouTuber signature!)
  const slatBack = new THREE.Mesh(
    new THREE.BoxGeometry(2.14, 2.18, 0.045),
    new THREE.MeshStandardMaterial({ color: '#1a1222', roughness: 0.78 })
  );
  slatBack.position.set(0, 1.09, -0.01); g.add(slatBack);
  const slatMat = new THREE.MeshStandardMaterial({ color: '#4d2c1e', roughness: 0.56 });
  for (let i = -15; i <= 15; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.036, 2.16, 0.025), slatMat);
    slat.position.set(i * 0.068, 1.09, 0.02); g.add(slat);
  }

  // TV Bezel + glowing live screen (1.92 x 1.08m — fits cleanly inside solid wall!)
  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(1.98, 1.15, 0.06),
    new THREE.MeshStandardMaterial({ color: '#14111a', roughness: 0.35, metalness: 0.45 })
  );
  bezel.position.set(0, 1.32, 0.055); bezel.castShadow = true; g.add(bezel);
  const scr = new THREE.Mesh(
    new THREE.PlaneGeometry(1.88, 1.06),
    new THREE.MeshBasicMaterial({ map: tvTex })
  );
  scr.position.set(0, 1.32, 0.088); g.add(scr);
  // Purple/magenta TV ambient backlight halo
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(2.10, 1.24),
    new THREE.MeshBasicMaterial({ color: '#b45aff', transparent: true, opacity: 0.28 })
  );
  halo.position.set(0, 1.32, 0.028); g.add(halo);

  // Dark walnut media console underneath
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(1.86, 0.38, 0.44),
    new THREE.MeshStandardMaterial({ color: '#3b241d', roughness: 0.52, metalness: 0.08 })
  );
  cab.position.set(0, 0.24, 0.24); cab.castShadow = true; cab.receiveShadow = true; g.add(cab);
  [-0.82, 0.82].forEach(lx => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.34), new THREE.MeshStandardMaterial({ color: '#1a1520' }));
    leg.position.set(lx, 0.03, 0.24); g.add(leg);
  });
  const underLed = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 0.024, 0.04),
    new THREE.MeshBasicMaterial({ color: '#d058ff' })
  );
  underLed.position.set(0, 0.04, 0.44); g.add(underLed);
  const sb = new THREE.Mesh(
    new THREE.BoxGeometry(1.02, 0.065, 0.09),
    new THREE.MeshStandardMaterial({ color: '#19161f', roughness: 0.4, metalness: 0.5 })
  );
  sb.position.set(0, 0.465, 0.32); g.add(sb);
  const ps5 = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.32, 0.22),
    new THREE.MeshStandardMaterial({ color: '#f2f0f5', roughness: 0.28 })
  );
  ps5.position.set(0.68, 0.59, 0.24); ps5.castShadow = true; g.add(ps5);
  const psCore = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.30, 0.23), new THREE.MeshStandardMaterial({ color: '#12101a' }));
  psCore.position.set(0.68, 0.59, 0.24); g.add(psCore);

  // Two sleek tall floorstanding speakers flanking TV
  [-1.08, 1.08].forEach(sx => {
    const spk = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 1.02, 0.26),
      new THREE.MeshStandardMaterial({ color: '#1a151e', roughness: 0.45, metalness: 0.2 })
    );
    spk.position.set(sx, 0.51, 0.22); spk.castShadow = true; g.add(spk);
    [0.34, 0.60, 0.84].forEach((wy, wi) => {
      const woofer = new THREE.Mesh(
        new THREE.CylinderGeometry(wi === 2 ? 0.042 : 0.070, wi === 2 ? 0.042 : 0.070, 0.02, 20),
        new THREE.MeshStandardMaterial({ color: '#2b2432', roughness: 0.35, metalness: 0.4 })
      );
      woofer.rotation.x = Math.PI / 2; woofer.position.set(sx, wy, 0.355); g.add(woofer);
    });
  });

  scene.add(g);

  // Framed YouTube Play Button plaques on the solid side wall beside the TV (X=6.58)
  [['bronze', 4.30], ['gold', 4.65], ['silver', 5.00]].forEach(([tier, pz]) => {
    // Place on North divider wall Z=4.05 (between X=3.4..4.6, facing +Z!)
  });
  const plaques = new THREE.Group();
  plaques.position.set(4.15, 1.56, 4.05);
  [['silver', -0.44], ['gold', 0], ['bronze', 0.44]].forEach(([tier, ox]) => {
    const pm = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.40, 0.03),
      new THREE.MeshStandardMaterial({ map: makePlaqueTex(tier), roughness: 0.3, metalness: 0.4 })
    );
    pm.position.set(ox, 0, 0); pm.castShadow = true; plaques.add(pm);
  });
  scene.add(plaques);
}

// ---------- HERO 2: COZY LOUNGE SOFA + CREAM RUG + COFFEE TABLE ----------
function buildLounge() {
  // Plush cream woven rug centered between sofa & TV
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(2.55, 0.024, 3.05),
    new THREE.MeshStandardMaterial({ map: makeRugTex(), roughness: 0.96, metalness: 0.0 })
  );
  rug.position.set(4.90, 0.012, 5.90); rug.receiveShadow = true; scene.add(rug);

  // Custom plush dark-charcoal creator sofa (facing TV +X, right side of lounge!)
  const sofa = new THREE.Group();
  sofa.position.set(3.52, 0, 5.90);
  const fab = new THREE.MeshStandardMaterial({ color: '#272330', roughness: 0.88, metalness: 0.02 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.24, 2.38), fab);
  base.position.set(0, 0.19, 0); base.castShadow = true; base.receiveShadow = true; sofa.add(base);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, 2.38), fab);
  back.position.set(-0.34, 0.46, 0); back.castShadow = true; sofa.add(back);
  [-1.12, 1.12].forEach(az => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.50, 0.18), fab);
    arm.position.set(0, 0.32, az); arm.castShadow = true; sofa.add(arm);
  });
  // Plush cushions + accent pillows
  [-0.72, 0, 0.72].forEach(cz => {
    const seatC = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.15, 0.68), new THREE.MeshStandardMaterial({ color: '#312c3c', roughness: 0.9 }));
    seatC.position.set(0.08, 0.37, cz); seatC.castShadow = true; sofa.add(seatC);
    const backC = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.66), new THREE.MeshStandardMaterial({ color: '#342e40', roughness: 0.9 }));
    backC.position.set(-0.19, 0.60, cz); backC.rotation.z = 0.14; sofa.add(backC);
  });
  const pilCols = ['#d96236', '#8f52ff', '#4ed6d2'];
  [-0.86, 0.86, 0.30].forEach((pz, pi) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.28), new THREE.MeshStandardMaterial({ color: pilCols[pi], roughness: 0.85 }));
    p.position.set(-0.08, 0.56, pz); p.rotation.set(0.1, 0.35 * (pi - 1), 0.25); sofa.add(p);
  });
  // Purple RGB LED strip under sofa (just like Mendebur Lemur!)
  const sofaLed = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 2.25), new THREE.MeshBasicMaterial({ color: '#b85eff' }));
  sofaLed.position.set(0.42, 0.04, 0); sofa.add(sofaLed);
  scene.add(sofa);

  // Walnut Coffee Table with Ottoman history book, coffee mug & glowing tablet
  const tbl = new THREE.Group();
  tbl.position.set(4.86, 0, 5.90);
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.055, 1.32),
    new THREE.MeshStandardMaterial({ color: '#5c3827', roughness: 0.46 })
  );
  top.position.y = 0.38; top.castShadow = true; top.receiveShadow = true; tbl.add(top);
  [[-0.31, -0.56], [0.31, -0.56], [-0.31, 0.56], [0.31, 0.56]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.05), new THREE.MeshStandardMaterial({ color: '#1b1622' }));
    leg.position.set(lx, 0.18, lz); leg.castShadow = true; tbl.add(leg);
  });
  // Dossier book
  const bk = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.036, 0.32), new THREE.MeshStandardMaterial({ color: '#8f3924', roughness: 0.72 }));
  bk.position.set(-0.06, 0.425, -0.26); bk.rotation.y = 0.22; tbl.add(bk);
  // Ceramic coffee mug
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.09, 16), new THREE.MeshStandardMaterial({ color: '#f2e8da', roughness: 0.3 }));
  mug.position.set(0.14, 0.45, 0.28); tbl.add(mug);
  // Glowing red/amber coaster bowl
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.07, 0.055, 18), new THREE.MeshStandardMaterial({ color: '#e26245', roughness: 0.4 }));
  bowl.position.set(0.02, 0.435, 0.05); tbl.add(bowl);
  scene.add(tbl);

  // Behind-sofa low storage console (with colorful bins + props, Lemur style!)
  const cred = new THREE.Group();
  cred.position.set(2.82, 0, 5.45);
  const cTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 1.56), new THREE.MeshStandardMaterial({ color: '#5c3827', roughness: 0.5 }));
  cTop.position.y = 0.74; cTop.castShadow = true; cred.add(cTop);
  const cFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.70, 1.50), new THREE.MeshStandardMaterial({ color: '#1b1624', roughness: 0.6 }));
  cFrame.position.y = 0.35; cFrame.castShadow = true; cred.add(cFrame);
  // Colorful storage cubes (matching Lemur's colorful bins!)
  const cubeCols = ['#a94eff', '#ff8c38', '#3bc96c', '#38a8ff'];
  cubeCols.forEach((cc, i) => {
    const bin = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.30), new THREE.MeshStandardMaterial({ color: cc, roughness: 0.62 }));
    bin.position.set(-0.04, 0.20, -0.52 + i * 0.35); cred.add(bin);
  });
  scene.add(cred);
}

// ---------- HERO 3: ORIGINAL @KANITSALARSIV ARCHIVE MINIATURE 3D PRINTER ----------
const printer = {
  state: 'printing',   // 'printing' | 'paused' | 'idle'
  item: 'devrim',      // 'devrim' | 'vecihi' | 'sub' | 'dome'
  progress: 0.42,
  doorOpen: false,
  lightOn: true,
  doorPivot: null,
  headGroup: null,
  models: {},
  spools: [],
  innerLight: null,
  oledCtx: null,
  oledTex: null
};
const PRINTER_NAMES = {
  devrim: 'Devrim (1961)',
  vecihi: 'Vecihi K-VI',
  sub:    'Tahtelbahir',
  dome:   'Ayasofya Kubbe'
};

function paintPrinterOLED() {
  if (!printer.oledCtx) return;
  const ctx = printer.oledCtx;
  ctx.fillStyle = '#0e101c'; ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#d96236'; ctx.fillRect(0, 0, 256, 18);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('KANITSAL ATOLYE · MAKET', 10, 13);
  const pct = Math.round(printer.progress * 100);
  ctx.fillStyle = '#f0c278'; ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.fillText(pct + '%', 12, 58);
  ctx.fillStyle = '#d9e0f2'; ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(PRINTER_NAMES[printer.item] || printer.item, 12, 82);
  ctx.fillStyle = printer.state === 'printing' ? '#57d694' : printer.state === 'paused' ? '#58c8ff' : '#aaa';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(printer.state === 'printing' ? 'Baski aktif · 215°C' : printer.state === 'paused' ? 'Duraklatildi' : 'Hazir', 12, 100);
  ctx.fillStyle = '#25283d'; ctx.fillRect(12, 108, 232, 11);
  ctx.fillStyle = '#4ed6d2'; ctx.fillRect(12, 108, Math.round(232 * printer.progress), 11);
  printer.oledTex.needsUpdate = true;
}

function buildArchiveMiniatures(py) {
  const mk = (col, em = '#201008') => new THREE.MeshStandardMaterial({ color: col, roughness: 0.36, metalness: 0.35, emissive: em, emissiveIntensity: 0.22 });

  // 1) Devrim (1961) sedan miniature
  const devrim = new THREE.Group(); devrim.position.set(0, py + 0.11, 0);
  const dMat = mk('#d94c38', '#42100a');
  const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.042, 0.20), dMat); dBody.position.y = 0.028; devrim.add(dBody);
  const dCab = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.036, 0.105), dMat); dCab.position.set(0, 0.064, -0.008); devrim.add(dCab);
  [[-0.052,0.06],[0.052,0.06],[-0.052,-0.06],[0.052,-0.06]].forEach(([wx,wz]) => {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.015, 14), new THREE.MeshStandardMaterial({ color: '#1b1b22' }));
    wh.rotation.z = Math.PI/2; wh.position.set(wx, 0.02, wz); devrim.add(wh);
  });

  // 2) Vecihi K-VI (1925) biplane miniature
  const vecihi = new THREE.Group(); vecihi.position.set(0, py + 0.11, 0);
  const vMat = mk('#e5b84b', '#3a2b06');
  const fuse = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.18), vMat); fuse.position.y = 0.042; vecihi.add(fuse);
  const wLow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.008, 0.042), vMat); wLow.position.set(0, 0.032, 0.02); vecihi.add(wLow);
  const wTop = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.008, 0.042), vMat); wTop.position.set(0, 0.072, 0.02); vecihi.add(wTop);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.008, 0.03), vMat); tail.position.set(0, 0.05, -0.075); vecihi.add(tail);

  // 3) Tahtelbahir (1886) Ottoman submarine miniature
  const sub = new THREE.Group(); sub.position.set(0, py + 0.11, 0);
  const sMat = mk('#3bc2bf', '#083a38');
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.14, 6, 14), sMat); hull.rotation.x = Math.PI/2; hull.position.y = 0.044; sub.add(hull);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.042, 12), sMat); tower.position.set(0, 0.082, 0.01); sub.add(tower);
  const baseP = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.16), new THREE.MeshStandardMaterial({ color: '#3b241d' })); baseP.position.y = 0.006; sub.add(baseP);

  // 4) Hagia Sophia Dome miniature
  const dome = new THREE.Group(); dome.position.set(0, py + 0.11, 0);
  const hMat = mk('#e0a64c', '#3d2808');
  const plinthH = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.16), hMat); plinthH.position.y = 0.025; dome.add(plinthH);
  const cup = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 12, 0, Math.PI*2, 0, Math.PI/2), hMat); cup.position.y = 0.05; dome.add(cup);
  [[-0.08,-0.08],[0.08,-0.08],[-0.08,0.08],[0.08,0.08]].forEach(([mx,mz]) => {
    const min = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.125, 10), hMat); min.position.set(mx, 0.062, mz); dome.add(min);
  });
  return { devrim, vecihi, sub, dome };
}

function build3DPrinter() {
  const g = new THREE.Group();
  g.position.set(2.68, 0, 6.95);
  g.rotation.y = -Math.PI * 0.28;

  // Original walnut + matte-bronze archive pedestal cabinet
  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.56, 0.60),
    new THREE.MeshStandardMaterial({ color: '#2b1d17', roughness: 0.55 })
  );
  stand.position.y = 0.28; stand.castShadow = true; stand.receiveShadow = true; g.add(stand);
  // Brass accent trim strip
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.69, 0.025, 0.61), new THREE.MeshStandardMaterial({ color: '#c8923e', metalness: 0.65, roughness: 0.35 }));
  trim.position.y = 0.54; g.add(trim);

  // Brass & teal enclosure frame (Kanıtsal Atölye signature!)
  const py = 0.56;
  const frameMat = new THREE.MeshStandardMaterial({ color: '#1b262a', roughness: 0.40, metalness: 0.55 });
  const backW = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.04), frameMat);
  backW.position.set(0, py + 0.26, -0.21); backW.castShadow = true; g.add(backW);
  const botW = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.46), frameMat);
  botW.position.set(0, py + 0.035, 0); botW.castShadow = true; g.add(botW);
  const topW = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.46), frameMat);
  topW.position.set(0, py + 0.49, 0); topW.castShadow = true; g.add(topW);
  [-0.215, 0.215].forEach(px => {
    const postF = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.48, 0.035), new THREE.MeshStandardMaterial({ color: '#a87835', metalness: 0.7, roughness: 0.3 }));
    postF.position.set(px, py + 0.26, 0.21); g.add(postF);
    const sideGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.015, 0.40, 0.39),
      new THREE.MeshStandardMaterial({ color: '#88f0ea', transparent: true, opacity: 0.18, roughness: 0.1, depthWrite: false })
    );
    sideGlass.position.set(px, py + 0.26, 0); g.add(sideGlass);
  });

  // Hinged front glass door
  const doorPivot = new THREE.Group();
  doorPivot.position.set(0.215, py + 0.26, 0.22);
  const doorGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.40, 0.40, 0.016),
    new THREE.MeshStandardMaterial({ color: '#a8f2ee', transparent: true, opacity: 0.22, roughness: 0.08, depthWrite: false })
  );
  doorGlass.position.set(-0.20, 0, 0); doorPivot.add(doorGlass);
  const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.09, 0.025), new THREE.MeshStandardMaterial({ color: '#d9a44c', metalness: 0.8 }));
  doorHandle.position.set(-0.37, 0, 0.015); doorPivot.add(doorHandle);
  g.add(doorPivot);
  printer.doorPivot = doorPivot;

  // Top Archive Filament Rack (amber, crimson, teal, antique gold!)
  const amsBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.42), frameMat);
  amsBase.position.set(0, py + 0.54, -0.02); g.add(amsBase);
  ['#d94c38', '#e5b84b', '#3bc2bf', '#e2d2b5'].forEach((col, i) => {
    const sp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.052, 18),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
    );
    sp.rotation.z = Math.PI / 2;
    sp.position.set(-0.15 + i * 0.10, py + 0.63, -0.02);
    g.add(sp); printer.spools.push(sp);
  });

  // Brass-edged print bed + 4 original Kanıtsal Arşiv historical miniatures
  const bed = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.32), new THREE.MeshStandardMaterial({ color: '#1f232e', roughness: 0.5, metalness: 0.4 }));
  bed.position.set(0, py + 0.10, 0); g.add(bed);
  printer.models = buildArchiveMiniatures(py);
  Object.values(printer.models).forEach(m => g.add(m));

  // Moving gantry & glowing warm LED toolhead
  const headGroup = new THREE.Group();
  headGroup.position.set(0, py + 0.24, 0);
  headGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.018, 0.025), new THREE.MeshStandardMaterial({ color: '#c89e52', metalness: 0.75 })));
  const toolhead = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: '#2b323b', roughness: 0.35, metalness: 0.5 }));
  toolhead.position.set(0, 0, 0.02); headGroup.add(toolhead);
  const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.02, 0.012), new THREE.MeshBasicMaterial({ color: '#ffe4a8' }));
  ledStrip.position.set(0, -0.006, 0.062); headGroup.add(ledStrip);
  g.add(headGroup); printer.headGroup = headGroup;

  const innerLight = new THREE.PointLight('#ffe8be', 2.8, 1.5);
  innerLight.position.set(0, py + 0.42, 0.08); g.add(innerLight); printer.innerLight = innerLight;

  const oc = document.createElement('canvas'); oc.width = 256; oc.height = 128;
  printer.oledCtx = oc.getContext('2d');
  printer.oledTex = new THREE.CanvasTexture(oc); printer.oledTex.colorSpace = THREE.SRGBColorSpace;
  const oled = new THREE.Mesh(new THREE.PlaneGeometry(0.155, 0.078), new THREE.MeshBasicMaterial({ map: printer.oledTex }));
  oled.position.set(0.155, py + 0.36, 0.232); g.add(oled);
  paintPrinterOLED();

  scene.add(g);
}

window.openPrinterPanel = () => {
  window.flyZone('printer');
  document.getElementById('printer-panel').classList.add('open');
  document.getElementById('toy-menu').style.display = 'none';
};
window.closePrinterPanel = () => {
  document.getElementById('printer-panel').classList.remove('open');
  window.flyZone('overview');
};
window.printerCmd = (cmd) => {
  if (PRINTER_NAMES[cmd]) {
    printer.item = cmd; printer.progress = 0.08; printer.state = 'printing';
    window.__studioToast('🖨️ ' + PRINTER_NAMES[cmd] + ' baskısı başladı!');
  }
  else if (cmd === 'pause') {
    if (printer.state === 'printing') { printer.state = 'paused'; window.__studioToast('⏸ Baskı duraklatıldı'); }
    else if (printer.state === 'paused') { printer.state = 'printing'; window.__studioToast('▶ Baskı devam ediyor'); }
  }
  else if (cmd === 'door') { printer.doorOpen = !printer.doorOpen; window.__studioToast(printer.doorOpen ? '🚪 Cam kapak açıldı' : '🚪 Cam kapak kapatıldı'); }
  else if (cmd === 'light') { printer.lightOn = !printer.lightOn; window.__studioToast(printer.lightOn ? '💡 Atölye ışığı açık' : '💡 Atölye ışığı kapalı'); }
  else if (cmd === 'take') { printer.progress = 0; printer.state = 'idle'; window.__studioToast('✋ Maket sergiye alındı!'); }
  updatePrinterUI();
};
function updatePrinterUI() {
  const pct = Math.round(printer.progress * 100);
  const sTxt = printer.state === 'printing' ? 'Basılıyor' : printer.state === 'paused' ? 'Duraklatıldı' : 'Hazır';
  document.getElementById('pp-pct').textContent = `%${pct} · ${sTxt}`;
  Object.keys(PRINTER_NAMES).forEach(k => {
    const btn = document.getElementById('pp-' + k);
    const bar = document.getElementById('prog-' + k);
    if (btn) btn.classList.toggle('active', printer.item === k && printer.progress > 0);
    if (bar) bar.style.width = (printer.item === k ? pct : 0) + '%';
  });
  document.getElementById('pp-pause-t').textContent = printer.state === 'paused' ? '▶ Devam' : '⏸ Duraklat';
  document.getElementById('pp-door-t').textContent = printer.doorOpen ? '🚪 Kapat' : '🚪 Aç';
  document.getElementById('pp-light').classList.toggle('active', printer.lightOn);
  paintPrinterOLED();
}

// ---------- HERO 4: FULL KITCHENETTE, ACTIVITY ZONE (POOL TABLE + ARCADE), STUDIO & MAILBOX ----------
function buildStudioProps() {
  // ===== 1) COZY STUDIO KITCHENETTE (North-West wall X: 0.25..1.90, Z: 4.08..4.66 — before doorway X=2.0!) =====
  const kt = new THREE.Group();
  kt.position.set(1.26, 0, 4.35);
  // Lower dark walnut cabinets
  const kBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.84, 0.54), new THREE.MeshStandardMaterial({ color: '#3b241d', roughness: 0.56 }));
  kBase.position.y = 0.42; kBase.castShadow = true; kBase.receiveShadow = true; kt.add(kBase);
  // Cabinet door dividers
  [-0.39, 0, 0.39].forEach(dx => {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.72, 0.02), new THREE.MeshStandardMaterial({ color: '#21130e' }));
    line.position.set(dx, 0.42, 0.27); kt.add(line);
  });
  // Light quartz countertop
  const kTop = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.05, 0.58), new THREE.MeshStandardMaterial({ color: '#e8e2d8', roughness: 0.22 }));
  kTop.position.y = 0.86; kTop.receiveShadow = true; kt.add(kTop);
  // Recessed stainless sink + chrome faucet
  const sink = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.02, 0.34), new THREE.MeshStandardMaterial({ color: '#7a828c', metalness: 0.78, roughness: 0.25 }));
  sink.position.set(0.32, 0.89, -0.02); kt.add(sink);
  const fPost = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.22, 10), new THREE.MeshStandardMaterial({ color: '#cfd6de', metalness: 0.9, roughness: 0.15 }));
  fPost.position.set(0.32, 0.99, -0.18); kt.add(fPost);
  const fArm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.14), new THREE.MeshStandardMaterial({ color: '#cfd6de', metalness: 0.9 }));
  fArm.position.set(0.32, 1.09, -0.12); kt.add(fArm);
  // Espresso machine + mugs + microwave
  const esp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), new THREE.MeshStandardMaterial({ color: '#201e28', metalness: 0.72, roughness: 0.25 }));
  esp.position.set(-0.34, 1.02, -0.04); esp.castShadow = true; kt.add(esp);
  const espGlow = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.03, 0.01), new THREE.MeshBasicMaterial({ color: '#ffaa45' }));
  espGlow.position.set(-0.34, 1.09, 0.085); kt.add(espGlow);
  const micro = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.24), new THREE.MeshStandardMaterial({ color: '#262430', metalness: 0.45, roughness: 0.35 }));
  micro.position.set(-0.02, 0.99, -0.06); kt.add(micro);
  const mug1 = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.03, 0.072, 14), new THREE.MeshStandardMaterial({ color: '#f2e8da' }));
  mug1.position.set(-0.20, 0.92, 0.16); kt.add(mug1);
  // Tile backsplash + upper wall cabinets + warm under-cabinet LED glow!
  const splash = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.64, 0.04), new THREE.MeshStandardMaterial({ color: '#4d465c', roughness: 0.42 }));
  splash.position.set(0, 1.20, -0.25); kt.add(splash);
  const uCab = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.46, 0.32), new THREE.MeshStandardMaterial({ color: '#3a251f', roughness: 0.52 }));
  uCab.position.set(0, 1.72, -0.11); uCab.castShadow = true; kt.add(uCab);
  const uLed = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.02, 0.04), new THREE.MeshBasicMaterial({ color: '#ffd58a' }));
  uLed.position.set(0, 1.48, -0.06); kt.add(uLed);
  scene.add(kt);

  // ===== 2) ACTIVITY ZONE — MINI POOL TABLE (South-West!) & RETRO ARCADE CABINET (South-East!) =====
  const pool = new THREE.Group();
  pool.position.set(1.18, 0, 7.15);
  const pWalnut = new THREE.MeshStandardMaterial({ color: '#4d2b1d', roughness: 0.48 });
  // Table body + brass corner pockets
  const pFrame = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.16, 0.76), pWalnut);
  pFrame.position.y = 0.72; pFrame.castShadow = true; pFrame.receiveShadow = true; pool.add(pFrame);
  const pFelt = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.02, 0.60), new THREE.MeshStandardMaterial({ color: '#1b6e4c', roughness: 0.92 }));
  pFelt.position.y = 0.805; pool.add(pFelt);
  [[-0.56,-0.30],[0.56,-0.30],[-0.56,0.30],[0.56,0.30],[0,-0.30],[0,0.30]].forEach(([px,pz]) => {
    const pk = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 14), new THREE.MeshStandardMaterial({ color: '#111118' }));
    pk.position.set(px, 0.81, pz); pool.add(pk);
  });
  [[-0.52,-0.28],[0.52,-0.28],[-0.52,0.28],[0.52,0.28]].forEach(([lx,lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.66, 0.09), pWalnut);
    leg.position.set(lx, 0.33, lz); leg.castShadow = true; pool.add(leg);
  });
  // Colorful billiard balls + cue sticks!
  [['#fff', -0.32, 0], ['#f5c542', 0.16, 0], ['#d94038', 0.21, 0.04], ['#3b78f5', 0.21, -0.04], ['#8f42f5', 0.26, 0.07], ['#ff7b38', 0.26, 0], ['#1b1b24', 0.26, -0.07]].forEach(([bc, bx, bz]) => {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), new THREE.MeshStandardMaterial({ color: bc, roughness: 0.18, metalness: 0.1 }));
    ball.position.set(bx, 0.835, bz); pool.add(ball);
  });
  const cue = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.96, 8), new THREE.MeshStandardMaterial({ color: '#d8b078', roughness: 0.4 }));
  cue.rotation.z = Math.PI / 2; cue.rotation.y = 0.22; cue.position.set(-0.08, 0.825, 0.24); pool.add(cue);
  scene.add(pool);

  // Retro Arcade Cabinet ("KANITSAL ARCADE") — placed at X=6.18, Z=7.52 facing West!
  const arc = new THREE.Group();
  arc.position.set(6.18, 0, 7.52); arc.rotation.y = -Math.PI / 2;
  const aBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.56, 0.56), new THREE.MeshStandardMaterial({ color: '#1b1429', roughness: 0.45 }));
  aBody.position.y = 0.78; aBody.castShadow = true; arc.add(aBody);
  const aC = document.createElement('canvas'); aC.width = 256; aC.height = 192;
  const aCtx = aC.getContext('2d');
  aCtx.fillStyle = '#0e0a22'; aCtx.fillRect(0, 0, 256, 192);
  aCtx.fillStyle = '#ff5ca8'; aCtx.font = 'bold 24px system-ui'; aCtx.fillText('KANITSAL', 54, 42);
  aCtx.fillStyle = '#4ed6ff'; aCtx.font = 'bold 20px monospace'; aCtx.fillText('PRESS START', 56, 110);
  aCtx.fillStyle = '#ffd94d'; aCtx.fillRect(92, 134, 72, 16);
  const aTex = new THREE.CanvasTexture(aC); aTex.colorSpace = THREE.SRGBColorSpace;
  const aScr = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.36), new THREE.MeshBasicMaterial({ map: aTex }));
  aScr.position.set(0, 1.08, 0.285); aScr.rotation.x = -0.18; arc.add(aScr);
  // Glowing neon marquee top header
  const marq = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.04), new THREE.MeshBasicMaterial({ color: '#b85eff' }));
  marq.position.set(0, 1.46, 0.29); arc.add(marq);
  // Control deck + joystick + neon buttons
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.10, 0.22), new THREE.MeshStandardMaterial({ color: '#271e38' }));
  deck.position.set(0, 0.86, 0.34); arc.add(deck);
  const joy = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), new THREE.MeshBasicMaterial({ color: '#ff4848' }));
  joy.position.set(-0.14, 0.96, 0.35); arc.add(joy);
  ['#4ed6ff', '#57d694', '#ffae42'].forEach((col, i) => {
    const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 10), new THREE.MeshBasicMaterial({ color: col }));
    bt.position.set(0.05 + i * 0.06, 0.92, 0.36); arc.add(bt);
  });
  scene.add(arc);

  // ===== 3) COMPACT PRODUCTION CORNER (Archive Packing Table + Tripod + Softbox) =====
  const wb = new THREE.Group();
  wb.position.set(0.68, 0, 5.75);
  const wTop = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.05, 1.12), new THREE.MeshStandardMaterial({ color: '#6b422b', roughness: 0.48 }));
  wTop.position.y = 0.74; wTop.castShadow = true; wTop.receiveShadow = true; wb.add(wTop);
  [[-0.30,-0.48],[0.30,-0.48],[-0.30,0.48],[0.30,0.48]].forEach(([lx,lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.72, 0.045), new THREE.MeshStandardMaterial({ color: '#1b1622' }));
    leg.position.set(lx, 0.36, lz); leg.castShadow = true; wb.add(leg);
  });
  const boxMat = new THREE.MeshStandardMaterial({ color: '#a87d4f', roughness: 0.85 });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.30), boxMat); b1.position.set(-0.04, 0.88, -0.22); b1.rotation.y = 0.14; b1.castShadow = true; wb.add(b1);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.20, 0.26), new THREE.MeshStandardMaterial({ color: '#c49866', roughness: 0.85 })); b2.position.set(0.04, 0.86, 0.22); b2.rotation.y = -0.2; b2.castShadow = true; wb.add(b2);
  scene.add(wb);

  const camTrip = new THREE.Group();
  camTrip.position.set(1.52, 0, 6.08); camTrip.rotation.y = 0.85;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.08, 8), new THREE.MeshStandardMaterial({ color: '#1a1720', metalness: 0.6 }));
    leg.position.set(Math.cos(a) * 0.16, 0.50, Math.sin(a) * 0.16);
    leg.rotation.z = Math.cos(a) * -0.30; leg.rotation.x = Math.sin(a) * 0.30;
    camTrip.add(leg);
  }
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.12), new THREE.MeshStandardMaterial({ color: '#191720', roughness: 0.35 }));
  cBody.position.y = 1.05; camTrip.add(cBody);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.11, 16), new THREE.MeshStandardMaterial({ color: '#0e0e14', metalness: 0.8 }));
  lens.rotation.x = Math.PI / 2; lens.position.set(0, 1.05, 0.10); camTrip.add(lens);
  scene.add(camTrip);

  const sb = new THREE.Group();
  sb.position.set(1.98, 0, 5.55); sb.rotation.y = 0.85;
  const sPole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 1.55, 8), new THREE.MeshStandardMaterial({ color: '#1c1824' }));
  sPole.position.y = 0.775; sb.add(sPole);
  const sBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.40, 0.16), new THREE.MeshStandardMaterial({ color: '#1b1822' }));
  sBox.position.set(0, 1.56, 0); sb.add(sBox);
  const sDiff = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.36), new THREE.MeshBasicMaterial({ color: '#fff3df' }));
  sDiff.position.set(0, 1.56, 0.085); sb.add(sDiff);
  scene.add(sb);

  // Retro Mailbox ("Onay Kutusu")
  const mb = new THREE.Group();
  mb.position.set(3.68, 0, 7.68);
  const mbPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.08), new THREE.MeshStandardMaterial({ color: '#2b2038' }));
  mbPost.position.y = 0.34; mb.add(mbPost);
  const mbBody = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.20, 0.42), new THREE.MeshStandardMaterial({ color: '#243a7a', roughness: 0.35, metalness: 0.35 }));
  mbBody.position.y = 0.74; mbBody.castShadow = true; mb.add(mbBody);
  const mbFlag = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.05), new THREE.MeshStandardMaterial({ color: '#ff5242' }));
  mbFlag.position.set(0.145, 0.80, 0.05); mb.add(mbFlag);
  scene.add(mb);

  // Cozy Floor Lamp beside sofa
  const fl = new THREE.Group();
  fl.position.set(3.45, 0, 4.50);
  const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 1.56, 8), new THREE.MeshStandardMaterial({ color: '#1b1622', metalness: 0.7 }));
  fPole.position.y = 0.78; fl.add(fPole);
  const fShade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.20, 0.24, 18), new THREE.MeshStandardMaterial({ color: '#ffcad9', emissive: '#ff8cb8', emissiveIntensity: 1.05, roughness: 0.5 }));
  fShade.position.y = 1.58; fl.add(fShade);
  scene.add(fl);
}

// ---------- HERO 5: TRIPLE-MONITOR BATTLESTATION & AGENT WORKSTATIONS ----------
function makeDesk(x, z, rotY, w = 1.95, screens = 2, monTitle = 'KANITSAL ARŞİV', monColor = '#a96eff', lines = []) {
  const g = new THREE.Group();
  g.position.set(x, 0, z); g.rotation.y = rotY;
  // Dark walnut tabletop
  const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.048, 0.76), new THREE.MeshStandardMaterial({ color: '#452c22', roughness: 0.45 }));
  top.position.y = 0.74; top.castShadow = true; top.receiveShadow = true; g.add(top);
  // Steel legs
  [-w / 2 + 0.08, w / 2 - 0.08].forEach(lx => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.72, 0.62), new THREE.MeshStandardMaterial({ color: '#181420', metalness: 0.55, roughness: 0.4 }));
    leg.position.set(lx, 0.36, 0); leg.castShadow = true; g.add(leg);
  });
  // RGB LED edge strip under desk!
  const led = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.022, 0.028), new THREE.MeshBasicMaterial({ color: monColor }));
  led.position.set(0, 0.705, 0.37); g.add(led);

  // Monitors
  const monTex = makeMonitorTex(monTitle, monColor, lines);
  const bezelMat = new THREE.MeshStandardMaterial({ color: '#14121b', roughness: 0.3, metalness: 0.5 });
  const scrMat = new THREE.MeshBasicMaterial({ map: monTex });
  const configs = screens === 3
    ? [[-0.56, -0.14, 0.36], [0, -0.22, 0], [0.56, -0.14, -0.36]]
    : screens === 2
      ? [[-0.31, -0.18, 0.14], [0.31, -0.18, -0.14]]
      : [[0, -0.18, 0]];
  configs.forEach(([mx, mz, mr]) => {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), bezelMat);
    stand.position.set(mx, 0.87, mz - 0.04); g.add(stand);
    const bz = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.028), bezelMat);
    bz.position.set(mx, 1.02, mz); bz.rotation.y = mr; bz.castShadow = true; g.add(bz);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.30), scrMat);
    sc.position.set(mx + Math.sin(mr) * 0.017, 1.02, mz + Math.cos(mr) * 0.017);
    sc.rotation.y = mr; g.add(sc);
  });
  // Mechanical keyboard & mouse (positioned comfortably near front desk edge within arm's reach!)
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.14), new THREE.MeshStandardMaterial({ color: '#1e1b28', emissive: monColor, emissiveIntensity: 0.22 }));
  kb.position.set(-0.04, 0.775, 0.24); g.add(kb);
  const ms = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.024, 0.10), new THREE.MeshStandardMaterial({ color: '#282433' }));
  ms.position.set(0.28, 0.775, 0.24); g.add(ms);

  // Glowing RGB Gaming PC Tower (on triple-monitor setup!)
  if (screens === 3) {
    const pc = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.50, 0.46), new THREE.MeshStandardMaterial({ color: '#14111d', roughness: 0.35, metalness: 0.55 }));
    pc.position.set(w / 2 - 0.20, 0.25, 0.02); pc.castShadow = true; g.add(pc);
    [0.14, 0.26, 0.38].forEach(fy => {
      const fan = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 8, 18), new THREE.MeshBasicMaterial({ color: '#a85eff' }));
      fan.position.set(w / 2 - 0.20, fy, 0.255); g.add(fan);
    });
  }
  scene.add(g);
}

function buildWorkstations() {
  // 1) YT Analizci — Hero Triple-Monitor Battlestation under North Window!
  makeDesk(2.60, 0.68, 0, 2.15, 3, 'YOUTUBE ANALYTICS', '#a96eff', [
    'Aboneler: 13 (+1)', 'Toplam Izlenme: 4.576', 'Abdulhamid v2: 605 izl!', 'Devrim (1961): 1.439 izl', 'Kanca: 0.0sn celiski'
  ]);
  // 2) Konu Avcısı — Top-Left East side facing West/Desk
  makeDesk(4.56, 1.95, -Math.PI / 2, 1.56, 2, 'GLOBAL TREND RADAR', '#f0a84c', [
    'EN: Ottoman Engineering', 'TR: Unutulan Ilkler', 'Durum: Wikipedia OK', 'Kural: Tek #shorts'
  ]);
  // 3) Tarih Doğrulayıcı — Top-Right Archive Room
  makeDesk(9.35, 1.45, -Math.PI / 2, 1.52, 2, 'WIKIPEDIA DOGRULAMA', '#57d694', [
    'Kaynak: TR/EN Wiki', 'Abarti filtresi: AKTIF', 'Tarih/isim kontrolu', 'Sonuc: Dogrulandi'
  ]);
  // 4) Senarist — Bottom-Right Edit/Script Room (ZERO overlap with Paketleme!)
  makeDesk(9.35, 6.02, -Math.PI / 2, 1.16, 2, 'COLD-OPEN SENARYO', '#e26038', [
    'Sure: 26-32 sn hedef', 'ElevenLabs v4 etiket', '0.0 sn ters kanca', 'Re-hook: 14. saniye'
  ]);
  // 5) Paketleme Editörü — Bottom-Right Edit/Script Room (clean gap!)
  makeDesk(9.35, 7.42, -Math.PI / 2, 1.16, 2, 'FLOW & PAKETLEME', '#4ed6d2', [
    '5 Yagli Boya 9:16', 'Kapak: Max 3 kelime', 'Baslik: YALNIZ #shorts', 'IG/YT metin hazir'
  ]);
}

// ---------- HERO 6: HUGE GLOWING GLASS AQUARIUM (Top-Left Studio Room, West wall!) ----------
const petMixers = [];
const fishList = [];
const bubbles = [];
let shiba = null, aqLight = null, aqWater = null, aqHood = null, fishBoost = 0, nightMode = false, rgbMood = 0;

function buildAquarium() {
  const aqGroup = new THREE.Group();
  aqGroup.position.set(0.56, 0, 2.12);
  aqGroup.rotation.y = Math.PI / 2; // Long glass faces East into the Control Room & camera!
  // Dark walnut stand cabinet
  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(2.02, 0.72, 0.56),
    new THREE.MeshStandardMaterial({ color: '#2b1b16', roughness: 0.58 })
  );
  stand.position.y = 0.36; stand.castShadow = true; stand.receiveShadow = true; aqGroup.add(stand);
  // Gravel bed & low rounded rocks inside tank (plenty of clear swim room above!)
  const sand = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.08, 0.46), new THREE.MeshStandardMaterial({ color: '#47574c', roughness: 0.95 }));
  sand.position.y = 0.76; aqGroup.add(sand);
  [[-0.58, 0.79, 0.06, 0.11], [0.46, 0.80, -0.05, 0.14], [0.02, 0.79, 0.09, 0.09]].forEach(([rx, ry, rz, rs]) => {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 1), new THREE.MeshStandardMaterial({ color: '#58606d', roughness: 0.88 }));
    rock.position.set(rx, ry, rz); rock.scale.set(1.35, 0.62, 0.92); aqGroup.add(rock);
  });
  // Organic clustered aquatic plants (curved blades instead of cones!)
  [-0.78, -0.28, 0.24, 0.76].forEach((px, i) => {
    for (let b = 0; b < 4; b++) {
      const bh = 0.22 + ((i + b) % 3) * 0.07;
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, bh, 0.008),
        new THREE.MeshStandardMaterial({ color: b % 2 ? '#29a85d' : '#1f8a4c', roughness: 0.65 })
      );
      blade.position.set(px + (b - 1.5) * 0.028, 0.78 + bh * 0.5, -0.14 + (b % 2) * 0.03);
      blade.rotation.z = (b - 1.5) * 0.16;
      aqGroup.add(blade);
    }
  });
  // Clear glowing water volume
  aqWater = new THREE.Mesh(
    new THREE.BoxGeometry(1.92, 0.78, 0.48),
    new THREE.MeshStandardMaterial({ color: '#28a9c4', emissive: '#0c5268', emissiveIntensity: 0.55, transparent: true, opacity: 0.22, roughness: 0.1, depthWrite: false })
  );
  aqWater.position.y = 1.13; aqGroup.add(aqWater);
  // Crisp glass rim frame
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.94, 0.80, 0.50)),
    new THREE.LineBasicMaterial({ color: '#9eeaff', transparent: true, opacity: 0.55 })
  );
  edges.position.y = 1.13; aqGroup.add(edges);
  // Glowing LED Hood
  aqHood = new THREE.Mesh(
    new THREE.BoxGeometry(1.98, 0.07, 0.52),
    new THREE.MeshStandardMaterial({ color: '#181420', emissive: '#4ed6f0', emissiveIntensity: 0.65 })
  );
  aqHood.position.y = 1.56; aqGroup.add(aqHood);
  aqLight = new THREE.PointLight('#55dcff', 2.8, 4.8);
  aqLight.position.set(0, 1.38, 0.15); aqGroup.add(aqLight);

  // Rising air bubbles
  for (let i = 0; i < 16; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.015 + Math.random() * 0.012, 8, 8), new THREE.MeshBasicMaterial({ color: '#d9f8ff', transparent: true, opacity: 0.65 }));
    b.position.set((Math.random() - 0.5) * 1.6, 0.82 + Math.random() * 0.62, (Math.random() - 0.5) * 0.24);
    aqGroup.add(b); bubbles.push({ m: b, sp: 0.18 + Math.random() * 0.24 });
  }
  scene.add(aqGroup);

  const fishDefs = [
    { file: 'cute_fish_pack/Clownfish.glb',   scale: 0.062, cy: 1.24, rx: 0.68, rz: 0.09, spd: 0.82, off: 0.0 },
    { file: 'cute_fish_pack/BlueTang.glb',    scale: 0.058, cy: 1.07, rx: 0.56, rz: 0.09, spd: -0.68, off: 2.1 },
    { file: 'cute_fish_pack/Goldfish.glb',    scale: 0.058, cy: 1.38, rx: 0.52, rz: 0.08, spd: 0.62, off: 4.1 },
    { file: 'cute_fish_pack/RoyalGramma.glb', scale: 0.054, cy: 1.16, rx: 0.44, rz: 0.08, spd: -0.88, off: 5.2 },
    { file: 'cute_fish_pack/YellowTang.glb',  scale: 0.056, cy: 1.32, rx: 0.62, rz: 0.08, spd: 0.74, off: 1.0 }
  ];
  for (const fd of fishDefs) {
    loader.load(EMP_BASE + fd.file, (gltf) => {
      const m = gltf.scene; m.scale.setScalar(fd.scale);
      m.traverse(o => { if (o.isMesh && o.material) { o.material.flatShading = false; o.material.roughness = 0.55; } });
      aqGroup.add(m);
      const mixer = new THREE.AnimationMixer(m);
      const swim = (gltf.animations || []).find(c => /swimming_normal/i.test(c.name)) || gltf.animations?.[0];
      if (swim) mixer.clipAction(swim).play();
      petMixers.push(mixer);
      fishList.push({ m, cy: fd.cy, rx: fd.rx, rz: fd.rz, spd: fd.spd, ang: fd.off, off: fd.off });
    });
  }
}

// ---------- LOAD FLOOR PLAN & REAL FURNITURE GLBs ----------
const ldFill = document.getElementById('ld-fill');
const ldTxt = document.getElementById('ld-txt');

async function initScene() {
  ldFill.style.width = '18%';
  ldTxt.textContent = '35x27 kat planı yükleniyor...';
  const planRes = await fetch(PLAN_URL);
  const plan = await planRes.json();

  const wood = makeWoodFloorTex();
  const plasterBack = makePlasterTex('#3a2e54', 0.055);
  const plasterInt = makePlasterTex('#302646', 0.05);
  const carpet = makeCarpetTex('#292338');
  const tile = makeTileTex();

  for (const [matName, tris] of Object.entries(plan)) {
    if (!tris.length) continue;
    const geo = buildGeometryWithBoxUV(tris);
    let mat;
    if (matName === 'floor_luxury_vinyl') {
      mat = new THREE.MeshStandardMaterial({ map: wood.map, bumpMap: wood.bump, bumpScale: 0.015, roughness: 0.42, metalness: 0.04, side: THREE.DoubleSide });
    } else if (matName === 'floor_carpet') {
      mat = new THREE.MeshStandardMaterial({ map: carpet, roughness: 0.94, metalness: 0.0, side: THREE.DoubleSide });
    } else if (matName === 'floor_porcelain_tile') {
      mat = new THREE.MeshStandardMaterial({ map: tile, roughness: 0.34, metalness: 0.08, side: THREE.DoubleSide });
    } else if (matName === 'wall_exterior') {
      mat = new THREE.MeshStandardMaterial({ map: plasterBack, roughness: 0.85, side: THREE.DoubleSide });
    } else if (matName === 'wall_interior') {
      mat = new THREE.MeshStandardMaterial({ map: plasterInt, roughness: 0.86, side: THREE.DoubleSide });
    } else if (matName === 'glass_pane') {
      mat = new THREE.MeshStandardMaterial({ color: '#6ba8ff', emissive: '#1e3068', emissiveIntensity: 0.55, transparent: true, opacity: 0.42, roughness: 0.12, side: THREE.DoubleSide });
    } else {
      mat = new THREE.MeshStandardMaterial({ color: '#3b3348', roughness: 0.8, side: THREE.DoubleSide });
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = matName.startsWith('wall');
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // Dark walnut top caps on cutaway walls (sleek architectural diorama polish!)
  const capMat = new THREE.MeshStandardMaterial({ color: '#211830', roughness: 0.6 });
  [[5.335, 0.43, 8.14, 10.67, 0.03, 0.18], [0.085, 0.43, 4.115, 0.18, 0.03, 8.23]].forEach(([x,y,z,w,h,d]) => {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), capMat);
    cap.position.set(x, y, z); scene.add(cap);
  });

  // Fairy string lights draped along top of North, East & Divider walls!
  addFairyLights([[0.3, 2.52, 0.28], [2.6, 2.38, 0.28], [5.1, 2.50, 0.28], [7.8, 2.36, 0.28], [10.4, 2.50, 0.28]]);
  addFairyLights([[10.4, 2.50, 0.3], [10.4, 2.36, 2.6], [10.4, 2.48, 5.2], [10.4, 2.38, 8.0]]);
  addFairyLights([[6.52, 2.22, 4.15], [6.52, 2.08, 5.90], [6.52, 2.20, 7.90]]);

  // Glowing RGB Hexagon Wall Panels — STRICTLY ON SOLID WALLS (ZERO WINDOW OVERLAP!)
  // Control Room North window is X: 1.83..3.35!
  addHexWallPanels(0.84, 1.72, 0.20, 0, ['#ff5ca8', '#8f52ff', '#4ed6ff', '#ffc857']);
  addHexWallPanels(4.06, 1.72, 0.20, 0, ['#4ed6ff', '#b25cff', '#ff5ca8', '#68ff9a']);
  // Archive Room North wall (100% solid!)
  addHexWallPanels(8.15, 1.70, 0.20, 0, ['#ffae42', '#ff5ca8', '#8f52ff']);
  // Edit Room solid North partition wall (Z=5.44, facing +Z — NOT over East window Z=6.15..7.37!)
  addHexWallPanels(8.05, 1.62, 5.44, 0, ['#b25cff', '#4ed6ff', '#ff5ca8', '#ffae42']);

  ldFill.style.width = '48%';
  ldTxt.textContent = 'TV duvarı, 3D yazıcı ve akvaryum yerleştiriliyor...';
  buildTVWall();
  buildLounge();
  build3DPrinter();
  buildStudioProps();
  buildWorkstations();
  buildAquarium();

  // Stream real CC0 Quaternius interior furniture GLBs (auto-scaled & grounded!)
  ldFill.style.width = '72%';
  ldTxt.textContent = 'Gerçekçi mobilya, bitkiler ve ekip yükleniyor...';
  await Promise.all([
    // Archive room bookshelves & plant
    placeGLB('house_interior_pack/Bookshelf.glb', { x: 7.45, z: 0.45, rotY: 0, targetH: 1.92, tint: '#8b6852' }),
    placeGLB('house_interior_pack/Bookshelf.glb', { x: 8.65, z: 0.45, rotY: 0, targetH: 1.92, tint: '#8b6852' }),
    // Studio full-size fridge right beside Kitchenette!
    placeGLB('house_interior_pack/Kitchen_Fridge.glb', { x: 0.44, z: 4.35, rotY: 0, targetH: 1.74, tint: '#8d92a3' }),
    // Two café breakfast stools in front of Kitchenette
    placeGLB('house_interior_pack/Stool.glb', { x: 1.05, z: 4.90, targetH: 0.56, tint: '#b8824c' }),
    placeGLB('house_interior_pack/Stool.glb', { x: 1.56, z: 4.90, targetH: 0.56, tint: '#b8824c' }),
    // Cozy plants across all rooms (zero clipping with tank, pool table or ledges!)
    placeGLB('house_interior_pack/Houseplant_1.glb', { x: 0.62, z: 0.48, targetH: 1.12 }),
    placeGLB('house_interior_pack/Houseplant_3.glb', { x: 6.18, z: 6.95, targetH: 1.05 }),
    placeGLB('house_interior_pack/Houseplant_4.glb', { x: 10.02, z: 0.62, targetH: 1.15 }),
    placeGLB('house_interior_pack/Houseplant_6.glb', { x: 7.25, z: 7.52, targetH: 1.06 }),
    placeGLB('house_interior_pack/Houseplant_2.glb', { x: 6.16, z: 4.30, targetH: 0.92 }),
    // Ergonomic chairs for all 5 agent desks (tucked comfortably right up to desk edge!)
    placeGLB('house_interior_pack/Chair_4.glb', { x: 2.60, z: 1.27, rotY: Math.PI, targetH: 0.98, tint: '#4c3e5a' }),
    placeGLB('house_interior_pack/Chair_4.glb', { x: 3.96, z: 1.95, rotY: Math.PI / 2, targetH: 0.96, tint: '#4c3e5a' }),
    placeGLB('house_interior_pack/Chair_4.glb', { x: 8.74, z: 1.45, rotY: Math.PI / 2, targetH: 0.96, tint: '#4c3e5a' }),
    placeGLB('house_interior_pack/Chair_4.glb', { x: 8.74, z: 6.02, rotY: Math.PI / 2, targetH: 0.96, tint: '#4c3e5a' }),
    placeGLB('house_interior_pack/Chair_4.glb', { x: 8.74, z: 7.42, rotY: Math.PI / 2, targetH: 0.96, tint: '#4c3e5a' }),
    // Modern Bathroom fixtures (matches floor plan room!)
    placeGLB('house_interior_pack/Bathroom_Toilet.glb', { x: 9.88, z: 3.35, rotY: -Math.PI / 2, targetH: 0.78 }),
    placeGLB('house_interior_pack/Bathroom_Sink.glb', { x: 9.45, z: 4.86, rotY: Math.PI, targetH: 0.86 }),
    placeGLB('house_interior_pack/Bathroom_Mirror1.glb', { x: 9.45, z: 5.18, y: 1.05, rotY: Math.PI, targetH: 0.72 }),
    // Cozy reading nook chair in bottom-right Edit room
    placeGLB('house_interior_pack/Carpet_Round.glb', { x: 7.65, z: 6.45, targetW: 1.15, tint: '#5a456e' }),
    placeGLB('house_interior_pack/Chair_2.glb', { x: 7.55, z: 6.32, rotY: 0.65, targetH: 0.82, tint: '#6f4c7a' }),
    // North window curtains
    placeGLB('house_interior_pack/Curtains_Double.glb', { x: 2.58, z: 0.24, y: 0.45, rotY: 0, targetH: 1.95, tint: '#6d5e8c' }),
    // Hallway stylish floor lamp
    placeGLB('house_interior_pack/Light_Floor1.glb', { x: 6.26, z: 0.56, targetH: 1.65 })
  ]);

  loadShiba();
  loadEmployees();
  if (window.__studioState?.yt_live) paintTV(window.__studioState.yt_live);
  renderer.render(scene, camera);
  ldFill.style.width = '100%';
  ldTxt.textContent = 'Hazır!';
  setTimeout(() => document.getElementById('loader').classList.add('hide'), 240);
}

// ---------- REAL ANIMATED SHIBAINU MASCOT ----------
const SHIBA_SPOTS = [
  [4.85, 0, 7.35], [2.45, 0, 4.45], [5.85, 0, 5.20],
  [5.85, 0, 3.00], [3.15, 0, 2.75], [4.15, 0, 4.35]
];
function playClip(acts, curRef, name) {
  if (!acts[name] || curRef.name === name) return;
  const next = acts[name]; next.reset().fadeIn(0.25).play();
  if (curRef.action) curRef.action.fadeOut(0.25);
  curRef.action = next; curRef.name = name;
}
function loadShiba() {
  loader.load(EMP_BASE + 'animals_pack/ShibaInu.glb', (gltf) => {
    const m = gltf.scene;
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.isSkinnedMesh) o.frustumCulled = false; } });
    m.scale.setScalar(0.19);
    m.position.set(4.55, 0, 7.22); m.rotation.y = -0.8;
    scene.add(m);
    const mixer = new THREE.AnimationMixer(m);
    const acts = {};
    for (const c of (gltf.animations || [])) acts[c.name.split('|').pop()] = mixer.clipAction(c);
    petMixers.push(mixer);
    const cur = { name: '', action: null };
    playClip(acts, cur, 'Idle');
    shiba = { m, acts, cur, path: [], wait: 2.2, fast: false };
  });
}
function updateShiba(dt) {
  const s = shiba;
  if (s.path.length > 0) {
    playClip(s.acts, s.cur, s.fast ? 'Gallop' : 'Walk');
    const goal = s.path[0];
    const dx = goal.x - s.m.position.x, dz = goal.z - s.m.position.z;
    const dist = Math.hypot(dx, dz);
    const sp = s.fast ? 1.85 : 0.88;
    if (dist < 0.08) {
      s.m.position.x = goal.x; s.m.position.z = goal.z; s.path.shift();
      if (!s.path.length) { s.fast = false; s.wait = 4 + Math.random() * 5; playClip(s.acts, s.cur, Math.random() < 0.45 ? 'Idle_2' : 'Idle'); }
    } else {
      s.m.position.x += (dx / dist) * sp * dt; s.m.position.z += (dz / dist) * sp * dt;
      const desired = Math.atan2(dx, dz);
      let d = desired - s.m.rotation.y;
      while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      s.m.rotation.y += d * Math.min(1, dt * 8);
    }
  } else {
    s.wait -= dt;
    if (s.wait <= 0) {
      const sp = SHIBA_SPOTS[Math.floor(Math.random() * SHIBA_SPOTS.length)];
      // Always walk safely through Main Studio doorway X=2.60, Z=3.95 when switching North/South!
      const crossDoor = (s.m.position.z > 3.95) !== (sp[2] > 3.95);
      s.path = crossDoor
        ? [new THREE.Vector3(2.60, 0, 4.45), new THREE.Vector3(2.60, 0, 3.45), new THREE.Vector3(...sp)]
        : [new THREE.Vector3(...sp)];
    }
  }
}

// Exact Mixamo -> Quaternius modular_men/women bone map (20/20!)
const MIXAMO_PAIRS = [
  ['Hips',          'Hips'],
  ['Spine',         'Abdomen'],
  ['Spine1',        'Torso'],
  ['Spine2',        'Chest'],
  ['Neck',          'Neck'],
  ['Head',          'Head'],
  ['LeftShoulder',  'ShoulderL'],
  ['LeftArm',       'UpperArmL'],
  ['LeftForeArm',   'LowerArmL'],
  ['LeftHand',      'HandL'],
  ['RightShoulder', 'ShoulderR'],
  ['RightArm',      'UpperArmR'],
  ['RightForeArm',  'LowerArmR'],
  ['RightHand',     'HandR'],
  ['LeftUpLeg',     'UpperLegL'],
  ['LeftLeg',       'LowerLegL'],
  ['LeftFoot',      'FootL'],
  ['RightUpLeg',    'UpperLegR'],
  ['RightLeg',      'LowerLegR'],
  ['RightFoot',     'FootR']
];
const normMix = s => String(s || '').replace(/^mixamorig[0-9]*:?/i, '');

function cleanMixamoClip(clip, name, normToRealName) {
  const tracks = [];
  for (const tr of clip.tracks) {
    const dot = tr.name.lastIndexOf('.');
    if (dot < 0) continue;
    const rawBone = tr.name.slice(0, dot);
    const prop = tr.name.slice(dot + 1);
    const nb = normMix(rawBone);
    const realName = normToRealName[nb];
    if (!realName) continue;
    // Strip root XZ translation so Walk plays cleanly in-place while doorway path moves root!
    if (prop === 'position') {
      if (nb === 'Hips') {
        const vals = tr.values.slice();
        const x0 = vals[0], z0 = vals[2];
        for (let i = 0; i < vals.length; i += 3) { vals[i] = x0; vals[i + 2] = z0; }
        tracks.push(new THREE.VectorKeyframeTrack(`${realName}.position`, tr.times, vals));
      }
      continue;
    }
    if (prop === 'quaternion') {
      tracks.push(new THREE.QuaternionKeyframeTrack(`${realName}.quaternion`, tr.times, tr.values));
    }
  }
  return new THREE.AnimationClip(name, clip.duration, tracks);
}

// ---------- 5 REAL MOTION-CAPTURED EMPLOYEES (Mixamo FBX + Quaternius fallback!) ----------
const BONE_PAIRS = [
  ['pelvis','Hips'],['spine_01','Abdomen'],['spine_02','Torso'],['spine_03','Chest'],['neck_01','Neck'],['Head','Head'],
  ['clavicle_l','ShoulderL'],['upperarm_l','UpperArmL'],['lowerarm_l','LowerArmL'],['hand_l','HandL'],
  ['clavicle_r','ShoulderR'],['upperarm_r','UpperArmR'],['lowerarm_r','LowerArmR'],['hand_r','HandR'],
  ['thigh_l','UpperLegL'],['calf_l','LowerLegL'],['foot_l','FootL'],
  ['thigh_r','UpperLegR'],['calf_r','LowerLegR'],['foot_r','FootR']
];
const BREAK_SPOTS = [
  { pos: [1.32, 0, 5.05], rotY: Math.PI,          mode: 'stand', label: 'kahvede' },
  { pos: [1.95, 0, 7.15], rotY: -Math.PI / 2,     mode: 'stand', label: 'bilardoda' },
  { pos: [5.58, 0, 7.52], rotY: Math.PI / 2,      mode: 'stand', label: 'arcade oynuyor' },
  { pos: [4.08, 0, 5.90], rotY: Math.PI / 2,      mode: 'stand', label: 'TV izliyor' },
  { pos: [1.55, 0, 2.15], rotY: -Math.PI / 2,     mode: 'stand', label: 'akvaryumda' },
  { pos: [2.72, 0, 7.72], rotY: 0,                mode: 'stand', label: 'makete bakıyor' }
];
const ROOM_ENTRY = {
  analyst:  [[2.60, 0, 2.65], [2.60, 0, 3.60], [2.60, 0, 4.45]],
  hunter:   [[3.20, 0, 2.85], [2.60, 0, 3.60], [2.60, 0, 4.45]],
  verifier: [[7.35, 0, 1.35], [6.05, 0, 1.35], [5.85, 0, 4.40]],
  writer:   [[7.35, 0, 6.72], [6.05, 0, 6.72], [5.35, 0, 6.72]],
  packager: [[7.35, 0, 6.72], [6.05, 0, 6.72], [5.35, 0, 6.72]]
};

function buildWalkRoute(agentId, goingOut, dest) {
  const wps = [...(ROOM_ENTRY[agentId] || [])];
  if (goingOut) {
    // Desk -> doorway -> hallway -> activity hub -> destination
    const hub = [4.90, 0, 6.80];
    return [...wps, hub, dest.pos].map(p => new THREE.Vector3(p[0], 0, p[2]));
  } else {
    // Current -> activity hub -> doorway -> desk
    const seat = EMPLOYEES.find(x => x.id === agentId).seat;
    return [[4.90, 0, 6.80], ...wps.reverse(), seat].map(p => new THREE.Vector3(p[0], 0, p[2]));
  }
}

const EMPLOYEES = [
  { id: 'analyst',  file: 'modular_men/Suit.glb',     seat: [2.60, 0, 1.27], seatRot: Math.PI,      homeMode: 'sit', color: '#a96eff', phase: 0.0 },
  { id: 'hunter',   file: 'modular_men/Casual.glb',   seat: [3.96, 0, 1.95], seatRot: Math.PI/2,    homeMode: 'sit', color: '#f0a84c', phase: 1.2 },
  { id: 'verifier', file: 'modular_women/Suit.glb',   seat: [8.74, 0, 1.45], seatRot: Math.PI/2,    homeMode: 'sit', color: '#57d694', phase: 2.3 },
  { id: 'writer',   file: 'modular_women/Casual.glb', seat: [8.74, 0, 6.02], seatRot: Math.PI/2,    homeMode: 'sit', color: '#e26038', phase: 3.4 },
  { id: 'packager', file: 'modular_men/Casual2.glb',  seat: [8.74, 0, 7.42], seatRot: Math.PI/2,    homeMode: 'sit', color: '#4ed6d2', phase: 4.5 }
];
const empObjs = [];
const handoffOrbs = [];
let partyMode = false, partyTimer = 0, breakAllMode = false;

function playEmpClip(e, name) {
  // Route Mixamo clips onto mixMixer when available; Dance/Idle_Talking onto ualMixer!
  if (e.mixActs && e.mixActs[name]) {
    if (e.activeSys === 'mix' && e.curClipName === name) return;
    if (e.curAction) e.curAction.fadeOut(0.24);
    const next = e.mixActs[name]; next.reset().fadeIn(0.24).play();
    e.curAction = next; e.curClipName = name; e.activeSys = 'mix';
    return;
  }
  if (!e.acts || !e.acts[name] || (e.activeSys === 'ual' && e.curClipName === name)) return;
  if (e.curAction) e.curAction.fadeOut(0.24);
  const next = e.acts[name]; next.reset().fadeIn(0.24).play();
  e.curAction = next; e.curClipName = name; e.activeSys = 'ual';
}

const _dWQ = new THREE.Quaternion(), _deltaWQ = new THREE.Quaternion(), _tDesiredWQ = new THREE.Quaternion(), _pWQ = new THREE.Quaternion(), _pelvPos = new THREE.Vector3();
const _upB = new THREE.Vector3(0, 1, 0), _yL = new THREE.Vector3(), _xL = new THREE.Vector3(), _zL = new THREE.Vector3(), _mL = new THREE.Matrix4(), _qL = new THREE.Quaternion(), _parQ = new THREE.Quaternion();
const _fwd = new THREE.Vector3(), _right = new THREE.Vector3();

function retargetStep(e, isSeated = true, tNow = 0) {
  const useMix = e.activeSys === 'mix' && e.mixDriver && e.mixPairs?.length;
  const drv = useMix ? e.mixDriver : e.driver;
  const prs = useMix ? e.mixPairs : e.pairs;
  const dPel = useMix ? e.mixPelvis : e.dPelvis;
  const dPelY0 = useMix ? e.mixBindPelvisY : e.dBindPelvisY;

  drv.updateMatrixWorld(true); e.m.updateMatrixWorld(true);
  const rq = e.m.quaternion;
  if (dPel) {
    dPel.getWorldPosition(_pelvPos);
    const scaleY = useMix ? 0.0082 : 0.55;
    // Slight sit offset keeps knees clear & torso upright in chair!
    const baseOff = isSeated ? (useMix ? 0.14 : 0.14) : 0.0;
    const dy = (_pelvPos.y - dPelY0) * scaleY + baseOff;
    e.m.position.y = Math.max(-0.04, Math.min(0.22, dy));
  }
  for (const pr of prs) {
    pr.d.getWorldQuaternion(_dWQ);
    _deltaWQ.copy(_dWQ).multiply(pr.dBindInv);
    _tDesiredWQ.copy(rq).multiply(_deltaWQ).multiply(pr.tBind);
    pr.t.parent.getWorldQuaternion(_pWQ);
    pr.t.quaternion.copy(_pWQ.invert().multiply(_tDesiredWQ));
    pr.t.updateWorldMatrix(false, false);
  }
  // Keep Typing wrists neatly horizontal over keyboard (zero-alloc!)
  if (isSeated && useMix && e.curClipName === 'Typing' && e.bones?.HandL) {
    const r = e.m.rotation.y;
    const tapL = Math.abs(Math.sin(tNow * 9.0 + e.phase)) * 0.04;
    const tapR = Math.abs(Math.sin(tNow * 9.8 + e.phase + 1.8)) * 0.04;
    _fwd.set(Math.sin(r), 0, Math.cos(r));
    _yL.copy(_fwd).setY(-0.18 + tapL).normalize();
    _xL.crossVectors(_yL, _upB).normalize();
    _zL.crossVectors(_xL, _yL).normalize();
    _mL.makeBasis(_xL, _yL, _zL);
    _qL.setFromRotationMatrix(_mL);
    e.bones.HandL.parent.getWorldQuaternion(_parQ);
    e.bones.HandL.quaternion.copy(_parQ.invert().multiply(_qL));
    if (e.bones.HandR) {
      _yL.copy(_fwd).setY(-0.18 + tapR).normalize();
      _xL.crossVectors(_yL, _upB).normalize();
      _zL.crossVectors(_xL, _yL).normalize();
      _mL.makeBasis(_xL, _yL, _zL);
      _qL.setFromRotationMatrix(_mL);
      e.bones.HandR.parent.getWorldQuaternion(_parQ);
      e.bones.HandR.quaternion.copy(_parQ.invert().multiply(_qL));
    }
  }
}

function loadFbxAsync(url) {
  return new Promise((res, rej) => fbxLoader.load(url, res, undefined, rej));
}

function loadEmployees() {
  // Load BOTH Quaternius UAL1 (for Dance / Break gestures) AND real Mixamo FBX mocap clips (Typing, Walk, SittingIdle)!
  const mixPromise = Promise.all([
    loadFbxAsync(MIXAMO_URLS.Typing),
    loadFbxAsync(MIXAMO_URLS.Walk),
    loadFbxAsync(MIXAMO_URLS.SittingIdle)
  ]).then(([typFbx, wlkFbx, sitFbx]) => {
    // Use typFbx skeleton as the canonical Mixamo T-pose driver (hide its skin meshes!)
    const mixBase = typFbx;
    mixBase.traverse(o => { if (o.isMesh) o.visible = false; });
    const normToReal = {};
    mixBase.traverse(o => { if (o.isBone || /mixamorig/i.test(o.name)) normToReal[normMix(o.name)] = o.name; });
    const mixClips = {
      Typing:      typFbx.animations?.[0] ? cleanMixamoClip(typFbx.animations[0], 'Typing', normToReal) : null,
      Walk:        wlkFbx.animations?.[0] ? cleanMixamoClip(wlkFbx.animations[0], 'Walk', normToReal) : null,
      SittingIdle: sitFbx.animations?.[0] ? cleanMixamoClip(sitFbx.animations[0], 'SittingIdle', normToReal) : null
    };
    return { mixBase, mixClips };
  }).catch(err => { console.warn('Mixamo load fallback:', err); return null; });

  loader.load(ANIMS_URL, async (animGltf) => {
    const baseDriver = animGltf.scene;
    const clips = animGltf.animations || [];
    const mixPack = await mixPromise;

    for (const spec of EMPLOYEES) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.25, 0.33, 28),
        new THREE.MeshBasicMaterial({ color: spec.color, side: THREE.DoubleSide, transparent: true, opacity: 0.42 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(spec.seat[0], 0.015, spec.seat[2]);
      scene.add(ring);

      loader.load(EMP_BASE + spec.file, (gltf) => {
        const m = gltf.scene;
        m.traverse(o => {
          if (o.isMesh) {
            o.castShadow = true; o.receiveShadow = true;
            if (o.isSkinnedMesh) o.frustumCulled = false;
            if (o.material) { o.material.flatShading = false; o.material.roughness = 0.76; o.material.metalness = 0.0; }
          }
        });
        m.scale.set(0.76, 0.69, 0.76);
        m.position.set(...spec.seat); m.rotation.set(0, spec.seatRot, 0); m.updateMatrixWorld(true);

        // UAL1 driver (Dance / Break Idle_Talking)
        const driver = SkeletonUtils.clone(baseDriver);
        driver.visible = false; scene.add(driver); driver.updateMatrixWorld(true);

        const dMap = {}, tMap = {};
        driver.traverse(o => { if (o.name) dMap[o.name] = o; });
        m.traverse(o => { if (o.name) tMap[o.name.replace(/\./g, '')] = o; });
        if (tMap.Head) tMap.Head.scale.setScalar(1.42);

        const savedRotY = m.rotation.y; m.rotation.y = 0; m.updateMatrixWorld(true);
        const pairs = [];
        for (const [src, dst] of BONE_PAIRS) {
          if (dMap[src] && tMap[dst]) {
            const dBind = new THREE.Quaternion(); dMap[src].getWorldQuaternion(dBind);
            const tBind = new THREE.Quaternion(); tMap[dst].getWorldQuaternion(tBind);
            pairs.push({ d: dMap[src], t: tMap[dst], dBindInv: dBind.clone().invert(), tBind });
          }
        }
        const pPos0 = new THREE.Vector3(); if (dMap.pelvis) dMap.pelvis.getWorldPosition(pPos0);
        const mixer = new THREE.AnimationMixer(driver);
        const acts = {}; for (const c of clips) acts[c.name] = mixer.clipAction(c);

        // Mixamo driver (Typing, Walk, SittingIdle!)
        let mixDriver = null, mixMixer = null, mixActs = {}, mixPairs = [], mixPelvis = null, mixBindPelvisY = 0;
        if (mixPack) {
          mixDriver = SkeletonUtils.clone(mixPack.mixBase);
          mixDriver.visible = false;
          mixDriver.position.set(0, 0, 0); mixDriver.rotation.set(0, 0, 0); mixDriver.scale.set(1, 1, 1);
          scene.add(mixDriver); mixDriver.updateMatrixWorld(true);
          const mMap = {};
          mixDriver.traverse(o => { if (o.name) mMap[normMix(o.name)] = o; });
          for (const [src, dst] of MIXAMO_PAIRS) {
            if (mMap[src] && tMap[dst]) {
              const dBind = new THREE.Quaternion(); mMap[src].getWorldQuaternion(dBind);
              const tBind = new THREE.Quaternion(); tMap[dst].getWorldQuaternion(tBind);
              mixPairs.push({ d: mMap[src], t: tMap[dst], dBindInv: dBind.clone().invert(), tBind });
            }
          }
          mixPelvis = mMap.Hips || null;
          const mp0 = new THREE.Vector3(); if (mixPelvis) mixPelvis.getWorldPosition(mp0);
          mixBindPelvisY = mp0.y;
          mixMixer = new THREE.AnimationMixer(mixDriver);
          for (const [k, clip] of Object.entries(mixPack.mixClips)) {
            if (clip) mixActs[k] = mixMixer.clipAction(clip);
          }
        }

        m.rotation.y = savedRotY; m.updateMatrixWorld(true);
        scene.add(m);
        const emp = {
          id: spec.id, spec, m, driver, mixer, acts, pairs, dPelvis: dMap.pelvis || null, dBindPelvisY: pPos0.y,
          mixDriver, mixMixer, mixActs, mixPairs, mixPelvis, mixBindPelvisY,
          bones: { UpperArmL: tMap.UpperArmL, LowerArmL: tMap.LowerArmL, HandL: tMap.HandL, UpperArmR: tMap.UpperArmR, LowerArmR: tMap.LowerArmR, HandR: tMap.HandR },
          curAction: null, curClipName: '', activeSys: '', ring, phase: spec.phase,
          state: 'home', path: [], targetRot: spec.seatRot, breakLabel: '',
          timer: 45 + spec.phase * 22 + Math.random() * 25
        };
        playEmpClip(emp, mixActs.Typing ? 'Typing' : 'Sitting_Idle_Loop');
        empObjs.push(emp);
      });
    }
  });
}

function spawnHandoffOrb(fromId, toId) {
  const a = empObjs.find(x => x.id === fromId), b = empObjs.find(x => x.id === toId);
  if (!a || !b) return;
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 14), new THREE.MeshBasicMaterial({ color: '#ffbe63' }));
  scene.add(orb);
  handoffOrbs.push({ orb, from: a.m.position.clone().add(new THREE.Vector3(0, 1.2, 0)), to: b.m.position.clone().add(new THREE.Vector3(0, 1.2, 0)), p: 0 });
}

// ================= CAMERA FLY & PINS =================
let flyGoal = null;
function flyTo(pos, target) { flyGoal = { pos: new THREE.Vector3(...pos), target: new THREE.Vector3(...target) }; }
controls.addEventListener('start', () => { flyGoal = null; });

window.flyZone = (id) => {
  document.querySelectorAll('.cam-btn[data-cam]').forEach(b => b.classList.toggle('active', b.dataset.cam === id));
  if (id !== 'printer') document.getElementById('printer-panel').classList.remove('open');
  if (id === 'overview') return flyTo(OVERVIEW_CAM.pos, OVERVIEW_CAM.target);
  const z = ZONES.find(x => x.id === id);
  if (z) flyTo(z.cam, z.target);
};

const pinsEl = document.getElementById('pins');
const pinNodes = {};
for (const z of ZONES) {
  const b = document.createElement('button');
  b.id = 'pin-' + z.id;
  if (z.kind === 'prop') {
    b.className = 'pin prop-pin';
    b.innerHTML = `<span class="orb">${z.icon}</span><span>${z.label}</span>${z.id === 'inbox' ? '<span class="p-cnt" id="pin-inbox-cnt">0</span>' : ''}`;
    b.onclick = () => {
      if (z.id === 'printer') window.openPrinterPanel();
      else if (z.id === 'inbox') { window.flyZone('inbox'); window.openSheet('inbox'); }
      else window.flyZone(z.id);
    };
  } else {
    b.className = 'pin';
    b.innerHTML = `<span class="pin-row"><span class="pin-dot"></span><span>${z.label}</span></span><span class="pin-model" id="pm-${z.id}">Llama 3.3 70B · CF AI</span><span class="pin-st" id="ps-${z.id}">hazır</span>`;
    b.onclick = () => { window.flyZone(z.id); window.openRoom(z.id); };
  }
  pinsEl.appendChild(b);
  pinNodes[z.id] = { el: b, vec: new THREE.Vector3(...z.pos) };
}

// ================= TOY & INTERACTION COMMANDS =================
const RGB_PALETTES = [['#b86bff','#b366ff','#c86cff','#8f52ff'], ['#ff6896','#ff9e42','#ff5ca8','#ff4d88'], ['#47d6ff','#4ed6b8','#3a9dff','#25d4ff']];
window.petCmd = (cmd) => {
  if (cmd === 'feed_fish') { fishBoost = 5.0; window.__studioToast('🐟 Balıklar beslendi!'); }
  else if (cmd === 'aq_cyan') { aqLight.color.set('#55dcff'); aqWater.material.color.set('#28a9c4'); aqHood.material.emissive.set('#4ed6f0'); window.__studioToast('💡 Akvaryum: Turkuaz'); }
  else if (cmd === 'aq_amber') { aqLight.color.set('#ffbe5c'); aqWater.material.color.set('#c4842b'); aqHood.material.emissive.set('#ffad42'); window.__studioToast('💡 Akvaryum: Amber'); }
  else if (cmd === 'aq_purple') { aqLight.color.set('#c46cff'); aqWater.material.color.set('#7029c4'); aqHood.material.emissive.set('#b252ff'); window.__studioToast('💡 Akvaryum: Mor RGB'); }
  else if (cmd === 'dog_walk' && shiba) { const sp = SHIBA_SPOTS[Math.floor(Math.random() * SHIBA_SPOTS.length)]; shiba.fast = false; shiba.path = [new THREE.Vector3(...sp)]; window.__studioToast('🐕 Shiba geziyor...'); }
  else if (cmd === 'dog_run' && shiba) { shiba.fast = true; shiba.path = [new THREE.Vector3(3.15, 0, 2.75)]; window.__studioToast('⚡ Shiba akvaryuma koşuyor!'); }
  else if (cmd === 'dog_eat' && shiba) { shiba.path = []; shiba.wait = 5.0; playClip(shiba.acts, shiba.cur, 'Eating'); window.__studioToast('🦴 Mama yiyor!'); }
  else if (cmd === 'break_all') {
    breakAllMode = !breakAllMode;
    const bb = document.getElementById('break-btn');
    if (bb) bb.textContent = breakAllMode ? '💻 Masaya Dön' : '☕ Mola Zamanı';
    empObjs.forEach((e, idx) => {
      if (breakAllMode) {
        const spot = BREAK_SPOTS[idx % BREAK_SPOTS.length];
        e.path = buildWalkRoute(e.id, true, spot);
        e.targetRot = spot.rotY; e.breakLabel = spot.label; e.state = 'toBreak'; e.timer = 60;
      } else {
        e.path = buildWalkRoute(e.id, false, null);
        e.targetRot = e.spec.seatRot; e.state = 'toHome'; e.timer = 60 + idx * 18;
      }
    });
    window.__studioToast(breakAllMode ? '☕ Ekip mola saatine geçti!' : '💻 Ekip masalara dönüyor!');
  }
  else if (cmd === 'party') {
    partyMode = !partyMode;
    partyTimer = partyMode ? 12.0 : 0;
    const pb = document.getElementById('party-btn');
    if (pb) pb.textContent = partyMode ? '⏹ Dansı Durdur' : '🕺 Ekip Dansı';
    window.__studioToast(partyMode ? '🕺 Ekip dansı (12 sn)!' : '💼 Dans bitti, işe dönüş!');
  }
  else if (cmd === 'rgb') {
    rgbMood = (rgbMood + 1) % RGB_PALETTES.length;
    const pal = RGB_PALETTES[rgbMood];
    rgbLights.forEach((l, i) => l.color.set(pal[i % pal.length]));
    plinthRim.material.color.set(pal[3]);
    window.__studioToast(rgbMood === 0 ? '🟣 Mor Stüdyo RGB' : rgbMood === 1 ? '💖 Sıcak Neon RGB' : '💎 Cyberpunk Mavi');
  }
  else if (cmd === 'night') {
    nightMode = !nightMode;
    keyLight.intensity = nightMode ? 1.85 : 0.96;
    hemiLight.intensity = nightMode ? 1.15 : 0.68;
    scene.background.set(nightMode ? '#211c2c' : '#120d21');
    window.__studioToast(nightMode ? '☀️ Aydınlık stüdyo ışığı' : '🌙 Gece Lemur ışığı');
  }
};

// ================= MAIN ANIMATION LOOP (30 FPS CAP + 4 Hz SHADOWS = QUIET FANS!) =================
const tmpV = new THREE.Vector3();
const clock = new THREE.Clock();
let lastT = 0, lastOled = 0, lastFrameMs = 0, lastShadowT = 0;

function animate(nowMs = 0) {
  requestAnimationFrame(animate);
  if (document.hidden) return; // Pause completely when tab is in background!
  // Cap at ~30 FPS (~32ms) so GPU/CPU fans stay quiet on laptops & 120Hz displays!
  if (nowMs - lastFrameMs < 32) return;
  lastFrameMs = nowMs;
  const t = clock.getElapsedTime();
  const dt = Math.min(0.08, Math.max(0.001, t - lastT));
  lastT = t;
  // Refresh shadows at 4 Hz instead of every single frame (huge GPU savings!)
  if (t - lastShadowT > 0.25) { lastShadowT = t; renderer.shadowMap.needsUpdate = true; }

  // Update 3D Printer live animation!
  if (printer.doorPivot) {
    const targetAng = printer.doorOpen ? 1.85 : 0.0;
    printer.doorPivot.rotation.y += (targetAng - printer.doorPivot.rotation.y) * Math.min(1, dt * 6);
  }
  if (printer.innerLight) printer.innerLight.intensity = printer.lightOn ? 2.6 : 0.0;
  if (printer.state === 'printing') {
    printer.progress = (printer.progress + dt * 0.032) % 1.0;
    if (printer.headGroup) {
      printer.headGroup.position.x = Math.sin(t * 7.5) * 0.055;
      printer.headGroup.position.z = Math.cos(t * 5.2) * 0.045;
      printer.headGroup.position.y = 0.56 + 0.14 + printer.progress * 0.13;
    }
    printer.spools.forEach(s => { s.rotation.x += dt * 0.45; });
    if (t - lastOled > 0.35) { lastOled = t; updatePrinterUI(); }
  }
  if (printer.models) {
    const sc = Math.max(0.02, printer.progress);
    Object.entries(printer.models).forEach(([k, obj]) => {
      obj.visible = printer.item === k && printer.progress > 0.01;
      if (obj.visible) obj.scale.y = sc;
    });
  }

  // Auto-stop party dance after timer expires so agents never get stuck dancing!
  if (partyMode) {
    partyTimer -= dt;
    if (partyTimer <= 0) {
      partyMode = false;
      const pb = document.getElementById('party-btn');
      if (pb) pb.textContent = '🕺 Ekip Dansı';
      window.__studioToast('💼 Dans bitti, ekip işe döndü!');
    }
  }

  // Update motion-captured employees — CALM SEATED TYPING + REAL DOORWAY WALKING TO KITCHEN / ACTIVITY!
  for (const e of empObjs) {
    const isBusy = !!window.__studioBusy && window.__studioActiveAgent === e.id;
    if (isBusy && e.state !== 'home' && e.state !== 'toHome') {
      e.path = buildWalkRoute(e.id, false, null);
      e.targetRot = e.spec.seatRot; e.state = 'toHome';
    }
    let seated = false;
    if (partyMode) {
      playEmpClip(e, 'Dance_Loop');
    } else if (e.path.length > 0) {
      const goal = e.path[0];
      const dx = goal.x - e.m.position.x, dz = goal.z - e.m.position.z;
      const dist = Math.hypot(dx, dz);
      const sp = isBusy ? 1.75 : 0.96;
      if (dist < 0.09) {
        e.m.position.x = goal.x; e.m.position.z = goal.z; e.path.shift();
        if (!e.path.length) {
          e.state = e.state === 'toHome' ? 'home' : 'break';
          // Stay focused at desk 75–120s; breaks last 18–26s (never restless!)
          e.timer = e.state === 'home' ? (75 + Math.random() * 45) : (breakAllMode ? 60 : (18 + Math.random() * 8));
        }
      } else {
        e.m.position.x += (dx / dist) * sp * dt; e.m.position.z += (dz / dist) * sp * dt;
        const desired = Math.atan2(dx, dz);
        let d = desired - e.m.rotation.y;
        while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        e.m.rotation.y += d * Math.min(1, dt * 8);
      }
      playEmpClip(e, e.mixActs?.Walk ? 'Walk' : 'Walk_Formal_Loop');
    } else {
      let d = e.targetRot - e.m.rotation.y;
      while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      e.m.rotation.y += d * Math.min(1, dt * 6);
      e.timer -= dt;
      if (!isBusy && !breakAllMode && e.timer <= 0) {
        if (e.state === 'home') {
          // Only allow AT MOST 1 agent on break at a time during normal work hours!
          const anyoneOut = empObjs.some(o => o !== e && o.state !== 'home');
          if (!anyoneOut) {
            const spot = BREAK_SPOTS[Math.floor(Math.random() * BREAK_SPOTS.length)];
            e.path = buildWalkRoute(e.id, true, spot);
            e.targetRot = spot.rotY; e.breakLabel = spot.label; e.state = 'toBreak';
          } else {
            e.timer = 25 + Math.random() * 20;
          }
        } else {
          e.path = buildWalkRoute(e.id, false, null);
          e.targetRot = e.spec.seatRot; e.state = 'toHome';
        }
      }
      if (e.state === 'home') {
        seated = true;
        playEmpClip(e, isBusy ? (e.mixActs?.Typing ? 'Typing' : 'Sitting_Talking_Loop') : (e.mixActs?.Typing ? 'Typing' : (e.mixActs?.SittingIdle ? 'SittingIdle' : 'Sitting_Idle_Loop')));
      } else {
        playEmpClip(e, 'Idle_Talking_Loop');
      }
    }
    if (e.activeSys === 'mix' && e.mixMixer) e.mixMixer.update(dt * (isBusy ? 1.25 : 0.92));
    else e.mixer.update(dt * (isBusy ? 1.15 : 0.80));
    retargetStep(e, seated, t);
    e.ring.position.set(e.m.position.x, 0.015, e.m.position.z);
    e.ring.material.opacity = isBusy ? (0.55 + 0.4 * Math.sin(t * 6)) : 0.34;
    e.ring.scale.setScalar(isBusy ? (1.1 + 0.14 * Math.sin(t * 5)) : 1.0);
    const pn = pinNodes[e.id];
    if (pn) {
      pn.vec.set(e.m.position.x, seated ? 1.56 : 1.72, e.m.position.z);
      pn.el.classList.toggle('working', seated && !isBusy);
      const psEl = document.getElementById('ps-' + e.id);
      if (psEl) psEl.textContent = partyMode ? 'kutlama!' : isBusy ? 'çalışıyor...' : e.path.length ? 'yürüyor' : e.state === 'break' ? e.breakLabel : 'yazıyor';
    }
  }

  // Handoff orbs
  for (let i = handoffOrbs.length - 1; i >= 0; i--) {
    const o = handoffOrbs[i]; o.p += dt * 1.15;
    if (o.p >= 1) { scene.remove(o.orb); handoffOrbs.splice(i, 1); continue; }
    o.orb.position.lerpVectors(o.from, o.to, o.p); o.orb.position.y += Math.sin(o.p * Math.PI) * 1.1;
  }

  // Pets + Aquarium bubbles + Swimming fish
  for (const mx of petMixers) mx.update(dt);
  if (shiba) updateShiba(dt);
  for (const f of fishList) {
    f.ang += dt * f.spd * (fishBoost > 0 ? 2.2 : 1.0);
    f.m.position.x = Math.cos(f.ang) * f.rx;
    f.m.position.z = Math.sin(f.ang) * f.rz;
    f.m.position.y = f.cy + Math.sin(f.ang * 2.1 + f.off) * 0.06;
    const nx = Math.cos(f.ang + 0.08) * f.rx, nz = Math.sin(f.ang + 0.08) * f.rz;
    f.m.rotation.y = Math.atan2(nx - f.m.position.x, nz - f.m.position.z);
  }
  for (const b of bubbles) {
    b.m.position.y += b.sp * dt;
    if (b.m.position.y > 1.48) b.m.position.y = 0.80;
  }
  if (fishBoost > 0) fishBoost -= dt;

  // Camera smooth lerp
  if (flyGoal) {
    camera.position.lerp(flyGoal.pos, 0.08);
    controls.target.lerp(flyGoal.target, 0.08);
    if (camera.position.distanceTo(flyGoal.pos) < 0.06 && controls.target.distanceTo(flyGoal.target) < 0.06) flyGoal = null;
  }
  controls.update();
  renderer.render(scene, camera);

  // Project floating pins (auto-hide distant room agent pins when zoomed tightly onto hero props!)
  const w = window.innerWidth, h = window.innerHeight;
  const activeCam = document.querySelector('.cam-btn.active')?.dataset?.cam || 'overview';
  const focusProp = activeCam === 'tv' || activeCam === 'printer' || activeCam === 'aquarium' || activeCam === 'kitchen' || activeCam === 'activity';
  for (const z of ZONES) {
    const pn = pinNodes[z.id];
    const hideOther = focusProp && z.id !== activeCam;
    tmpV.copy(pn.vec).project(camera);
    const vis = !hideOther && tmpV.z > -1 && tmpV.z < 1;
    const disp = vis ? 'flex' : 'none';
    if (pn.lastDisp !== disp) { pn.el.style.display = disp; pn.lastDisp = disp; }
    if (vis) {
      const lx = Math.round((tmpV.x * 0.5 + 0.5) * w);
      const ty = Math.round((-tmpV.y * 0.5 + 0.5) * h);
      if (pn.lastX !== lx || pn.lastY !== ty) {
        pn.el.style.left = lx + 'px';
        pn.el.style.top = ty + 'px';
        pn.lastX = lx; pn.lastY = ty;
      }
    }
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
window.__paintTV = paintTV;
window.__spawnHandoffOrb = spawnHandoffOrb;
animate();
initScene().catch(err => {
  console.error(err);
  const el = document.getElementById('ld-txt');
  if (el) el.textContent = 'Sahne hatası: ' + (err?.message || err);
});
