import * as THREE from 'three';

// 第一人稱武器：low-poly 槍枝模型掛在鏡頭上，槍口跟著準星轉向，
// 每把槍有自己的彈匣、射速、命中範圍、分數倍率與換彈動畫。

// 槍在鏡頭前常背光，加一點自發光避免整把變成黑影
const lambert = (color) => new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color).multiplyScalar(0.28), flatShading: true, fog: false });
const phong = (color, shininess = 40) =>
  new THREE.MeshPhongMaterial({ color, emissive: new THREE.Color(color).multiplyScalar(0.35), specular: 0x8a8f99, shininess, flatShading: true, fog: false });

const MAT = {
  wood: lambert(0x7a4626),
  woodDark: lambert(0x4e2c18),
  metal: phong(0x34373d),
  blued: phong(0x1f232b, 60),
  steel: phong(0x6a6e76, 70),
  brass: phong(0xc9a043, 80),
  red: lambert(0xa82a1e),
  black: lambert(0x121212),
};

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

// 沿 z 軸的圓柱（top 在 +z 端）
function cyl(rTop, rBottom, len, seg, mat, x = 0, y = 0, z = 0) {
  const g = new THREE.CylinderGeometry(rTop, rBottom, len, seg).rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  return m;
}

function marker(parent, x, y, z) {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}

// 霰彈殼：紅色塑膠殼身 + 黃銅底
function shotShell() {
  const g = new THREE.Group();
  g.add(cyl(0.017, 0.017, 0.055, 8, MAT.red, 0, 0, -0.008));
  g.add(cyl(0.0185, 0.0185, 0.014, 8, MAT.brass, 0, 0, 0.026));
  return g;
}

function cartridge(scale = 1) {
  const g = new THREE.Group();
  g.add(cyl(0.006 * scale, 0.006 * scale, 0.022 * scale, 6, MAT.brass));
  g.add(cyl(0.001, 0.005 * scale, 0.01 * scale, 6, MAT.brass, 0, 0, -0.016 * scale));
  return g;
}

function muzzleFlash(parent) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffc46b, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const g = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 5).rotateX(-Math.PI / 2).translate(0, 0, -0.08), mat);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), mat);
  star.scale.set(1.4, 1.4, 0.5);
  g.add(cone, star);
  g.visible = false;
  parent.add(g);
  return g;
}

const seg = (t, a, b) => THREE.MathUtils.clamp((t - a) / (b - a), 0, 1);
const ease = (t) => t * t * (3 - 2 * t);

/* ---------------- 1. 雙管獵槍 ---------------- */
function buildDouble() {
  const group = new THREE.Group();
  const stock = box(0.06, 0.085, 0.34, MAT.wood, 0, -0.06, 0.2);
  stock.rotation.x = -0.14;
  const grip = box(0.05, 0.07, 0.1, MAT.woodDark, 0, -0.035, 0.05);
  grip.rotation.x = 0.35;
  const receiver = box(0.07, 0.07, 0.13, MAT.steel, 0, -0.005, -0.03);
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 4, 10, Math.PI), MAT.blued);
  guard.rotation.set(0, Math.PI / 2, Math.PI);
  guard.position.set(0, -0.045, 0.0);
  group.add(stock, grip, receiver, guard);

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

  return {
    group, flashes, eject,
    muzzleFor: (shot) => shot % 2,
    animate(s) {
      const k = s.reloadK;
      const open = k < 0 ? 0 : ease(seg(k, 0.05, 0.2)) - ease(seg(k, 0.84, 0.92));
      barrels.rotation.x = -0.62 * open;
      shells.visible = k >= 0.36 && k < 0.95;
      const ins = ease(seg(k, 0.4, 0.74));
      shells.position.set(0, -0.02 * (1 - ins), 0.16 * (1 - ins) - 0.03);
    },
  };
}

