import * as THREE from 'three';
import { createArsenal } from './weapons/index.js';

// 準星與射擊輸入：左鍵射擊／投擲（湯普生可按住連發）、右鍵換彈、1–8／滾輪切換武器、
// Shift／滑鼠中鍵按住開巴雷特瞄準鏡
export function createShooter({ canvas, camera, hud, game, audio, projectiles }) {
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const shotNdc = new THREE.Vector2();
  const arsenal = createArsenal({ camera, audio, hud });

  // 瞄準鏡：aim 為「未放大時」畫面上的瞄準點（NDC），開鏡後滑鼠以較低靈敏度微調
  const scope = { k: 0, held: false, aim: new THREE.Vector2(), mouse: new THREE.Vector2(), view: new THREE.Vector2() };
  const SCOPE_SENS = 0.5;

  const setNdc = (x, y) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  };

  window.addEventListener('pointermove', (e) => {
    hud.moveCrosshair(e.clientX, e.clientY);
    setNdc(e.clientX, e.clientY);
  });

  canvas.addEventListener('pointerdown', (e) => {
    hud.moveCrosshair(e.clientX, e.clientY);
    setNdc(e.clientX, e.clientY);
    if (e.pointerType === 'mouse' && e.button === 2) { arsenal.reload(); return; }
    if (e.pointerType === 'mouse' && e.button === 1) { e.preventDefault(); scope.held = true; return; }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    audio.unlock();
    canvas.setPointerCapture?.(e.pointerId);
    arsenal.trigger(true);
  });
  const release = (e) => {
    if (e?.button === 1) { scope.held = false; return; }
    arsenal.trigger(false);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  window.addEventListener('blur', () => { arsenal.trigger(false); scope.held = false; });
  canvas.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); }); // 避免中鍵自動捲動
  window.addEventListener('keyup', (e) => { if (e.key === 'Shift') scope.held = false; });
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    arsenal.cycle(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' || e.code === 'Escape') game.togglePause();
    if (e.code === 'KeyM') hud.setMuted(audio.toggleMute());
    if (e.code === 'KeyR') arsenal.reload();
    if (e.key === 'Shift') scope.held = true;
    const n = Number(e.key);
    if (n >= 1 && n <= 8) arsenal.select(n - 1);
  });

  // HUD 上的武器按鈕與彈藥欄（手機用）
  hud.onSelectWeapon((i) => arsenal.select(i));
  hud.onReload(() => arsenal.reload());

  const canFire = () => !game.paused && !['title', 'over'].includes(game.state);
  const onFire = (weapon, from) => {
    // 開鏡時子彈從鏡心（畫面中央）射出
    if (scope.k > 0.6) shotNdc.set(0, 0); else shotNdc.copy(ndc);
    if (weapon.spread) {
      shotNdc.x += (Math.random() - 0.5) * weapon.spread * 2;
      shotNdc.y += (Math.random() - 0.5) * weapon.spread * 2;
    }
    raycaster.setFromCamera(shotNdc, camera);
    if (weapon.projectile) {
      projectiles.spawn(weapon, from, raycaster.ray);
      return;
    }
    hud.muzzleFlash(weapon);
    game.shoot(raycaster.ray, weapon);
  };

  return {
    arsenal,
    reset() { arsenal.refill(); projectiles.clear(); },
    scope,
    // 回傳鏡頭後座力（0~1）
    update(dt) {
      const want = scope.held && !!arsenal.weapon.scope && !arsenal.busy && canFire();
      if (want && scope.k === 0) { scope.aim.copy(ndc); scope.mouse.copy(ndc); }
      if (want) {
        scope.aim.x = THREE.MathUtils.clamp(scope.aim.x + (ndc.x - scope.mouse.x) * SCOPE_SENS, -0.95, 0.95);
        scope.aim.y = THREE.MathUtils.clamp(scope.aim.y + (ndc.y - scope.mouse.y) * SCOPE_SENS, -0.6, 0.95);
        scope.mouse.copy(ndc);
      }
      const prev = scope.k;
      scope.k = THREE.MathUtils.clamp(scope.k + (want ? dt : -dt) / 0.18, 0, 1);
      if (prev === 0 && scope.k > 0) audio.mech('scope');
      // 呼吸造成的鏡內晃動
      const t = performance.now() / 1000;
      scope.view.set(scope.aim.x + Math.sin(t * 0.9) * 0.004, scope.aim.y + Math.sin(t * 1.3) * 0.003);
      arsenal.setScope(scope.k);
      hud.setScope(scope.k, arsenal.weapon.scope);
      return arsenal.update(dt, scope.k > 0.6 ? scope.view : ndc, canFire, onFire);
    },
  };
}
