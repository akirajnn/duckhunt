import * as THREE from 'three';
import { PALETTE, WORLD } from '../config.js';

// 低多邊形水面：頂點在 shader 中起伏，flat shading 讓每個三角面反光閃爍
export function createLake(scene) {
  const geo = new THREE.PlaneGeometry(260, 130, 100, 50);
  geo.rotateX(-Math.PI / 2);
  // 讓網格不規則，三角面大小不一更有 low-poly 味道
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setX(i, p.getX(i) + Math.sin(i * 12.9898) * 0.6);
    p.setZ(i, p.getZ(i) + Math.cos(i * 78.233) * 0.6);
  }

  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.MeshPhongMaterial({
    color: PALETTE.water,
    specular: 0xc8b088,
    shininess: 90,
    flatShading: true,
    transparent: true,
    opacity: 0.93,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying float vDepthTint;\nvarying float vDist;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDist = -mvPosition.z;')
      .replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position);
        float w = sin(position.x * 0.35 + uTime * 1.1) * 0.12
                + cos(position.z * 0.42 + uTime * 0.9) * 0.10
                + sin((position.x + position.z) * 0.9 + uTime * 1.7) * 0.05;
        transformed.y += w;
        vDepthTint = smoothstep(10.0, 55.0, length(position.xz * vec2(0.55, 1.0)));
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vDepthTint;\nvarying float vDist;')
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${new THREE.Color(PALETTE.waterDeep).toArray().map((v) => v.toFixed(3)).join(',')}), 1.0 - vDepthTint);
        // 遠處水面反射天空的暖色
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.70, 0.55), smoothstep(25.0, 95.0, vDist) * 0.45);
      `);
  };

  const water = new THREE.Mesh(geo, mat);
  water.position.set(0, WORLD.waterLevel, -25);
  water.receiveShadow = true;
  scene.add(water);

  return {
    mesh: water,
    update(dt, t) { uniforms.uTime.value = t; },
  };
}
