import * as THREE from 'three';
import {
  MAT, box, cyl, marker, triggerGuard, shotShell, muzzleFlash, seg, ease, bump,
} from './common.js';
import { anchor, gripR, gripL, underL } from './hands.js';

// 每個 build 回傳：
//   group / flashes / eject / muzzleFor(shotIndex)
//   animate(s)：依狀態擺動零件；s = { reloadK, sinceShot, shotCount, ammo, dt }
//   hands(s)：回傳 { right: [錨點A, 錨點B?, t], left: [...] | null }

/* ---------------- 1. 雙管獵槍 ---------------- */
export function buildDouble() {
  const group = new THREE.Group();
  const stock = box(0.06, 0.085, 0.34, MAT.wood, 0, -0.06, 0.2);
  stock.rotation.x = -0.14;
  const grip = box(0.05, 0.07, 0.1, MAT.woodDark, 0, -0.035, 0.05);
  grip.rotation.x = 0.35;
  const receiver = box(0.07, 0.07, 0.13, MAT.steel, 0, -0.005, -0.03);
  group.add(stock, grip, receiver, triggerGuard(0, -0.045, 0, 0.022));

  // 槍管組以鉸鏈為軸，可折開退殼
  const barrels = new THREE.Group();
  barrels.position.set(0, -0.025, -0.09);
  for (const x of [-0.021, 0.021]) barrels.add(cyl(0.019, 0.019, 0.62, 10, MAT.blued, x, 0.04, -0.31));
  barrels.add(box(0.012, 0.01, 0.6, MAT.metal, 0, 0.064, -0.31));
  barrels.add(box(0.068, 0.04, 0.24, MAT.wood, 0, 0.008, -0.15));
  barrels.add(box(0.008, 0.012, 0.008, MAT.brass, 0, 0.074, -0.6));
  const muzzles = [marker(barrels, 0.021, 0.04, -0.63), marker(barrels, -0.021, 0.04, -0.63)];
  const flashes = muzzles.map((m) => muzzleFlash(m));
  const shells = new THREE.Group();
  for (const x of [-0.021, 0.021]) { const s = shotShell(); s.position.set(x, 0.04, 0); shells.add(s); }
  shells.visible = false;
  barrels.add(shells);
  const eject = marker(barrels, 0, 0.04, 0.02);
  group.add(barrels);

  const A = {
    grip: gripR(group, 0.03, -0.035, 0.085),
    fore: underL(barrels, -0.02, -0.035, -0.17),
    shells: anchor(shells, 0, -0.03, 0.03, 0.2, 0, Math.PI, 0.55, [-0.4, 0]),
  };

  return {
    group, flashes, eject,
    muzzleFor: (shot) => shot % 2,
    animate(s) {
      const k = s.reloadK;
      barrels.rotation.x = k < 0 ? 0 : -0.62 * bump(k, 0.05, 0.2, 0.84, 0.92);
      shells.visible = k >= 0.3 && k < 0.95;
      const ins = ease(seg(k, 0.4, 0.74));
      shells.position.set(0, -0.06 * (1 - ins), 0.2 * (1 - ins) - 0.03);
    },
    hands(s) {
      const k = s.reloadK;
      // 左手：扶護木 → 去拿彈殼塞進槍管 → 回護木把槍管闔上
      if (k < 0) return { right: [A.grip], left: [A.fore] };
      if (k < 0.3) return { right: [A.grip], left: [A.fore, A.shells, ease(seg(k, 0.2, 0.3))] };
      if (k < 0.76) return { right: [A.grip], left: [A.shells] };
      return { right: [A.grip], left: [A.shells, A.fore, ease(seg(k, 0.76, 0.86))] };
    },
  };
}