/* ---------------- 2. 左輪手槍 ---------------- */
function buildRevolver() {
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
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.003, 4, 10, Math.PI), MAT.steel);
  guard.rotation.set(0, Math.PI / 2, Math.PI);
  guard.position.set(0, -0.035, 0.005);
  group.add(grip, frame, top, barrel, rib, sight, hammer, guard);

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
  const flashes = [muzzleFlash(muzzle)];

  let angle = 0;
  return {
    group, flashes, eject,
    muzzleFor: () => 0,
    animate(s) {
      const k = s.reloadK;
      const out = k < 0 ? 0 : ease(seg(k, 0.05, 0.2)) - ease(seg(k, 0.82, 0.93));
      crane.rotation.z = 1.15 * out;
      const target = s.shotCount * (Math.PI / 3) + (k < 0 ? 0 : ease(seg(k, 0.36, 0.8)) * Math.PI * 4);
      angle += (target - angle) * Math.min(s.dt * 18, 1);
      cylinder.rotation.z = angle;
      hammer.rotation.x = s.sinceShot < 0.04 ? 0.2 : -0.45 * seg(s.sinceShot, 0.05, 0.2);
    },
  };
}

/* ---------------- 3. 泵動式霰彈槍 ---------------- */
function buildShotgun() {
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
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 4, 10, Math.PI), MAT.blued);
  guard.rotation.set(0, Math.PI / 2, Math.PI);
  guard.position.set(0, -0.04, 0.0);
  group.add(stock, grip, receiver, port, barrel, tube, bead, guard);

  const pump = new THREE.Group();
  pump.position.set(0, -0.022, -0.3);
  const fore = box(0.058, 0.045, 0.16, MAT.wood);
  for (let i = 0; i < 5; i++) pump.add(box(0.06, 0.004, 0.008, MAT.woodDark, 0, -0.024, -0.06 + i * 0.03));
  pump.add(fore);
  group.add(pump);

  const loading = shotShell();
  loading.visible = false;
  group.add(loading);

  const muzzle = marker(group, 0, 0.018, -0.76);
  const eject = marker(group, 0.034, 0.01, -0.06);
  const flashes = [muzzleFlash(muzzle)];
  return {
    group, flashes, eject,
    muzzleFor: () => 0,
    animate(s) {
      const ss = s.sinceShot;
      const p = ease(seg(ss, 0.16, 0.32)) - ease(seg(ss, 0.38, 0.54));
      pump.position.z = -0.3 + 0.11 * p;
      const k = s.reloadK;
      loading.visible = k >= 0 && k < 0.7;
      const ins = ease(seg(k, 0.1, 0.62));
      loading.position.set(0, -0.15 + 0.11 * ins, 0.04 - 0.09 * ins);
      loading.rotation.x = -0.5 * (1 - ins);
    },
  };
}

/* ---------------- 4. 湯普生衝鋒槍 ---------------- */
function buildThompson() {
  const group = new THREE.Group();
  const receiver = box(0.055, 0.065, 0.3, MAT.blued, 0, 0, -0.06);
  const topRail = box(0.03, 0.012, 0.26, MAT.steel, 0, 0.037, -0.06);
  const rearSight = box(0.02, 0.02, 0.01, MAT.blued, 0, 0.05, 0.06);
  const barrel = cyl(0.013, 0.013, 0.3, 8, MAT.blued, 0, 0.012, -0.36);
  const comp = box(0.03, 0.034, 0.05, MAT.blued, 0, 0.012, -0.52);
  const frontSight = box(0.004, 0.016, 0.008, MAT.black, 0, 0.035, -0.52);
  group.add(receiver, topRail, rearSight, barrel, comp, frontSight);
  for (let i = 0; i < 9; i++) group.add(cyl(0.022, 0.022, 0.006, 8, MAT.blued, 0, 0.012, -0.24 - i * 0.014));
  const foregrip = box(0.036, 0.1, 0.05, MAT.wood, 0, -0.07, -0.26);
  foregrip.rotation.x = -0.18;
  const pistol = box(0.036, 0.1, 0.05, MAT.wood, 0, -0.07, 0.05);
  pistol.rotation.x = 0.32;
  const stock = box(0.05, 0.075, 0.26, MAT.wood, 0, -0.03, 0.22);
  stock.rotation.x = -0.1;
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 4, 10, Math.PI), MAT.blued);
  guard.rotation.set(0, Math.PI / 2, Math.PI);
  guard.position.set(0, -0.038, -0.01);
  group.add(foregrip, pistol, stock, guard);

  const mag = box(0.028, 0.17, 0.042, MAT.metal, 0, -0.11, -0.13);
  mag.rotation.x = 0.06;
  const bolt = box(0.012, 0.014, 0.014, MAT.steel, 0, 0.05, -0.02);
  group.add(mag, bolt);

  const muzzle = marker(group, 0, 0.012, -0.55);
  const eject = marker(group, 0.03, 0.02, -0.04);
  const flashes = [muzzleFlash(muzzle)];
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
      const pull = k < 0 ? 0 : ease(seg(k, 0.7, 0.78)) - ease(seg(k, 0.84, 0.88));
      bolt.position.z = -0.02 + 0.03 * cycle + 0.06 * pull;
    },
  };
}

