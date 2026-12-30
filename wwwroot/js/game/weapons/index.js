import * as THREE from 'three';
import { shotShell, cartridge, ease } from './common.js';
import { buildDouble, buildRevolver, buildShotgun, buildThompson, buildBarrett } from './guns.js';
import { buildKunai, buildShuriken, buildStone } from './throwables.js';
import { createHand, placeHand } from './hands.js';
import { t } from '../../i18n.js';

// 第一人稱武器：low-poly 模型與雙手掛在鏡頭上，槍口跟著準星轉向，
// 每把武器有自己的彈量、射速、命中範圍、分數倍率與換彈動畫。
// projectile：投擲物（有飛行時間與重力），其餘為即時命中；pierce：可貫穿多隻鴨。

export const WEAPONS = [
  {
    id: 'double', name: t('double.name'), short: t('double.short'), build: buildDouble,
    capacity: 2, auto: false, cooldown: 0.2, hitRadius: 2.3, spread: 0, scoreMult: 1,
    reloadTime: 1.6, pos: [0.27, -0.26, -0.72], kickBack: 0.09, kickRot: 0.32, camKick: 1, reloadRoll: -0.35,
    ammoStyle: 'shell',
    reloadEvents: [{ at: 0.12, sound: 'open' }, { at: 0.26, eject: 2, casing: 'shell' }, { at: 0.72, sound: 'shell' }, { at: 0.9, sound: 'close' }],
  },
  {
    id: 'revolver', name: t('revolver.name'), short: t('revolver.short'), build: buildRevolver,
    capacity: 6, auto: false, cooldown: 0.3, hitRadius: 1.35, spread: 0, scoreMult: 1.5,
    reloadTime: 2.0, pos: [0.18, -0.15, -0.5], kickBack: 0.05, kickRot: 0.55, camKick: 0.5, reloadRoll: 0.55,
    ammoStyle: 'bullet',
    reloadEvents: [{ at: 0.14, sound: 'open' }, { at: 0.26, eject: 6, casing: 'bullet' }, { at: 0.4, sound: 'spin' }, { at: 0.9, sound: 'close' }],
  },
  {
    id: 'shotgun', name: t('shotgun.name'), short: t('shotgun.short'), build: buildShotgun,
    capacity: 5, auto: false, cooldown: 0.75, hitRadius: 2.1, spread: 0, scoreMult: 0.8,
    reloadTime: 0.45, perShell: true, pos: [0.27, -0.26, -0.72], kickBack: 0.1, kickRot: 0.3, camKick: 1, reloadRoll: -0.5,
    ammoStyle: 'shell',
    fireEvents: [{ at: 0.18, sound: 'pump' }, { at: 0.3, eject: 1, casing: 'shell' }],
    reloadEvents: [{ at: 0.55, sound: 'shell' }],
  },
  {
    id: 'thompson', name: t('thompson.name'), short: t('thompson.short'), build: buildThompson,
    capacity: 30, auto: true, cooldown: 0.085, hitRadius: 1.15, spread: 0.014, scoreMult: 0.5,
    reloadTime: 2.2, pos: [0.25, -0.24, -0.66], kickBack: 0.025, kickRot: 0.07, camKick: 0.25, reloadRoll: 0.45,
    ammoStyle: 'bar',
    fireEvents: [{ at: 0.01, eject: 1, casing: 'bullet' }],
    reloadEvents: [{ at: 0.14, sound: 'magout' }, { at: 0.6, sound: 'magin' }, { at: 0.76, sound: 'bolt' }],
  },
  {
    id: 'barrett', name: t('barrett.name'), short: t('barrett.short'), build: buildBarrett,
    capacity: 10, auto: false, cooldown: 0.7, hitRadius: 1.0, spread: 0, scoreMult: 1.2, pierce: true, scope: 4,
    reloadTime: 2.6, pos: [0.27, -0.25, -0.78], kickBack: 0.16, kickRot: 0.45, camKick: 2.2, reloadRoll: 0.4,
    ammoStyle: 'bullet',
    fireEvents: [{ at: 0.25, eject: 1, casing: 'bullet' }],
    reloadEvents: [{ at: 0.14, sound: 'magout' }, { at: 0.6, sound: 'magin' }, { at: 0.8, sound: 'bolt' }],
  },
  {
    id: 'kunai', name: t('kunai.name'), short: t('kunai.short'), build: buildKunai,
    capacity: 5, auto: false, cooldown: 0.4, hitRadius: 1.7, spread: 0, scoreMult: 2,
    projectile: { kind: 'kunai', speed: 85, gravity: 4 },
    reloadTime: 1.2, pos: [0.17, -0.12, -0.52], kickBack: 0, kickRot: 0, camKick: 0.15, reloadRoll: 0,
    ammoStyle: 'kunai',
    reloadEvents: [{ at: 0.45, sound: 'draw' }],
  },
  {
    id: 'shuriken', name: t('shuriken.name'), short: t('shuriken.short'), build: buildShuriken,
    capacity: 8, auto: false, cooldown: 0.25, hitRadius: 1.8, spread: 0, scoreMult: 1.8,
    projectile: { kind: 'shuriken', speed: 80, gravity: 3 },
    reloadTime: 1.0, pos: [0.17, -0.12, -0.52], kickBack: 0, kickRot: 0, camKick: 0.1, reloadRoll: 0,
    ammoStyle: 'shuriken',
    reloadEvents: [{ at: 0.45, sound: 'draw' }],
  },
  {
    id: 'stone', name: t('stone.name'), short: t('stone.short'), build: buildStone,
    capacity: 3, auto: false, cooldown: 0.55, hitRadius: 2.2, spread: 0, scoreMult: 3,
    projectile: { kind: 'stone', speed: 52, gravity: 14 },
    reloadTime: 0.9, pos: [0.17, -0.13, -0.52], kickBack: 0, kickRot: 0, camKick: 0.2, reloadRoll: 0,
    ammoStyle: 'stone',
    reloadEvents: [{ at: 0.4, sound: 'pickup' }],
  },
];

