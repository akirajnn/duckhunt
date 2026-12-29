import * as THREE from 'three';
import { PALETTE } from '../config.js';
import { rng, jitter } from './util.js';

export function createSky(scene, sunDir) {
  const geo = new THREE.SphereGeometry(900, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(PALETTE.skyTop) },
      horizon: { value: new THREE.Color(PALETTE.skyHorizon) },
      sunColor: { value: new THREE.Color(PALETTE.sun) },
      sunDir: { value: sunDir.clone().normalize() },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 top; uniform vec3 horizon; uniform vec3 sunColor; uniform vec3 sunDir;
      varying vec3 vDir;
      void main() {
        float h = max(vDir.y, 0.0);
        vec3 col = mix(horizon, top, pow(h, 0.55));
        float s = max(dot(vDir, sunDir), 0.0);
        col += sunColor * pow(s, 8.0) * 0.45;   // 光暈
        col += sunColor * smoothstep(0.9975, 0.999, s) * 1.2; // 太陽盤
        if (vDir.y < 0.0) col = horizon * 0.95;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.renderOrder = -1;
  scene.add(sky);

  // low-poly 雲朵：數顆扭曲的二十面體組成一團
  const clouds = new THREE.Group();
  const rand = rng(42);
  const cloudMat = new THREE.MeshLambertMaterial({
    color: 0xfff1e0, emissive: 0x6a5040, flatShading: true, transparent: true, opacity: 0.92, fog: false,
  });
  for (let c = 0; c < 11; c++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 4);
    for (let i = 0; i < puffs; i++) {
      const r = 6 + rand() * 7;
      const g = jitter(new THREE.IcosahedronGeometry(r, 0), r * 0.25, rand);
      const m = new THREE.Mesh(g, cloudMat);
      m.position.set(i * 7 - puffs * 3.5, (rand() - 0.3) * 4, rand() * 6);
      m.scale.y = 0.55;
      cloud.add(m);
    }
    const ang = -Math.PI * 0.85 + rand() * Math.PI * 0.7; // 主要分布在前方
    const dist = 380 + rand() * 250;
    cloud.position.set(Math.cos(ang) * dist, 90 + rand() * 110, Math.sin(ang) * dist);
    cloud.lookAt(0, cloud.position.y, 0);
    cloud.userData.speed = 0.6 + rand() * 0.8;
    clouds.add(cloud);
  }
  scene.add(clouds);

  return {
    update(dt) {
      clouds.rotation.y += dt * 0.0025;
    },
  };
}