export const WEAPONS = [
  {
    id: 'double', name: '雙管獵槍', short: '雙管', build: buildDouble,
    capacity: 2, auto: false, cooldown: 0.2, hitRadius: 2.3, spread: 0, scoreMult: 1,
    reloadTime: 1.5, pos: [0.27, -0.26, -0.72], kickBack: 0.09, kickRot: 0.32, camKick: 1, reloadRoll: -0.35,
    ammoStyle: 'shell',
    reloadEvents: [{ at: 0.12, sound: 'open' }, { at: 0.26, eject: 2, casing: 'shell' }, { at: 0.72, sound: 'shell' }, { at: 0.9, sound: 'close' }],
  },
  {
    id: 'revolver', name: '左輪手槍', short: '左輪', build: buildRevolver,
    capacity: 6, auto: false, cooldown: 0.3, hitRadius: 1.35, spread: 0, scoreMult: 1.5,
    reloadTime: 2.0, pos: [0.2, -0.19, -0.5], kickBack: 0.05, kickRot: 0.55, camKick: 0.5, reloadRoll: 0.55,
    ammoStyle: 'bullet',
    reloadEvents: [{ at: 0.14, sound: 'open' }, { at: 0.26, eject: 6, casing: 'bullet' }, { at: 0.4, sound: 'spin' }, { at: 0.9, sound: 'close' }],
  },
  {
    id: 'shotgun', name: '霰彈槍', short: '霰彈', build: buildShotgun,
    capacity: 5, auto: false, cooldown: 0.75, hitRadius: 2.1, spread: 0, scoreMult: 0.8,
    reloadTime: 0.45, perShell: true, pos: [0.27, -0.26, -0.72], kickBack: 0.1, kickRot: 0.3, camKick: 1, reloadRoll: -0.5,
    ammoStyle: 'shell',
    fireEvents: [{ at: 0.18, sound: 'pump' }, { at: 0.3, eject: 1, casing: 'shell' }],
    reloadEvents: [{ at: 0.55, sound: 'shell' }],
  },
  {
    id: 'thompson', name: '湯普生衝鋒槍', short: '湯普生', build: buildThompson,
    capacity: 30, auto: true, cooldown: 0.085, hitRadius: 1.15, spread: 0.014, scoreMult: 0.5,
    reloadTime: 2.2, pos: [0.25, -0.24, -0.66], kickBack: 0.025, kickRot: 0.07, camKick: 0.25, reloadRoll: 0.45,
    ammoStyle: 'bar',
    fireEvents: [{ at: 0.01, eject: 1, casing: 'bullet' }],
    reloadEvents: [{ at: 0.14, sound: 'magout' }, { at: 0.6, sound: 'magin' }, { at: 0.76, sound: 'bolt' }],
  },
];

const UP = new THREE.Vector3(0, 1, 0);
const tmpV = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();

