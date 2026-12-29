import * as THREE from 'three';
import { MAT, box, cyl, marker, seg, ease, bump } from './common.js';
import { anchor } from './hands.js';

// 投擲武器：右手拿著、左手拿著剩下的，丟出後手往下拿下一個

/* ---------- 物件模型（同時用於手持與飛行中） ---------- */
export function kunaiMesh() {
  const g = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.11, 4).rotateX(-Math.PI / 2).translate(0, 0, -0.055), MAT.steel);
  blade.scale.x = 0.4;
  const guard = box(0.012, 0.03, 0.01, MAT.blued, 0, 0, 0.004);
  const handle = cyl(0.0065, 0.0065, 0.07, 6, MAT.cord, 0, 0, 0.044);
  for (let i = 0; i < 4; i++) handle.add(cyl(0.0072, 0.0072, 0.004, 6, MAT.black, 0, 0, -0.025 + i * 0.016));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0035, 4, 10), MAT.blued);
  ring.rotation.y = Math.PI / 2;
  ring.position.z = 0.09;
  g.add(blade, guard, handle, ring);
  return g;
}

export function shurikenMesh() {
  const shape = new THREE.Shape();
  const pts = 4;
  for (let i = 0; i < pts * 2; i++) {
    const a = (i / (pts * 2)) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? 0.05 : 0.014;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.007, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
  geo.translate(0, 0, -0.002);
  return new THREE.Mesh(geo, MAT.bright);
}

export function stoneMesh(seed = 1) {
  const geo = new THREE.DodecahedronGeometry(0.042, 0);
  const p = geo.attributes.position;
  const seen = new Map();
  let s = seed * 9301;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s / 2147483647) - 0.5; };
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    if (!seen.has(key)) seen.set(key, [rnd() * 0.016, rnd() * 0.016, rnd() * 0.016]);
    const d = seen.get(key);
    p.setXYZ(i, p.getX(i) + d[0], p.getY(i) * 0.8 + d[1], p.getZ(i) + d[2]);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, seed % 2 ? MAT.stone : MAT.stoneDark);
}

/* ---------- 共用的投擲動作 ---------- */
function throwRig({ item, holdPose, itemOffset, itemRot, stack }) {
  const group = new THREE.Group();
  const arm = new THREE.Group();
  group.add(arm);
  const hold = anchor(arm, 0, 0, 0, ...holdPose.rot, holdPose.curl, holdPose.bend);
  item.position.set(...itemOffset);
  item.rotation.set(...itemRot);
  hold.add(item);
  const release = marker(item, 0, 0, 0);

  let left = null;
  let stackItems = [];
  let stackArm = null;
  if (stack) {
    stackArm = new THREE.Group();
    group.add(stackArm);
    left = anchor(stackArm, ...stack.pos, ...stack.rot, stack.curl, stack.bend);
    stackItems = stack.items.map((m, i) => {
      stack.place(m, i);
      left.add(m);
      return m;
    });
  }

  return {
    group, arm, hold, left, release, stackItems, stackArm,
    animate(s, cooldown, maxStack) {
      const ss = s.sinceShot;
      const k = s.reloadK;
      // 出手：手往前甩，物件離手
      const swing = bump(ss, 0, 0.05, 0.1, 0.3);
      // 再拿下一個：手往下伸出畫面再回來
      const fetch = ss < cooldown ? bump(ss, 0.12, 0.22, cooldown * 0.55, cooldown) : 0;
      const reach = k < 0 ? 0 : bump(k, 0, 0.3, 0.6, 1);
      const drop = Math.max(fetch, reach);
      arm.position.set(-0.03 * swing, -0.32 * drop + 0.05 * swing, -0.12 * swing);
      arm.rotation.set(-0.3 * swing - 0.4 * drop, 0, 0);
      item.visible = s.ammo > 0 && (k < 0 ? ss > cooldown * 0.6 || ss > 3 : k > 0.5);
      if (stackArm) {
        const sd = k < 0 ? 0 : bump(k, 0.08, 0.35, 0.55, 0.9);
        stackArm.position.y = -0.3 * sd;
        const shown = k > 0.6 ? maxStack : Math.min(Math.max(s.ammo - 1, 0), maxStack);
        stackItems.forEach((m, i) => { m.visible = i < shown; });
      }
    },
  };
}

/* ---------------- 6. 忍者苦無 ---------------- */
export function buildKunai() {
  const rig = throwRig({
    item: kunaiMesh(),
    // 手背朝上、手指往左包住握柄，苦無刀尖朝前
    holdPose: { rot: [0, Math.PI / 2, 0], curl: 0.95, bend: [0.7, -0.5] },
    itemOffset: [0.045, -0.022, -0.035],
    itemRot: [0, -Math.PI / 2, 0.75, 'ZYX'], // 刀尖朝前並微微上揚，從後方才看得到刀身
    stack: {
      pos: [-0.3, 0.02, 0.0], rot: [0, -Math.PI / 2, 0], curl: 0.95, bend: [0.7, 0.5],
      items: [kunaiMesh(), kunaiMesh(), kunaiMesh(), kunaiMesh()],
      place: (m, i) => { m.position.set(-0.045, -0.022, -0.035); m.rotation.set(0, Math.PI / 2 + (i - 1.5) * 0.18, -0.75 - i * 0.12, 'ZYX'); },
    },
  });
  return {
    group: rig.group, flashes: [], eject: null, release: rig.release,
    muzzleFor: () => -1,
    animate(s) { rig.animate(s, 0.4, 4); },
    hands() { return { right: [rig.hold], left: [rig.left] }; },
  };
}

/* ---------------- 7. 忍者十字飛鏢 ---------------- */
export function buildShuriken() {
  const rig = throwRig({
    item: shurikenMesh(),
    // 拇指與食指捏住飛鏢
    holdPose: { rot: [-0.2, 0.3, -0.5], curl: 0.45, bend: [0.8, 0] },
    itemOffset: [-0.012, 0.004, -0.078],
    itemRot: [0.3, 0, 0.3],
    stack: {
      pos: [-0.3, 0.02, 0.0], rot: [-0.2, -0.3, 0.5], curl: 0.5, bend: [0.8, 0],
      items: [shurikenMesh(), shurikenMesh(), shurikenMesh(), shurikenMesh()],
      place: (m, i) => { m.position.set(0.012, 0.004 + i * 0.002, -0.078 + i * 0.006); m.rotation.set(0.3, 0, -0.3 + i * 0.35); },
    },
  });
  return {
    group: rig.group, flashes: [], eject: null, release: rig.release,
    muzzleFor: () => -1,
    animate(s) { rig.animate(s, 0.25, 4); },
    hands() { return { right: [rig.hold], left: [rig.left] }; },
  };
}

/* ---------------- 8. 石頭 ---------------- */
export function buildStone() {
  const rig = throwRig({
    item: stoneMesh(3),
    // 掌心朝上托著石頭
    holdPose: { rot: [0.1, -0.5, Math.PI], curl: 0.55, bend: [-0.7, 0] },
    itemOffset: [0, -0.045, -0.045],
    itemRot: [0.4, 0.2, 0],
  });
  return {
    group: rig.group, flashes: [], eject: null, release: rig.release,
    muzzleFor: () => -1,
    animate(s) { rig.animate(s, 0.55, 0); },
    hands() { return { right: [rig.hold], left: null }; },
  };
}
