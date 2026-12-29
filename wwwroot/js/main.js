import * as THREE from 'three';
import { WORLD } from './config.js';
import { createSky } from './scene/sky.js';
import { createTerrain } from './scene/terrain.js';
import { createLake } from './scene/lake.js';
import { createTrees } from './scene/trees.js';
import { createProps } from './scene/props.js';
import { createAtmosphere } from './scene/atmosphere.js';
import { createEffects } from './game/effects.js';
import { createAudio } from './game/audio.js';
import { createHud } from './game/hud.js';
import { createShooter } from './game/shooter.js';
import { createProjectiles } from './game/projectiles.js';
import { Game } from './game/state.js';

const canvas = document.getElementById('scene');
const lowQuality = new URLSearchParams(location.search).has('low');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowQuality, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowQuality ? 1 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = !lowQuality;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(WORLD.camera.fov, 1, 0.05, 2000);
scene.add(camera); // 第一人稱槍枝掛在鏡頭底下
const camBase = new THREE.Vector3(...WORLD.camera.pos);
const camTarget = new THREE.Vector3(...WORLD.camera.target);
camera.position.copy(camBase);
camera.lookAt(camTarget);

// 黃昏低角度陽光，從左側斜照，點亮對岸秋林
const sunDir = new THREE.Vector3(-0.85, 0.3, -0.45).normalize();

const sky = createSky(scene, sunDir);
createTerrain(scene);
const lake = createLake(scene);
const trees = createTrees(scene);
const props = createProps(scene);
const atmosphere = createAtmosphere(scene, sunDir);

const hud = createHud();
const audio = createAudio();
const effects = createEffects(scene);
const game = new Game({ scene, hud, audio, effects });
const projectiles = createProjectiles({ scene, game, effects, audio });
const shooter = createShooter({ canvas, camera, hud, game, audio, projectiles });

// ?photo：隱藏介面，只欣賞風景
if (new URLSearchParams(location.search).has('photo')) {
  hud.show(null);
  hud.el.hud.classList.remove('visible');
  hud.el.crosshair.hidden = true;
  shooter.arsenal.root.visible = false;
}

// ?debug：開放給自動化測試檢查狀態
if (new URLSearchParams(location.search).has('debug')) window.__game = { game, camera, shooter };

const startGame = () => { shooter.reset(); game.start(); };
document.getElementById('btn-start').addEventListener('click', startGame);
document.getElementById('btn-restart').addEventListener('click', startGame);
document.getElementById('btn-resume').addEventListener('click', () => game.togglePause());
document.getElementById('btn-mute').addEventListener('click', (e) => { e.stopPropagation(); hud.setMuted(audio.toggleMute()); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !game.paused && !['title', 'over'].includes(game.state)) game.togglePause();
});

// 未放大時的鏡頭，用來把瞄準鏡的瞄準點換算成方向
const baseCam = new THREE.PerspectiveCamera();
let baseFov = WORLD.camera.fov;
const scopeDir = new THREE.Vector3();
const scopeTarget = new THREE.Vector3();

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // 直式螢幕加大視角，確保湖面範圍都看得到
  baseFov = w / h < 1 ? 75 : WORLD.camera.fov;
  camera.fov = baseFov;
  camera.updateProjectionMatrix();
  // 窄螢幕縮小鴨子的水平活動範圍，避免飛出畫面
  const half = THREE.MathUtils.clamp(30 * Math.min(w / h / 1.6, 1), 10, 30);
  WORLD.flight.minX = -half;
  WORLD.flight.maxX = half;
}
window.addEventListener('resize', resize);
resize();

const timer = new THREE.Timer();
timer.connect(document);
let elapsed = 0;
const lookAt = new THREE.Vector3();

renderer.setAnimationLoop((now) => {
  timer.update(now);
  const dt = Math.min(timer.getDelta(), 0.05);
  elapsed += dt;

  sky.update(dt, elapsed);
  lake.update(dt, elapsed);
  trees.update(dt, elapsed);
  props.update(dt, elapsed);
  atmosphere.update(dt, elapsed);
  effects.update(dt);
  game.update(dt, elapsed);
  if (!game.paused) projectiles.update(dt);

  // 輕微呼吸晃動 + 開槍後座力
  const recoil = shooter.update(dt);
  camera.position.set(
    camBase.x + Math.sin(elapsed * 0.4) * 0.06,
    camBase.y + Math.sin(elapsed * 0.9) * 0.04,
    camBase.z + recoil * 0.25,
  );
  lookAt.copy(camTarget).add({ x: Math.sin(elapsed * 0.3) * 0.08, y: recoil * 0.9, z: 0 });

  // 瞄準鏡：視角轉向瞄準點，FOV 依倍率縮小
  const sc = shooter.scope;
  const zoom = sc.k * sc.k * (3 - 2 * sc.k);
  const mag = 1 + ((shooter.arsenal.weapon.scope || 4) - 1) * zoom;
  const fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(baseFov / 2)) / mag));
  if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (zoom > 0) {
    baseCam.fov = baseFov;
    baseCam.aspect = camera.aspect;
    baseCam.position.copy(camera.position);
    baseCam.lookAt(lookAt);
    baseCam.updateProjectionMatrix();
    baseCam.updateMatrixWorld();
    scopeDir.set(sc.view.x, sc.view.y, 0.5).unproject(baseCam).sub(baseCam.position).normalize();
    scopeTarget.copy(camera.position).addScaledVector(scopeDir, 40);
    scopeTarget.y += recoil * 0.9;
    lookAt.lerp(scopeTarget, zoom);
  }
  camera.lookAt(lookAt);

  renderer.render(scene, camera);
});
