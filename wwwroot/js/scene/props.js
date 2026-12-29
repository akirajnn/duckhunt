import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../config.js';
import { rng, jitter, paint, nonIndexed as ni, flatMat } from './util.js';
import { heightAt } from './terrain.js';

const vcMat = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const merged = (parts) => mergeGeometries(parts.map((p) => ni(p)));

// 沿 z 方向尋找湖岸外的第一個陸地點
function landAt(x, zStart, zEnd, minH = 1.2) {
  const step = zEnd > zStart ? 0.5 : -0.5;
  for (let z = zStart; step > 0 ? z < zEnd : z > zEnd; z += step) {
    const h = heightAt(x, z);
    if (h >= minH) return new THREE.Vector3(x, h, z);
  }
  return new THREE.Vector3(x, heightAt(x, zEnd), zEnd);
}

function cottage(rand) {
  const w = 5, d = 3.6, h = 2.6;
  const roof = new THREE.CylinderGeometry(0.01, 3.1, 2, 4, 1).rotateY(Math.PI / 4).scale(1.15, 1, 0.82).translate(0, h + 1, 0);
  return merged([
    paint(jitter(new THREE.BoxGeometry(w, h, d, 2, 1, 1), 0.08, rand).translate(0, h / 2, 0), PALETTE.stone),
    paint(roof, PALETTE.slate),
    paint(new THREE.BoxGeometry(0.6, 1.4, 0.6).translate(1.6, h + 1.4, 0), PALETTE.stone),
    paint(new THREE.BoxGeometry(0.8, 1.3, 0.05).translate(-0.6, 0.65, d / 2 + 0.01), 0x3b2a20),
    paint(new THREE.BoxGeometry(0.7, 0.6, 0.05).translate(1.2, 1.5, d / 2 + 0.01), 0xffd27a),
  ]);
}

function church(rand) {
  return merged([
    paint(jitter(new THREE.BoxGeometry(4, 3.2, 8, 1, 1, 2), 0.06, rand).translate(0, 1.6, 0), PALETTE.stone),
    paint(new THREE.CylinderGeometry(0.01, 3.1, 2.2, 4).rotateY(Math.PI / 4).scale(0.9, 1, 1.85).translate(0, 4.3, 0), PALETTE.slate),
    paint(new THREE.BoxGeometry(2.4, 7.5, 2.4).translate(0, 3.75, 5), PALETTE.stone),
    paint(new THREE.ConeGeometry(1.6, 5, 4).rotateY(Math.PI / 4).translate(0, 10, 5), PALETTE.slate),
  ]);
}

function boat() {
  const hull = new THREE.CylinderGeometry(0.9, 0.55, 3.6, 6, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI);
  hull.scale(1, 0.7, 1);
  return merged([
    paint(hull, 0x7a3b28),
    paint(new THREE.BoxGeometry(1.6, 0.08, 0.35).translate(0, -0.05, 0.4), PALETTE.wood),
    paint(new THREE.BoxGeometry(1.6, 0.08, 0.35).translate(0, -0.05, -0.8), PALETTE.wood),
    paint(new THREE.BoxGeometry(0.06, 0.06, 2.6).rotateY(0.5).translate(0.2, 0.05, 0), 0xc9a26b),
  ]);
}

function jetty() {
  const parts = [];
  const len = 13;
  for (let i = 0; i < len * 2; i++) {
    parts.push(paint(new THREE.BoxGeometry(2.2, 0.12, 0.42).rotateY((Math.sin(i * 7.3) * 0.03)).translate(0, 0, -i * 0.5), i % 3 ? PALETTE.wood : 0x5a3d2a));
  }
  for (let i = 0; i <= len; i += 2.6) {
    for (const sx of [-1, 1]) parts.push(paint(new THREE.CylinderGeometry(0.12, 0.14, 3, 5).translate(sx * 1.05, -1.2, -i), 0x4a3426));
  }
  return merged(parts);
}

function sheep(rand) {
  return merged([
    paint(jitter(new THREE.IcosahedronGeometry(0.6, 0), 0.15, rand).scale(1.3, 0.85, 0.9).translate(0, 0.75, 0), 0xf2eee4),
    paint(new THREE.BoxGeometry(0.3, 0.35, 0.3).translate(0.85, 0.95, 0), 0x2a2522),
    ...[[-0.4, -0.25], [-0.4, 0.25], [0.4, -0.25], [0.4, 0.25]].map(([x, z]) =>
      paint(new THREE.BoxGeometry(0.12, 0.45, 0.12).translate(x, 0.22, z), 0x2a2522)),
  ]);
}

// 乾砌石牆：沿山坡蜿蜒的英國田野經典元素
function stoneWalls(rand) {
  const parts = [];
  const lines = [
    [[-140, -95], [-80, -100], [-30, -118], [10, -112]],
    [[30, -100], [70, -92], [120, -105], [160, -98]],
    [[-120, -60], [-125, -100], [-118, -150]],
    [[95, -55], [105, -85], [100, -130]],
    [[-60, -130], [-20, -150], [30, -140]],
  ];
  for (const line of lines) {
    for (let s = 0; s < line.length - 1; s++) {
      const [x0, z0] = line[s], [x1, z1] = line[s + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.ceil(len / 1.6);
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        const y = heightAt(x, z);
        if (y < 0.5) continue;
        const g = jitter(new THREE.BoxGeometry(1.7, 0.9, 0.5), 0.12, rand);
        g.rotateY(-Math.atan2(z1 - z0, x1 - x0)).translate(x, y + 0.35, z);
        parts.push(paint(g, rand() < 0.5 ? PALETTE.stone : 0x857f76));
      }
    }
  }
  return merged(parts);
}

