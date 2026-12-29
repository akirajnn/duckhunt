import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../config.js';
import { rng, jitter, nonIndexed as ni } from './util.js';
import { heightAt } from './terrain.js';

// 樹冠隨風擺動（依高度與實例位置錯開相位）
function addSway(mat, uniforms, strength) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position);
        #ifdef USE_INSTANCING
          float ph = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.17;
        #else
          float ph = 0.0;
        #endif
        float k = max(position.y, 0.0) * ${strength.toFixed(3)};
        transformed.x += sin(uTime * 1.3 + ph) * k;
        transformed.z += cos(uTime * 1.1 + ph * 1.3) * k * 0.6;
      `);
  };
}

function crownGeometries(rand) {
  const oak = mergeGeometries([
    jitter(new THREE.IcosahedronGeometry(2.2, 0), 0.6, rand).translate(0, 4.2, 0),
    jitter(new THREE.IcosahedronGeometry(1.7, 0), 0.5, rand).translate(1.3, 3.6, 0.4),
    jitter(new THREE.IcosahedronGeometry(1.6, 0), 0.5, rand).translate(-1.2, 3.8, -0.5),
  ].map(ni));
  const birch = jitter(new THREE.ConeGeometry(1.3, 4.2, 6, 2), 0.4, rand).translate(0, 5, 0);
  const pine = mergeGeometries([
    new THREE.ConeGeometry(1.8, 3, 7).translate(0, 3.2, 0),
    new THREE.ConeGeometry(1.4, 2.6, 7).translate(0, 4.8, 0),
    new THREE.ConeGeometry(0.9, 2.2, 7).translate(0, 6.3, 0),
  ].map((g) => ni(jitter(g, 0.25, rand))));
  return { oak, birch, pine };
}

const TYPES = [
  // 闊葉樹的秋色變化
  { crown: 'oak', trunkH: 3.2, trunkR: 0.28, colors: [PALETTE.oak, PALETTE.beech, PALETTE.larch, 0xb5562a, 0x8c6b2c], bark: PALETTE.trunk, weight: 0.5 },
  { crown: 'birch', trunkH: 4.2, trunkR: 0.16, colors: [PALETTE.birch, 0xd9a33a, 0xc9b04a], bark: PALETTE.birchBark, weight: 0.22 },
  { crown: 'pine', trunkH: 2.2, trunkR: 0.22, colors: [PALETTE.evergreen, 0x37543d, 0x2a3f30], bark: PALETTE.trunk, weight: 0.28 },
];

export function createTrees(scene) {
  const rand = rng(2024);
  const uniforms = { uTime: { value: 0 } };
  const crowns = crownGeometries(rand);

  // 決定樹的位置：沿岸林帶 + 山坡零星 + 前景框景
  const spots = [];
  const tryAdd = (x, z, scale) => {
    const h = heightAt(x, z);
    if (h < 0.35) return;
    spots.push({ x, z, y: h - 0.2, scale });
  };
  for (let i = 0; i < 2600 && spots.length < 900; i++) {
    const x = (rand() - 0.5) * 460;
    const z = -40 - rand() * 220;
    const h = heightAt(x, z);
    const density = h < 2 ? 0.95 : h < 10 ? 0.75 : h < 18 ? 0.25 : 0.03;
    if (rand() < density) tryAdd(x, z, 0.8 + rand() * 0.8);
  }
  // 兩側湖岸
  for (let i = 0; i < 260; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    const x = side * (70 + rand() * 120);
    const z = -40 + rand() * 75;
    if (rand() < 0.7) tryAdd(x, z, 0.8 + rand() * 0.9);
  }
  // 前景框景大樹（避開視線中央）
  [[-17, 14], [-22, 9], [-26, 17], [-14, 19], [19, 12], [24, 16], [28, 8], [16, 18], [33, 13], [-32, 12]]
    .forEach(([x, z]) => tryAdd(x, z, 1.3 + rand() * 0.5));

  const buckets = TYPES.map(() => []);
  for (const s of spots) {
    let r = rand(), t = 0;
    while (t < TYPES.length - 1 && r > TYPES[t].weight) { r -= TYPES[t].weight; t++; }
    buckets[t].push(s);
  }

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  TYPES.forEach((type, ti) => {
    const list = buckets[ti];
    const trunkGeo = new THREE.CylinderGeometry(type.trunkR * 0.7, type.trunkR, type.trunkH, 5).translate(0, type.trunkH / 2, 0);
    const trunkMat = new THREE.MeshLambertMaterial({ color: type.bark, flatShading: true });
    const crownMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    addSway(crownMat, uniforms, type.crown === 'pine' ? 0.012 : 0.03);

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, list.length);
    const crownMesh = new THREE.InstancedMesh(crowns[type.crown], crownMat, list.length);
    list.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set((rand() - 0.5) * 0.08, rand() * Math.PI * 2, (rand() - 0.5) * 0.08);
      dummy.scale.setScalar(s.scale).multiply(new THREE.Vector3(1, 0.85 + rand() * 0.35, 1));
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      crownMesh.setMatrixAt(i, dummy.matrix);
      col.set(type.colors[Math.floor(rand() * type.colors.length)]).offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.06);
      crownMesh.setColorAt(i, col);
    });
    for (const m of [trunks, crownMesh]) {
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
    }
  });

  return {
    update(dt, t) { uniforms.uTime.value = t; },
  };
}
