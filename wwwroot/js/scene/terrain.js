import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { PALETTE } from '../config.js';
import { rng, jitter, nonIndexed } from './util.js';

const noise = new ImprovedNoise();
const LAKE = { cx: 0, cz: -25, rx: 95, rz: 42 };

const smooth = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

// 湖盆地形高度：橢圓湖面，遠岸是湖區丘陵(fells)，近岸是平緩草坡
export function heightAt(x, z) {
  const dx = (x - LAKE.cx) / LAKE.rx;
  const dz = (z - LAKE.cz) / LAKE.rz;
  // 岸線不規則
  const wobble = noise.noise(x * 0.025, 7.1, z * 0.025) * 0.18;
  const d = Math.sqrt(dx * dx + dz * dz) + wobble;
  const e = d - 1;
  if (e < 0) return -3.5 * Math.min(-e * 4, 1);

  const farness = smooth(-50, -230, z);            // 越往後越高
  const sides = smooth(80, 170, Math.abs(x));      // 左右兩側也抬升
  const mult = 4 + 30 * Math.max(farness, sides * 0.7);
  // 高度飽和，避免山坡遮住天空
  let h = (e / (1 + e * 0.45)) * mult;
  const n1 = noise.noise(x * 0.012, 0.3, z * 0.012);
  const n2 = noise.noise(x * 0.04, 1.7, z * 0.04);
  h += (n1 * 12 * farness + n2 * 2.5) * Math.min(e * 3, 1);
  // 近岸草坡維持低矮
  if (z > 10) h = Math.min(h, 1.2 + (z - 10) * 0.12 + n2 * 0.6);
  return Math.max(h, 0.15 * Math.min(e * 20, 1));
}

function colorFor(h, slope, x, z, rand) {
  const n = noise.noise(x * 0.05, 3.3, z * 0.05);
  const c = new THREE.Color();
  if (h < 0.4) c.set(PALETTE.rockDark).lerp(new THREE.Color(PALETTE.grassDry), 0.3);
  else if (h < 4.5) c.set(n > 0.1 ? PALETTE.grassGreen : PALETTE.grass);
  else if (h < 18) c.set(n > -0.05 ? PALETTE.bracken : PALETTE.grassDry);
  else if (h < 30) c.set(n > 0.15 ? PALETTE.rock : PALETTE.bracken).lerp(new THREE.Color(PALETTE.grassDry), 0.2);
  else c.set(PALETTE.rock);
  if (slope > 0.75 && h > 5) c.lerp(new THREE.Color(PALETTE.rock), 0.6);
  c.offsetHSL(0, 0, (rand() - 0.5) * 0.05);
  return c;
}

export function createTerrain(scene) {
  const rand = rng(7);
  const geo = new THREE.PlaneGeometry(520, 420, 130, 105).toNonIndexed();
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, -110);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setY(i, heightAt(p.getX(i), p.getZ(i)));
  }
  geo.computeVertexNormals();

  // 每個三角面一個顏色，呈現 low-poly 色塊
  const colors = new Float32Array(p.count * 3);
  const n = geo.attributes.normal;
  for (let i = 0; i < p.count; i += 3) {
    const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
    const cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const slope = 1 - Math.abs(n.getY(i));
    const c = colorFor(cy, slope * 2.2, cx, cz, rand);
    for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.receiveShadow = true;
  scene.add(mesh);

  createMountains(scene);
  return mesh;
}

// 遠山：環繞湖區、被霧氣染藍的高峰剪影
function createMountains(scene) {
  const rand = rng(99);
  const group = new THREE.Group();
  const near = new THREE.Color(PALETTE.mountainNear);
  const far = new THREE.Color(PALETTE.mountainFar);
  // 兩層山脊：近層較暗、遠層被大氣染成藍灰
  const layers = [
    { count: 22, dist: 300, spread: 60, h: [75, 115], r: [70, 110], col: near },
    { count: 18, dist: 420, spread: 80, h: [120, 175], r: [90, 140], col: far },
  ];
  for (const L of layers) {
    for (let i = 0; i < L.count; i++) {
      const t = i / (L.count - 1);
      const ang = -Math.PI * 0.92 + t * Math.PI * 0.84 + (rand() - 0.5) * 0.1;
      const dist = L.dist + rand() * L.spread;
      const height = L.h[0] + rand() * (L.h[1] - L.h[0]);
      const radius = L.r[0] + rand() * (L.r[1] - L.r[0]);
      const geo = nonIndexed(jitter(new THREE.ConeGeometry(radius, height, 9, 4), height * 0.18, rand));
      geo.computeVertexNormals();
      const col = L.col.clone().offsetHSL(0, (rand() - 0.5) * 0.05, (rand() - 0.5) * 0.05);
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: col, flatShading: true, fog: false }));
      m.position.set(Math.cos(ang) * dist, height / 2 - 15, Math.sin(ang) * dist - 40);
      m.rotation.y = rand() * Math.PI;
      m.scale.set(1.3 + rand() * 0.6, 1, 0.7 + rand() * 0.4);
      group.add(m);
    }
  }
  scene.add(group);
}
