import * as THREE from 'three';
import { kunaiMesh, shurikenMesh, stoneMesh } from './weapons/throwables.js';

// 投擲物：苦無、飛鏢、石頭在世界中飛行，逐格以線段對鴨子做碰撞
const AIM_PLANE_Z = -22; // 鴨子活動區域的中間深度，用來估算瞄準距離

const segPoint = new THREE.Vector3();
const segDir = new THREE.Vector3();
const toDuck = new THREE.Vector3();

// 線段 a→b 與點 p 的最短距離平方
function segDistSq(a, b, p) {
  segDir.subVectors(b, a);
  const len2 = segDir.lengthSq() || 1e-6;
  const t = THREE.MathUtils.clamp(toDuck.subVectors(p, a).dot(segDir) / len2, 0, 1);
  segPoint.copy(a).addScaledVector(segDir, t);
  return segPoint.distanceToSquared(p);
}

export function createProjectiles({ scene, game, effects, audio }) {
  const list = [];
  let stoneSeed = 1;
  const SCALE = 9; // 手上模型是鏡頭空間尺寸，放大到世界尺寸

  function meshFor(kind) {
    const m = kind === 'kunai' ? kunaiMesh() : kind === 'shuriken' ? shurikenMesh() : stoneMesh(++stoneSeed);
    if (kind === 'shuriken') m.geometry.rotateX(-Math.PI / 2); // 平飛
    m.scale.setScalar(SCALE);
    m.traverse((o) => { o.castShadow = true; });
    return m;
  }

  return {
    // from：出手位置（世界座標）；ray：準星射線
    spawn(weapon, from, ray) {
      const { kind, speed, gravity } = weapon.projectile;
      // 估計目標點：射線與鴨群中間深度平面的交點
      let dist = 40;
      if (ray.direction.z < -0.05) dist = THREE.MathUtils.clamp((AIM_PLANE_Z - ray.origin.z) / ray.direction.z, 15, 90);
      const target = ray.at(dist, new THREE.Vector3());
      const flight = target.distanceTo(from) / speed;
      const vel = target.sub(from).divideScalar(flight);
      vel.y += 0.5 * gravity * flight; // 補償重力，讓拋物線落在準星
      const mesh = meshFor(kind);
      mesh.position.copy(from);
      scene.add(mesh);
      list.push({ weapon, kind, mesh, vel, gravity, prev: from.clone(), life: 4, spin: Math.random() * 6 });
    },

    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.prev.copy(p.mesh.position);
        p.vel.y -= p.gravity * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.life -= dt;

        if (p.kind === 'kunai') p.mesh.lookAt(segPoint.copy(p.mesh.position).sub(p.vel)); // 刀尖(-z)朝飛行方向
        else if (p.kind === 'shuriken') { p.mesh.rotation.y += dt * 28; p.mesh.rotation.z = 0.15; }
        else { p.mesh.rotation.x += dt * (6 + p.spin); p.mesh.rotation.z += dt * 4; }

        // 與活著的鴨子做碰撞
        const r2 = p.weapon.hitRadius * p.weapon.hitRadius;
        const hit = game.wave?.find((d) => d.alive && segDistSq(p.prev, p.mesh.position, d.pos) < r2);
        let remove = false;
        if (hit) {
          game.hitDuck(hit, p.weapon);
          audio.mech('thud');
          remove = true;
        } else if (p.mesh.position.y < 0.05 || p.life <= 0) {
          if (p.mesh.position.y < 0.05) {
            effects.splash(p.mesh.position, p.kind === 'stone' ? 0.6 : 0.3);
            audio.splash();
          }
          game.miss();
          remove = true;
        }
        if (remove) {
          scene.remove(p.mesh);
          list.splice(i, 1);
        }
      }
    },

    clear() {
      for (const p of list) scene.remove(p.mesh);
      list.length = 0;
    },
  };
}
