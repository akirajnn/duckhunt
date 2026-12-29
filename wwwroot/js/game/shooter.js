import * as THREE from 'three';

// 準星與射擊輸入：滑鼠或觸控，透過 Raycaster 轉成世界射線
export function createShooter({ canvas, camera, hud, game, audio }) {
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let recoil = 0;

  const toNdc = (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };

  window.addEventListener('pointermove', (e) => hud.moveCrosshair(e.clientX, e.clientY));

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    hud.moveCrosshair(e.clientX, e.clientY);
    toNdc(e);
    raycaster.setFromCamera(ndc, camera);
    if (game.state === 'wave' && !game.paused && game.shots > 0) recoil = 1;
    game.shoot(raycaster.ray);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' || e.code === 'Escape') game.togglePause();
    if (e.code === 'KeyM') hud.setMuted(audio.toggleMute());
  });

  return {
    // 回傳後座力（0~1），由主迴圈套用到鏡頭
    update(dt) {
      recoil = Math.max(recoil - dt * 6, 0);
      return recoil;
    },
  };
}