export function createArsenal({ camera, audio, hud }) {
  const root = new THREE.Group();
  camera.add(root);
  const holder = new THREE.Group();
  root.add(holder);
  const light = new THREE.PointLight(0xffb060, 0, 4, 2);
  root.add(light);

  const models = WEAPONS.map((w) => {
    const m = w.build();
    m.group.visible = false;
    m.group.traverse((o) => { o.frustumCulled = false; });
    holder.add(m.group);
    return m;
  });
  const ammo = WEAPONS.map((w) => w.capacity);
  let cur = 0;
  models[cur].group.visible = true;

  let cooldown = 0;
  let sinceShot = 9;
  let shotCount = 0;
  let reload = null; // { t, dur }
  let swap = null; // { t, to, swapped }
  let tilt = 0;
  let kick = 0;
  let flashT = 0;
  let queued = 0; // 半自動武器的按鍵緩衝時間
  let held = false;
  const casings = [];
  const pose = { pos: new THREE.Vector3(), q: new THREE.Quaternion() };
  holder.position.set(...WEAPONS[cur].pos);

  const weapon = () => WEAPONS[cur];
  const syncHud = () => hud.setAmmo(weapon(), ammo[cur], !!reload);

  function spawnCasing(m, kind) {
    const mesh = kind === 'shell' ? shotShell() : cartridge(1.2);
    m.eject.getWorldPosition(tmpV);
    root.worldToLocal(tmpV);
    mesh.position.copy(tmpV);
    root.add(mesh);
    casings.push({
      mesh, life: 0.9,
      vel: new THREE.Vector3(0.5 + Math.random() * 0.5, 0.7 + Math.random() * 0.5, 0.25 + Math.random() * 0.3),
      spin: new THREE.Vector3(Math.random() * 15, Math.random() * 15, Math.random() * 15),
    });
  }

  function runEvents(events, prev, now, m) {
    for (const e of events || []) {
      if (prev < e.at && now >= e.at) {
        if (e.sound) audio.mech(e.sound);
        if (e.eject) for (let i = 0; i < e.eject; i++) spawnCasing(m, e.casing);
      }
    }
  }

  function select(i) {
    if (i === cur && !swap) return;
    if (swap && swap.to === i) return;
    if (i < 0 || i >= WEAPONS.length) return;
    reload = null;
    swap = { t: 0, to: i, swapped: false };
    audio.mech('swap');
    hud.setWeapon(WEAPONS, i);
  }

  function startReload() {
    const w = weapon();
    if (reload || swap || ammo[cur] >= w.capacity) return;
    reload = { t: 0, dur: w.reloadTime };
    hud.ammoHint('');
    syncHud();
  }

  function fire(canFire, onFire) {
    const w = weapon();
    if (!canFire() || swap || cooldown > 0) return false;
    if (reload) {
      // 霰彈槍可中斷一發一發的裝填
      if (w.perShell && ammo[cur] > 0) { reload = null; } else return false;
    }
    if (ammo[cur] <= 0) {
      audio.mech('dry');
      hud.ammoHint('按右鍵換彈');
      cooldown = 0.25;
      queued = 0;
      return false;
    }
    ammo[cur]--;
    cooldown = w.cooldown;
    sinceShot = 0;
    shotCount++;
    kick = 1;
    flashT = 0.05;
    const m = models[cur];
    const f = m.flashes[m.muzzleFor(w.capacity - ammo[cur] - 1)];
    m.flashes.forEach((fl) => { fl.visible = fl === f; });
    f.rotation.z = Math.random() * Math.PI;
    f.scale.setScalar(0.8 + Math.random() * 0.5);
    f.getWorldPosition(tmpV);
    root.worldToLocal(light.position.copy(tmpV));
    light.intensity = 3;
    audio.gunshot(w.id);
    if (ammo[cur] === 0) hud.ammoHint('按右鍵換彈');
    syncHud();
    onFire(w);
    return true;
  }

  hud.setWeapon(WEAPONS, cur);
  syncHud();

  return {
    root,
    get weapon() { return weapon(); },
    select,
    cycle(dir) { select(((swap ? swap.to : cur) + dir + WEAPONS.length) % WEAPONS.length); },
    reload: startReload,
    refill() {
      WEAPONS.forEach((w, i) => { ammo[i] = w.capacity; });
      reload = null;
      hud.ammoHint('');
      syncHud();
    },
    trigger(down) {
      held = down;
      if (down) queued = 0.3;
    },
    // ndc：準星位置；canFire()：遊戲是否可射擊；onFire(weapon)：實際射擊
    update(dt, ndc, canFire, onFire) {
      const w = weapon();
      const m = models[cur];
      cooldown = Math.max(cooldown - dt, 0);
      const prevSince = sinceShot;
      sinceShot += dt;
      runEvents(w.fireEvents, prevSince, sinceShot, m);

      // 連發武器按住持續射擊；快速點一下也至少擊發一發
      if (queued > 0 || (w.auto && held)) {
        if (fire(canFire, onFire)) queued = 0;
      }
      queued = Math.max(queued - dt, 0);

      // 換彈進度
      let reloadK = -1;
      if (reload) {
        const prev = reload.t / reload.dur;
        reload.t += dt;
        reloadK = Math.min(reload.t / reload.dur, 1);
        runEvents(w.reloadEvents, prev, reloadK, m);
        if (reloadK >= 1) {
          if (w.perShell) {
            ammo[cur]++;
            if (ammo[cur] < w.capacity) reload.t = 0;
            else { reload = null; audio.mech('pump'); }
          } else {
            ammo[cur] = w.capacity;
            reload = null;
          }
          hud.ammoHint('');
          syncHud();
        }
      }

      // 切換武器：先放下再舉起
      let drop = 0;
      if (swap) {
        swap.t += dt;
        if (!swap.swapped && swap.t >= 0.18) {
          models[cur].group.visible = false;
          cur = swap.to;
          models[cur].group.visible = true;
          swap.swapped = true;
          cooldown = 0;
          hud.ammoHint(ammo[cur] === 0 ? '按右鍵換彈' : '');
          syncHud();
        }
        drop = swap.t < 0.18 ? ease(swap.t / 0.18) : 1 - ease(Math.min((swap.t - 0.18) / 0.2, 1));
        if (swap.t >= 0.38) swap = null;
      }

      const ww = weapon();
      const mm = models[cur];
      mm.animate({ reloadK, sinceShot, shotCount, dt });

      // 槍口對準準星方向
      const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const aim = tmpV.set(ndc.x * tanY * camera.aspect, ndc.y * tanY, -1).multiplyScalar(30);
      tilt += ((reload ? 1 : 0) - tilt) * Math.min(dt * 10, 1);
      kick *= Math.exp(-dt * (ww.auto ? 22 : 9));
      const t = performance.now() / 1000;
      pose.pos.set(...ww.pos);
      pose.pos.x += ndc.x * 0.08 + Math.sin(t * 1.1) * 0.003 - tilt * 0.04;
      pose.pos.y += ndc.y * 0.05 + Math.sin(t * 2.2) * 0.003 - tilt * 0.03 - drop * 0.35;
      pose.pos.z += kick * ww.kickBack;
      tmpM.lookAt(pose.pos, aim, UP);
      pose.q.setFromRotationMatrix(tmpM);
      tmpE.set(kick * ww.kickRot + (ww.auto ? (Math.random() - 0.5) * kick * 0.04 : 0), 0, ww.reloadRoll * tilt + drop * 0.6);
      pose.q.multiply(tmpQ.setFromEuler(tmpE));
      const follow = 1 - Math.exp(-dt * 18);
      holder.position.lerp(pose.pos, swap ? 1 : follow);
      holder.quaternion.slerp(pose.q, follow);

      // 槍口火光
      flashT -= dt;
      if (flashT <= 0) { mm.flashes.forEach((f) => { f.visible = false; }); }
      light.intensity = Math.max(light.intensity - dt * 40, 0);

      // 彈殼拋飛
      for (let i = casings.length - 1; i >= 0; i--) {
        const c = casings[i];
        c.life -= dt;
        c.vel.y -= 4 * dt;
        c.mesh.position.addScaledVector(c.vel, dt);
        c.mesh.rotation.x += c.spin.x * dt;
        c.mesh.rotation.y += c.spin.y * dt;
        if (c.life <= 0) { root.remove(c.mesh); casings.splice(i, 1); }
      }

      return kick * ww.camKick;
    },
  };
}
