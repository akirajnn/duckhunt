import * as THREE from 'three';
import { createArsenal } from './weapons/index.js';

// 準星與射擊輸入：左鍵射擊／投擲（湯普生可按住連發）、右鍵換彈、1–8／滾輪切換武器、
// Shift／滑鼠中鍵按住開巴雷特瞄準鏡
export function createShooter({ canvas, camera, hud, game, audio, projectiles }) {
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const shotNdc = new THREE.Vector2();
  const arsenal = createArsenal({ camera, audio, hud });

  // 瞄準鏡：aim 為「未放大時」畫面上的瞄準點（NDC）。
  // 開鏡時鎖定滑鼠（Pointer Lock），用移動量轉動視角，不受螢幕邊緣限制；
  // 瀏覽器不允許鎖定時，退回以游標位移、較低靈敏度微調。
  const scope = { k: 0, held: false, aim: new THREE.Vector2(), mouse: new THREE.Vector2(), view: new THREE.Vector2() };
  const SCOPE_SENS = 0.5;
  const lockDelta = new THREE.Vector2();
  const cursor = { x: innerWidth / 2, y: innerHeight / 2 }; // 鎖定時的虛擬游標位置（像素）
  const isLocked = () => document.pointerLockElement === canvas;
  const wantsLock = () => scope.held && !!arsenal.weapon.scope && canFire();

  function requestLock() {
    // 鎖定需要「近期的使用者手勢」（點擊、一般按鍵）；單按 Shift 不算
    if (isLocked() || !canvas.requestPointerLock || navigator.userActivation?.isActive === false) return;
    try {
      const p = canvas.requestPointerLock({ unadjustedMovement: true });
      p?.catch?.(() => canvas.requestPointerLock()?.catch?.(() => {}));
    } catch { /* 不支援時沿用游標位移 */ }
  }
  function releaseLock() {
    if (isLocked()) document.exitPointerLock();
  }
  function pressScope() {
    scope.held = true;
    if (arsenal.weapon.scope && canFire()) requestLock(); // 必須在使用者操作的事件中要求鎖定
  }
  function releaseScope() {
    scope.held = false;
    releaseLock();
  }
  document.addEventListener('pointerlockchange', () => {
    // 使用者按 Esc 讓瀏覽器解除鎖定時，一併退鏡
    if (!isLocked() && scope.held) scope.held = false;
  });

  const setNdc = (x, y) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  };

  window.addEventListener('pointermove', (e) => {
    if (isLocked()) {
      if (scope.k > 0) {
        lockDelta.x += e.movementX;
        lockDelta.y += e.movementY;
      } else {
        // 鎖定中但暫時退鏡（例如換彈），讓準星照常移動
        cursor.x = THREE.MathUtils.clamp(cursor.x + e.movementX, 0, innerWidth);
        cursor.y = THREE.MathUtils.clamp(cursor.y + e.movementY, 0, innerHeight);
        hud.moveCrosshair(cursor.x, cursor.y);
        setNdc(cursor.x, cursor.y);
      }
      return;
    }
    cursor.x = e.clientX;
    cursor.y = e.clientY;
    hud.moveCrosshair(e.clientX, e.clientY);
    setNdc(e.clientX, e.clientY);
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (!isLocked()) {
      hud.moveCrosshair(e.clientX, e.clientY);
      setNdc(e.clientX, e.clientY);
    }
    // Shift 不算使用者手勢，瀏覽器可能拒絕鎖定；開鏡中的任何點擊都會再嘗試鎖定一次
    if (scope.held && arsenal.weapon.scope && !isLocked()) requestLock();
    if (e.pointerType === 'mouse' && e.button === 2) { arsenal.reload(); return; }
    if (e.pointerType === 'mouse' && e.button === 1) { e.preventDefault(); pressScope(); return; }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    audio.unlock();
    if (!isLocked()) try { canvas.setPointerCapture?.(e.pointerId); } catch { /* 鎖定中無法捕捉，忽略 */ }
    arsenal.trigger(true);
  });
  const release = (e) => {
    if (e?.button === 1) { releaseScope(); return; }
    arsenal.trigger(false);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  window.addEventListener('blur', () => { arsenal.trigger(false); releaseScope(); });
  canvas.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); }); // 避免中鍵自動捲動
  window.addEventListener('keyup', (e) => { if (e.key === 'Shift') releaseScope(); });
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    arsenal.cycle(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' || e.code === 'Escape') game.togglePause();
    if (e.code === 'KeyM') hud.setMuted(audio.toggleMute());
    if (e.code === 'KeyR') arsenal.reload();
    if (e.key === 'Shift' && !e.repeat) pressScope();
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
      if (!wantsLock()) releaseLock(); // 切換到沒有瞄準鏡的武器、暫停或結束時解除鎖定
      const want = wantsLock() && !arsenal.busy;
      if (want && scope.k === 0) { scope.aim.copy(ndc); scope.mouse.copy(ndc); lockDelta.set(0, 0); }
      if (want) {
        if (isLocked()) {
          // 滑鼠移動 1px ≈ 鏡內畫面移動 1px：換算回未放大的 NDC 要除以倍率
          const mag = arsenal.weapon.scope;
          scope.aim.x += (lockDelta.x / innerWidth) * 2 / mag;
          scope.aim.y -= (lockDelta.y / innerHeight) * 2 / mag;
        } else {
          scope.aim.x += (ndc.x - scope.mouse.x) * SCOPE_SENS;
          scope.aim.y += (ndc.y - scope.mouse.y) * SCOPE_SENS;
        }
        scope.aim.x = THREE.MathUtils.clamp(scope.aim.x, -0.95, 0.95);
        scope.aim.y = THREE.MathUtils.clamp(scope.aim.y, -0.6, 0.95);
        scope.mouse.copy(ndc);
      }
      lockDelta.set(0, 0);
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