/* ---------------- 2. 左輪手槍 ---------------- */
export function buildRevolver() {
  const group = new THREE.Group();
  const grip = box(0.036, 0.11, 0.05, MAT.wood, 0, -0.075, 0.035);
  grip.rotation.x = 0.38;
  const frame = box(0.03, 0.05, 0.12, MAT.steel, 0, -0.008, -0.02);
  const top = box(0.022, 0.014, 0.1, MAT.steel, 0, 0.028, -0.04);
  const barrel = cyl(0.012, 0.012, 0.17, 8, MAT.steel, 0, 0.016, -0.17);
  const rib = box(0.01, 0.012, 0.17, MAT.steel, 0, 0.03, -0.17);
  const sight = box(0.004, 0.012, 0.01, MAT.black, 0, 0.04, -0.245);
  const hammer = new THREE.Group();
  hammer.position.set(0, 0.02, 0.04);
  hammer.add(box(0.01, 0.03, 0.012, MAT.blued, 0, 0.012, 0.006));
  group.add(grip, frame, top, barrel, rib, sight, hammer, triggerGuard(0, -0.035, 0.005, 0.018));

  // 彈巢掛在擺臂上，換彈時向左甩出
  const crane = new THREE.Group();
  crane.position.set(-0.016, -0.014, -0.045);
  const cylinder = cyl(0.026, 0.026, 0.05, 6, MAT.blued, 0.016, 0.03, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    cylinder.add(cyl(0.006, 0.006, 0.052, 6, MAT.black, Math.cos(a) * 0.016, Math.sin(a) * 0.016, 0));
  }
  crane.add(cylinder);
  const eject = marker(crane, 0.016, 0.03, 0.03);
  group.add(crane);
  const muzzle = marker(group, 0, 0.016, -0.26);
  const flashes = [muzzleFlash(muzzle, 0.8)];

  const A = {
    grip: gripR(group, 0.026, -0.06, 0.065, -0.3),
    support: gripL(group, -0.03, -0.075, 0.06, -0.3),
    cyl: anchor(crane, 0.01, -0.02, 0.015, 0, -0.5, Math.PI, 0.45, [-0.5, 0]),
  };

  let angle = 0;
  return {
    group, flashes, eject,
    muzzleFor: () => 0,
    animate(s) {
      const k = s.reloadK;
      crane.rotation.z = k < 0 ? 0 : 1.15 * bump(k, 0.05, 0.2, 0.82, 0.93);
      const target = s.shotCount * (Math.PI / 3) + (k < 0 ? 0 : ease(seg(k, 0.36, 0.8)) * Math.PI * 4);
      angle += (target - angle) * Math.min(s.dt * 18, 1);
      cylinder.rotation.z = angle;
      hammer.rotation.x = s.sinceShot < 0.04 ? 0.2 : -0.45 * seg(s.sinceShot, 0.05, 0.2);
    },
    hands(s) {
      const k = s.reloadK;
      // 左手：托住右手 → 推出彈巢並撥轉 → 推回
      if (k < 0) return { right: [A.grip], left: [A.support] };
      if (k < 0.2) return { right: [A.grip], left: [A.support, A.cyl, ease(seg(k, 0.02, 0.18))] };
      if (k < 0.86) return { right: [A.grip], left: [A.cyl] };
      return { right: [A.grip], left: [A.cyl, A.support, ease(seg(k, 0.88, 1))] };
    },
  };
}

/* ---------------- 3. 泵動式霰彈槍 ---------------- */
export function buildShotgun() {
  const group = new THREE.Group();
  const stock = box(0.058, 0.085, 0.3, MAT.wood, 0, -0.06, 0.2);
  stock.rotation.x = -0.12;
  const grip = box(0.048, 0.07, 0.08, MAT.wood, 0, -0.035, 0.06);
  grip.rotation.x = 0.35;
  const receiver = box(0.06, 0.075, 0.2, MAT.blued, 0, -0.002, -0.05);
  const port = box(0.002, 0.03, 0.06, MAT.black, 0.031, 0.01, -0.06);
  const barrel = cyl(0.016, 0.016, 0.6, 10, MAT.blued, 0, 0.018, -0.45);
  const tube = cyl(0.014, 0.014, 0.45, 8, MAT.metal, 0, -0.022, -0.37);
  const bead = box(0.006, 0.008, 0.006, MAT.brass, 0, 0.038, -0.74);
  group.add(stock, grip, receiver, port, barrel, tube, bead, triggerGuard(0, -0.04, 0));

  const pump = new THREE.Group();
  pump.position.set(0, -0.022, -0.3);
  for (let i = 0; i < 5; i++) pump.add(box(0.06, 0.004, 0.008, MAT.woodDark, 0, -0.024, -0.06 + i * 0.03));
  pump.add(box(0.058, 0.045, 0.16, MAT.wood));
  group.add(pump);

  const loading = shotShell();
  loading.visible = false;
  group.add(loading);

  const muzzle = marker(group, 0, 0.018, -0.76);
  const eject = marker(group, 0.034, 0.01, -0.06);
  const flashes = [muzzleFlash(muzzle)];

  const A = {
    grip: gripR(group, 0.03, -0.035, 0.09),
    pump: underL(pump, -0.02, -0.04, 0.0),
    shell: anchor(loading, 0, -0.03, 0.035, 0.3, 0, Math.PI, 0.6, [-0.4, 0]),
  };

  return {
    group, flashes, eject,
    muzzleFor: () => 0,
    animate(s) {
      pump.position.z = -0.3 + 0.11 * bump(s.sinceShot, 0.16, 0.32, 0.38, 0.54);
      const k = s.reloadK;
      loading.visible = k >= 0 && k < 0.7;
      const ins = ease(seg(k, 0.1, 0.62));
      loading.position.set(0, -0.15 + 0.11 * ins, 0.04 - 0.09 * ins);
      loading.rotation.x = -0.5 * (1 - ins);
    },
    hands(s) {
      const k = s.reloadK;
      // 左手跟著泵動護木；換彈時一發一發把彈殼推進裝填口
      if (k < 0) return { right: [A.grip], left: [A.pump] };
      if (k < 0.65) return { right: [A.grip], left: [A.shell] };
      return { right: [A.grip], left: [A.shell, A.pump, ease(seg(k, 0.65, 0.9)) * 0.6] };
    },
  };
}

