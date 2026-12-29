import * as THREE from 'three';
import { PALETTE } from '../config.js';
import { rng } from './util.js';

export function createAtmosphere(scene, sunDir) {
  scene.fog = new THREE.FogExp2(PALETTE.fog, 0.0026);

  // 黃昏暖光 + 天空/地面半球光
  const hemi = new THREE.HemisphereLight(0xbcd2e8, 0x6b4a2a, 1.25);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(PALETTE.sun, 2.6);
  sun.position.copy(sunDir).multiplyScalar(120);
  sun.target.position.set(0, 0, -10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -70; sc.right = 70; sc.top = 60; sc.bottom = -60; sc.near = 10; sc.far = 300;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  // 湖面晨霧：幾片緩慢漂移的半透明霧層
  const mistMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0xf4e6d6) } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
      void main() {
        vec2 c = vUv - 0.5;
        float d = length(c * vec2(1.0, 2.2));
        float wave = 0.5 + 0.5 * sin(vUv.x * 9.0 + uTime * 0.3) * sin(vUv.y * 5.0 - uTime * 0.2);
        float a = smoothstep(0.5, 0.0, d) * (0.10 + 0.10 * wave);
        gl_FragColor = vec4(uColor, a);
      }`,
  });
  const mists = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(140, 50), mistMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(-30 + i * 20, 0.7 + i * 0.5, -30 - i * 8);
    m.userData.base = m.position.x;
    m.userData.speed = 0.4 + i * 0.15;
    scene.add(m);
    mists.push(m);
  }

  // 飄落的秋葉
  const rand = rng(11);
  const COUNT = 80;
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.12, 0, -0.08, -0.06, 0, 0.08, -0.06, 0, 0, -0.14, 0.02], 3));
  leafGeo.setIndex([0, 1, 2, 1, 3, 2]);
  leafGeo.computeVertexNormals();
  const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x3a1a08, side: THREE.DoubleSide }), COUNT);
  const leafColors = [PALETTE.oak, PALETTE.beech, PALETTE.birch, PALETTE.larch];
  const state = [];
  const respawn = (s, top) => {
    s.p.set((rand() - 0.5) * 50, top ? 10 + rand() * 6 : rand() * 16, -12 + rand() * 24);
    s.v = 0.5 + rand() * 0.7;
    s.r.set(rand() * 6, rand() * 6, rand() * 6);
    s.spin = 1 + rand() * 3;
    s.phase = rand() * 10;
  };
  for (let i = 0; i < COUNT; i++) {
    const s = { p: new THREE.Vector3(), r: new THREE.Euler() };
    respawn(s, false);
    state.push(s);
    leaves.setColorAt(i, new THREE.Color(leafColors[i % leafColors.length]));
  }
  leaves.frustumCulled = false;
  scene.add(leaves);
  const dummy = new THREE.Object3D();

  return {
    sun,
    update(dt, t) {
      mistMat.uniforms.uTime.value = t;
      for (const m of mists) m.position.x = m.userData.base + Math.sin(t * 0.05 * m.userData.speed) * 15;
      for (let i = 0; i < COUNT; i++) {
        const s = state[i];
        s.p.y -= s.v * dt;
        s.p.x += (Math.sin(t * 0.8 + s.phase) * 0.6 + 0.35) * dt;
        s.p.z += Math.cos(t * 0.6 + s.phase) * 0.3 * dt;
        s.r.x += s.spin * dt; s.r.y += s.spin * 0.7 * dt;
        if (s.p.y < 0) respawn(s, true);
        dummy.position.copy(s.p);
        dummy.rotation.copy(s.r);
        dummy.scale.setScalar(1.1);
        dummy.updateMatrix();
        leaves.setMatrixAt(i, dummy.matrix);
      }
      leaves.instanceMatrix.needsUpdate = true;
    },
  };
}