const UP = new THREE.Vector3(0, 1, 0);
const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpV3 = new THREE.Vector3();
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

  const rightHand = createHand('right');
  const leftHand = createHand('left');
  const attachHands = () => {
    models[cur].group.add(rightHand.root, leftHand.root);
  };
  attachHands();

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
  let scopeK = 0; // 瞄準鏡開啟程度 0~1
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
    if (w.projectile && sinceShot < w.cooldown) return; // 手還在甩出去的途中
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
      hud.ammoHint(t('hud.reloadHint'));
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
    if (f) {
      m.flashes.forEach((fl) => { fl.visible = fl === f; });
      f.rotation.z = Math.random() * Math.PI;
      f.scale.setScalar((0.8 + Math.random() * 0.5) * (w.id === 'barrett' ? 1.6 : 1));
      f.getWorldPosition(tmpV);
      root.worldToLocal(light.position.copy(tmpV));
      light.intensity = w.id === 'barrett' ? 6 : 3;
    }
    let from = null;
    if (w.projectile) {
      from = new THREE.Vector3();
      m.release.getWorldPosition(from);
      audio.whoosh(w.projectile.kind);
    } else {
      audio.gunshot(w.id);
    }
    if (ammo[cur] === 0) hud.ammoHint(t('hud.reloadHint'));
    syncHud();
    onFire(w, from);
    return true;
  }

  hud.setWeapon(WEAPONS, cur);
  syncHud();

  return {
    root,
    get weapon() { return weapon(); },
    get busy() { return !!reload || !!swap; },
    setScope(k) { scopeK = k; },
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
          attachHands();
          swap.swapped = true;
          cooldown = 0;
          hud.ammoHint(ammo[cur] === 0 ? t('hud.reloadHint') : '');
          syncHud();
        }
        drop = swap.t < 0.18 ? ease(swap.t / 0.18) : 1 - ease(Math.min((swap.t - 0.18) / 0.2, 1));
        if (swap.t >= 0.38) swap = null;
      }

      const ww = weapon();
      const mm = models[cur];
      mm.animate({ reloadK, sinceShot, shotCount, ammo: ammo[cur], dt });
      // 雙手跟著錨點走
      const hp = mm.hands({ reloadK, sinceShot, ammo: ammo[cur] });
      placeHand(rightHand, mm.group, ...hp.right);
      leftHand.root.visible = !!hp.left;
      if (hp.left) placeHand(leftHand, mm.group, ...hp.left);

      // 槍口對準準星方向
      const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const aim = tmpV.set(ndc.x * tanY * camera.aspect, ndc.y * tanY, -1).multiplyScalar(30);
      tilt += ((reload ? 1 : 0) - tilt) * Math.min(dt * 10, 1);
      kick *= Math.exp(-dt * (ww.auto ? 22 : 9));
      const time = performance.now() / 1000;
      pose.pos.set(...ww.pos);
      pose.pos.x += ndc.x * 0.08 + Math.sin(time * 1.1) * 0.003 - tilt * 0.04;
      pose.pos.y += ndc.y * 0.05 + Math.sin(time * 2.2) * 0.003 - tilt * 0.03 - drop * 0.35;
      pose.pos.z += kick * ww.kickBack;
      // 開鏡：槍舉到畫面中央貼近眼睛，接著由瞄準鏡畫面取代
      if (scopeK > 0) {
        const ads = ease(Math.min(scopeK * 2, 1));
        pose.pos.lerp(tmpV2.set(0, -0.09, -0.32), ads);
        aim.lerp(tmpV3.set(0, -0.09, -30), ads);
      }
      holder.visible = scopeK < 0.55;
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