export function createProps(scene) {
  const rand = rng(314);
  const group = new THREE.Group();
  const add = (geo, pos, rotY = 0, scale = 1, shadow = true) => {
    const m = new THREE.Mesh(geo, vcMat());
    m.position.copy(pos);
    m.rotation.y = rotY;
    m.scale.setScalar(scale);
    m.castShadow = shadow;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // 對岸石屋與教堂
  const cottages = [];
  [[-34, 0.3], [-26, -0.2], [52, 0.5], [-70, 0.8]].forEach(([x, r]) => {
    const p = landAt(x, -55, -120, 2);
    p.y -= 0.3;
    cottages.push(add(cottage(rand), p, r));
  });
  add(church(rand), landAt(18, -60, -130, 3).add(new THREE.Vector3(0, -0.3, 0)), 0.3);

  // 前景木棧橋與小船
  add(jetty(), new THREE.Vector3(11, 0.55, 19.5), 0.08);
  const moored = add(boat(), new THREE.Vector3(14, 0.4, 7), 0.25);
  const drifting = add(boat(), new THREE.Vector3(-18, 0.4, -14), 1.1);
  moored.material.side = drifting.material.side = THREE.DoubleSide;

  add(stoneWalls(rand), new THREE.Vector3(), 0, 1, false);

  // 羊群
  for (let i = 0; i < 18; i++) {
    const x = -100 + rand() * 200, z = -85 - rand() * 60;
    const y = heightAt(x, z);
    if (y < 3 || y > 35) continue;
    add(sheep(rand), new THREE.Vector3(x, y - 0.1, z), rand() * Math.PI * 2, 1.2, false);
  }

  // 岸邊岩石
  const rockMat = flatMat(PALETTE.rock);
  for (let i = 0; i < 70; i++) {
    const x = (rand() - 0.5) * 120;
    const z = 4 + rand() * 26;
    const h = heightAt(x, z);
    if (h < -1.2 || h > 1.6) continue;
    if (Math.abs(x) < 12 && z > 6) continue; // 不擋視線
    const r = 0.3 + rand() * 1.1;
    const m = new THREE.Mesh(jitter(new THREE.DodecahedronGeometry(r, 0), r * 0.4, rand), rockMat);
    m.position.set(x, h + r * 0.2, z);
    m.scale.y = 0.6;
    m.rotation.set(rand(), rand(), rand());
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }

  // 蘆葦：近岸淺水處的成片 instanced 細長錐體
  const reedGeo = new THREE.ConeGeometry(0.05, 1.8, 3).translate(0, 0.9, 0);
  const reedMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const reedSpots = [];
  for (let i = 0; i < 30000 && reedSpots.length < 2600; i++) {
    const x = (rand() - 0.5) * 200;
    const z = -75 + rand() * 95;
    const h = heightAt(x, z);
    if (h < -0.9 || h > 0.7) continue;
    if (Math.abs(x) < 6 && z > 12) continue;
    // 聚成叢
    if (Math.sin(x * 0.35) * Math.cos(z * 0.5) < 0.15) continue;
    reedSpots.push([x, h, z]);
  }
  // 前景兩側的蘆葦叢，增加景深
  for (const [cx, cz, n] of [[-12, 6, 160], [-22, 3, 120], [7, 4, 90], [22, 5, 120], [-30, 8, 100]]) {
    for (let i = 0; i < n; i++) {
      const x = cx + (rand() - 0.5) * 6, z = cz + (rand() - 0.5) * 3;
      reedSpots.push([x, Math.max(heightAt(x, z), -0.4), z]);
    }
  }
  const reeds = new THREE.InstancedMesh(reedGeo, reedMat, reedSpots.length);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  reedSpots.forEach(([x, h, z], i) => {
    dummy.position.set(x, Math.min(h, 0), z);
    dummy.rotation.set((rand() - 0.5) * 0.35, rand() * 6, (rand() - 0.5) * 0.35);
    dummy.scale.set(1, 0.7 + rand() * 0.8, 1);
    dummy.updateMatrix();
    reeds.setMatrixAt(i, dummy.matrix);
    reeds.setColorAt(i, c.set(rand() < 0.3 ? 0x8c7a45 : PALETTE.reed).offsetHSL(0, 0, (rand() - 0.5) * 0.08));
  });
  group.add(reeds);

  scene.add(group);

  // 煙囪的炊煙
  const smokeMat = new THREE.MeshLambertMaterial({ color: 0xd8d0c8, transparent: true, opacity: 0.5, flatShading: true, depthWrite: false });
  const smokeGeo = new THREE.IcosahedronGeometry(0.4, 0);
  const smokes = [];
  cottages.forEach((ct) => {
    ct.updateMatrix();
    const chimney = new THREE.Vector3(1.6, 4.2, 0).applyMatrix4(ct.matrix);
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(smokeGeo, smokeMat.clone());
      s.userData = { origin: chimney.clone(), t: i / 6 };
      group.add(s);
      smokes.push(s);
    }
  });

  return {
    update(dt, t) {
      drifting.position.y = 0.4 + Math.sin(t * 1.2) * 0.06;
      drifting.rotation.z = Math.sin(t * 0.9) * 0.04;
      drifting.rotation.y = 1.1 + Math.sin(t * 0.13) * 0.2;
      moored.position.y = 0.4 + Math.sin(t * 1.4 + 1) * 0.05;
      moored.rotation.x = Math.sin(t * 1.1) * 0.03;
      for (const s of smokes) {
        s.userData.t = (s.userData.t + dt * 0.12) % 1;
        const k = s.userData.t;
        s.position.copy(s.userData.origin).add(new THREE.Vector3(k * 3.5, k * 6, k * 0.8));
        s.scale.setScalar(0.6 + k * 2.4);
        s.material.opacity = 0.45 * (1 - k);
      }
    },
  };
}