/* ---------------- 4. 湯普生衝鋒槍 ---------------- */
export function buildThompson() {
  const group = new THREE.Group();
  group.add(
    box(0.055, 0.065, 0.3, MAT.blued, 0, 0, -0.06),
    box(0.03, 0.012, 0.26, MAT.steel, 0, 0.037, -0.06),
    box(0.02, 0.02, 0.01, MAT.blued, 0, 0.05, 0.06),
    cyl(0.013, 0.013, 0.3, 8, MAT.blued, 0, 0.012, -0.36),
    box(0.03, 0.034, 0.05, MAT.blued, 0, 0.012, -0.52),
    box(0.004, 0.016, 0.008, MAT.black, 0, 0.035, -0.52),
  );
  for (let i = 0; i < 9; i++) group.add(cyl(0.022, 0.022, 0.006, 8, MAT.blued, 0, 0.012, -0.24 - i * 0.014));
  const foregrip = box(0.036, 0.1, 0.05, MAT.wood, 0, -0.07, -0.26);
  foregrip.rotation.x = -0.18;
  const pistol = box(0.036, 0.1, 0.05, MAT.wood, 0, -0.07, 0.05);
  pistol.rotation.x = 0.32;
  const stock = box(0.05, 0.075, 0.26, MAT.wood, 0, -0.03, 0.22);
  stock.rotation.x = -0.1;
  group.add(foregrip, pistol, stock, triggerGuard(0, -0.038, -0.01));

  const mag = box(0.028, 0.17, 0.042, MAT.metal, 0, -0.11, -0.13);
  mag.rotation.x = 0.06;
  const bolt = box(0.012, 0.014, 0.014, MAT.steel, 0, 0.05, -0.02);
  group.add(mag, bolt);

  const muzzle = marker(group, 0, 0.012, -0.55);
  const eject = marker(group, 0.03, 0.02, -0.04);
  const flashes = [muzzleFlash(muzzle, 0.8)];

  const A = {
    grip: gripR(group, 0.026, -0.06, 0.085, -0.3),
    fore: gripL(group, -0.026, -0.075, -0.22, 0.1),
    mag: anchor(mag, -0.026, -0.04, 0, 0, 0, Math.PI / 2, 0.8, [0, 0.9]),
    bolt: anchor(bolt, -0.01, 0.02, 0.05, 0.3, 0, Math.PI, 0.5, [-0.6, 0]),
  };

  return {
    group, flashes, eject,
    muzzleFor: () => 0,
    animate(s) {
      const k = s.reloadK;
      if (k < 0) { mag.position.y = -0.11; mag.visible = true; } else if (k < 0.34) {
        mag.position.y = -0.11 - 0.32 * ease(seg(k, 0.12, 0.3));
        mag.visible = k < 0.3;
      } else {
        mag.position.y = -0.11 - 0.3 * (1 - ease(seg(k, 0.38, 0.62)));
        mag.visible = true;
      }
      const cycle = s.sinceShot < 0.07 ? 1 - s.sinceShot / 0.07 : 0;
      bolt.position.z = -0.02 + 0.03 * cycle + (k < 0 ? 0 : 0.06 * bump(k, 0.7, 0.78, 0.84, 0.88));
    },
    hands(s) {
      const k = s.reloadK;
      // 左手：前握把 → 抓住彈匣往下抽 → 拿新彈匣推上 → 拉槍機 → 回前握把
      if (k < 0) return { right: [A.grip], left: [A.fore] };
      if (k < 0.12) return { right: [A.grip], left: [A.fore, A.mag, ease(k / 0.12)] };
      if (k < 0.64) return { right: [A.grip], left: [A.mag] };
      if (k < 0.7) return { right: [A.grip], left: [A.mag, A.bolt, ease(seg(k, 0.64, 0.7))] };
      if (k < 0.88) return { right: [A.grip], left: [A.bolt] };
      return { right: [A.grip], left: [A.bolt, A.fore, ease(seg(k, 0.88, 1))] };
    },
  };
}

