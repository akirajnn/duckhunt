import * as THREE from 'three';
import { createArsenal } from './weapons/index.js';

// 準星與射擊輸入：左鍵射擊／投擲（湯普生可按住連發）、右鍵換彈、1–8／滾輪切換武器
export function createShooter({ canvas, camera, hud, game, audio, projectiles }) {
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const shotNdc = new THREE.Vector2();
  const arsenal = createArsenal({ camera, audio, hud });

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
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    audio.unlock();
    canvas.setPointerCapture?.(e.pointerId);
    arsenal.trigger(true);
  });
  const release = () => arsenal.trigger(false);
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    arsenal.cycle(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' || e.code === 'Escape') game.togglePause();
    if (e.code === 'KeyM') hud.setMuted(audio.toggleMute());
    if (e.code === 'KeyR') arsenal.reload();
    const n = Number(e.key);
    if (n >= 1 && n <= 8) arsenal.select(n - 1);
  });

  // HUD 上的武器按鈕與彈藥欄（手機用）
  hud.onSelectWeapon((i) => arsenal.select(i));
  hud.onReload(() => arsenal.reload());

  const canFire = () => !game.paused && !['title', 'over'].includes(game.state);
  const onFire = (weapon, from) => {
    shotNdc.copy(ndc);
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
    // 回傳鏡頭後座力（0~1）
    update(dt) {
      return arsenal.update(dt, ndc, canFire, onFire);
    },
  };
}
