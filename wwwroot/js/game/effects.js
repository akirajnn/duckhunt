import * as THREE from 'three';

// 輕量粒子特效：羽毛飄散、水花、水面漣漪
export function createEffects(scene) {
  const particles = [];
  const featherGeo = new THREE.PlaneGeometry(0.18, 0.08);
  const dropGeo = new THREE.TetrahedronGeometry(0.12, 0);
  const ringGeo = new THREE.RingGeometry(0.8, 1, 20).rotateX(-Math.PI / 2);

  function spawn(mesh, data) {
    scene.add(mesh);
    particles.push({ mesh, ...data, age: 0 });
  }

  return {
    feathers(pos, colors) {
      for (let i = 0; i < 18; i++) {
        const m = new THREE.Mesh(featherGeo, new THREE.MeshLambertMaterial({
          color: colors[i % colors.length], side: THREE.DoubleSide, transparent: true,
        }));
        m.position.copy(pos);
        spawn(m, {
          kind: 'feather', life: 2.5 + Math.random() * 1.5,
          vel: new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6),
          spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
          phase: Math.random() * 10,
        });
      }
    },
    splash(pos, size = 1) {
      const n = Math.floor(14 * size);
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(dropGeo, new THREE.MeshLambertMaterial({ color: 0xdfeaf0, transparent: true, flatShading: true }));
        m.position.set(pos.x, 0.15, pos.z);
        const a = Math.random() * Math.PI * 2;
        const r = (1 + Math.random() * 2) * size;
        spawn(m, { kind: 'drop', life: 1.2, vel: new THREE.Vector3(Math.cos(a) * r, (3 + Math.random() * 4) * size, Math.sin(a) * r) });
      }
      for (let k = 0; k < 2; k++) {
        const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xeef4f6, transparent: true, opacity: 0.7, depthWrite: false }));
        ring.position.set(pos.x, 0.18, pos.z);
        spawn(ring, { kind: 'ring', life: 2.2 + k * 0.6, delay: k * 0.35, size });
      }
    },
    update(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        const k = p.age / p.life;
        const m = p.mesh;
        if (p.kind === 'feather') {
          p.vel.multiplyScalar(1 - dt * 2.2);
          p.vel.y -= 1.2 * dt;
          m.position.addScaledVector(p.vel, dt);
          m.position.x += Math.sin(p.age * 3 + p.phase) * dt * 0.8;
          m.rotation.x += p.spin.x * dt; m.rotation.y += p.spin.y * dt; m.rotation.z += p.spin.z * dt;
          m.material.opacity = 1 - Math.max(k - 0.6, 0) / 0.4;
        } else if (p.kind === 'drop') {
          p.vel.y -= 18 * dt;
          m.position.addScaledVector(p.vel, dt);
          m.material.opacity = 1 - k;
          if (m.position.y < 0) p.age = p.life;
        } else if (p.kind === 'ring') {
          const t = Math.max(p.age - p.delay, 0) / (p.life - p.delay);
          m.visible = p.age >= p.delay;
          m.scale.setScalar((0.4 + t * 3.5) * p.size);
          m.material.opacity = 0.6 * (1 - t);
        }
        if (p.age >= p.life) {
          scene.remove(m);
          m.material.dispose();
          particles.splice(i, 1);
        }
      }
    },
  };
}