/* ---------------- 5. 巴雷特反器材步槍 ---------------- */
export function buildBarrett() {
  const group = new THREE.Group();
  const upper = box(0.06, 0.06, 0.5, MAT.tan, 0, 0.01, -0.12);
  const lower = box(0.055, 0.05, 0.3, MAT.tan, 0, -0.035, -0.02);
  const barrel = cyl(0.017, 0.019, 0.42, 10, MAT.blued, 0, 0.012, -0.58);
  const brake = box(0.06, 0.04, 0.09, MAT.blued, 0, 0.012, -0.82);
  for (const z of [-0.8, -0.835]) brake.add(box(0.064, 0.012, 0.012, MAT.black, 0, 0, z + 0.82));
  const stock = box(0.05, 0.08, 0.26, MAT.tan, 0, -0.02, 0.26);
  const pad = box(0.055, 0.1, 0.03, MAT.black, 0, -0.03, 0.4);
  const cheek = box(0.04, 0.03, 0.14, MAT.black, 0, 0.035, 0.24);
  const grip = box(0.038, 0.1, 0.05, MAT.black, 0, -0.08, 0.1);
  grip.rotation.x = 0.3;
  // 瞄準鏡
  const scope = new THREE.Group();
  scope.position.set(0, 0.075, -0.05);
  scope.add(
    cyl(0.02, 0.02, 0.24, 10, MAT.black),
    cyl(0.028, 0.02, 0.06, 10, MAT.black, 0, 0, -0.14),
    cyl(0.026, 0.02, 0.05, 10, MAT.black, 0, 0, 0.13),
    box(0.012, 0.04, 0.02, MAT.black, 0, -0.03, -0.06),
    box(0.012, 0.04, 0.02, MAT.black, 0, -0.03, 0.06),
    box(0.018, 0.018, 0.018, MAT.black, 0.022, 0.004, 0),
  );
  // 收折的腳架
  const bipod = new THREE.Group();
  bipod.position.set(0, -0.015, -0.38);
  for (const x of [-0.014, 0.014]) bipod.add(cyl(0.005, 0.005, 0.2, 5, MAT.blued, x, -0.012, -0.1));
  const handle = box(0.03, 0.012, 0.012, MAT.steel, 0.038, 0.02, -0.08);
  group.add(upper, lower, barrel, brake, stock, pad, cheek, grip, scope, bipod, handle, triggerGuard(0, -0.06, 0.06));

  const mag = box(0.03, 0.09, 0.075, MAT.blued, 0, -0.1, -0.06);
  group.add(mag);

  const muzzle = marker(group, 0, 0.012, -0.88);
  const eject = marker(group, 0.034, 0.02, -0.06);
  const flashes = [muzzleFlash(muzzle, 1.6)];

  const A = {
    grip: gripR(group, 0.028, -0.065, 0.13, -0.25),
    fore: underL(group, -0.022, -0.035, -0.3),
    mag: anchor(mag, -0.026, -0.02, 0, 0, 0, Math.PI / 2, 0.8, [0, 0.9]),
    handle: anchor(handle, 0.0, -0.03, 0.04, 0.2, -0.6, Math.PI, 0.6, [-0.6, 0]),
  };

  return {
    group, flashes, eject,
    muzzleFor: () => 0,
    animate(s) {
      const k = s.reloadK;
      if (k < 0) { mag.position.y = -0.1; mag.visible = true; } else if (k < 0.36) {
        mag.position.y = -0.1 - 0.3 * ease(seg(k, 0.12, 0.32));
        mag.visible = k < 0.32;
      } else {
        mag.position.y = -0.1 - 0.28 * (1 - ease(seg(k, 0.4, 0.62)));
        mag.visible = true;
      }
      // 槍機後座、換彈時拉拉柄
      const cycle = s.sinceShot < 0.12 ? 1 - s.sinceShot / 0.12 : 0;
      handle.position.z = -0.08 + 0.05 * cycle + (k < 0 ? 0 : 0.12 * bump(k, 0.72, 0.8, 0.86, 0.9));
    },
    hands(s) {
      const k = s.reloadK;
      if (k < 0) return { right: [A.grip], left: [A.fore] };
      if (k < 0.12) return { right: [A.grip], left: [A.fore, A.mag, ease(k / 0.12)] };
      if (k < 0.64) return { right: [A.grip], left: [A.mag] };
      if (k < 0.72) return { right: [A.grip], left: [A.mag, A.handle, ease(seg(k, 0.64, 0.72))] };
      if (k < 0.9) return { right: [A.grip], left: [A.handle] };
      return { right: [A.grip], left: [A.handle, A.fore, ease(seg(k, 0.9, 1))] };
    },
  };
}
