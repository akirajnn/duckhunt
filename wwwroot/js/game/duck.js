import * as THREE from 'three';
import { WORLD } from '../config.js';
import { rng, jitter } from '../scene/util.js';

const rand = rng(777);
const F = WORLD.flight;

const COLORS = {
  male: { body: 0x9d978c, chest: 0x6e3a24, head: 0x1d6b42, bill: 0xe0b83a, back: 0x6f6a60, wing: 0x8a8478 },
  female: { body: 0x8f6c48, chest: 0x80603f, head: 0x765838, bill: 0xd27a2e, back: 0x6a4e34, wing: 0x7e6244 },
};

const mat = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });

// 綠頭鴨（公/母）low-poly 模型，+z 為頭部朝向
function buildModel(sex) {
  const c = COLORS[sex];
  const root = new THREE.Group();

  const body = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(0.55, 0), 0.08, rand), mat(c.body));
  body.scale.set(0.8, 0.62, 1.35);
  const back = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), mat(c.back));
  back.scale.set(0.8, 0.4, 1.3);
  back.position.set(0, 0.18, -0.1);
  const chest = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), mat(c.chest));
  chest.scale.set(0.95, 0.9, 0.8);
  chest.position.set(0, -0.02, 0.45);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.3, 6), mat(c.head));
  neck.position.set(0, 0.25, 0.72);
  neck.rotation.x = 0.7;
  const head = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(0.27, 0), 0.04, rand), mat(c.head));
  head.position.set(0, 0.42, 0.9);
  head.scale.set(0.9, 0.95, 1.15);
  const bill = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.32), mat(c.bill));
  bill.position.set(0, 0.37, 1.18);
  bill.rotation.x = 0.15;
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 4), mat(sex === 'male' ? 0x2b2b2b : c.back));
  tail.rotation.x = -Math.PI / 2 - 0.25;
  tail.position.set(0, 0.08, -0.85);
  root.add(body, back, chest, neck, head, bill, tail);
  if (sex === 'male') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.035, 3, 8), mat(0xf4f1ea));
    ring.position.set(0, 0.2, 0.68);
    ring.rotation.x = Math.PI / 2 + 0.7;
    root.add(ring);
  }

  // 翅膀：以肩為樞紐，向外延伸；含藍紫色翼鏡
  const wings = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.3, 0.2, 0.1);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.35);
    shape.lineTo(1.25, 0.05);
    shape.lineTo(1.05, -0.3);
    shape.lineTo(0, -0.38);
    const wingGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false });
    wingGeo.rotateX(Math.PI / 2);
    if (side < 0) wingGeo.scale(-1, 1, 1);
    const wing = new THREE.Mesh(wingGeo, new THREE.MeshLambertMaterial({ color: c.wing, flatShading: true, side: THREE.DoubleSide }));
    const spec = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.14), mat(0x3a3fb0));
    spec.position.set(side * 0.45, 0.01, -0.22);
    pivot.add(wing, spec);
    pivot.userData.side = side;
    root.add(pivot);
    wings.push(pivot);
  }

  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { root, wings };
}

const tmp = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class Duck {
  constructor(scene, speed, effects, audio) {
    this.sex = rand() < 0.6 ? 'male' : 'female';
    const { root, wings } = buildModel(this.sex);
    this.obj = new THREE.Group();
    this.obj.add(root);
    this.obj.scale.setScalar(1.35);
    this.model = root;
    this.wings = wings;
    this.scene = scene;
    this.effects = effects;
    this.audio = audio;
    this.speed = speed;
    this.state = 'flying';
    this.t = 0;
    this.flapPhase = rand() * 10;
    this.turnTimer = 0;
    this.bank = 0;

    const x = F.minX + rand() * (F.maxX - F.minX);
    const z = F.minZ + 4 + rand() * (F.maxZ - F.minZ - 8);
    this.pos = new THREE.Vector3(x, 0.4, z);
    // 起飛：向上並往左右其中一邊
    this.vel = new THREE.Vector3((rand() < 0.5 ? -1 : 1) * (0.4 + rand() * 0.5), 1, (rand() - 0.5) * 0.4)
      .normalize().multiplyScalar(speed);
    this.obj.position.copy(this.pos);
    scene.add(this.obj);
    effects.splash(new THREE.Vector3(x, 0.1, z), 0.6);
    this.quackTimer = 0.3 + rand() * 1.5;
  }

  get alive() { return this.state === 'flying'; }

  // 射線與鴨子的近似碰撞球
  hitTest(ray) {
    if (this.state !== 'flying' && this.state !== 'escaping') return false;
    const r = 1.6;
    return ray.distanceSqToPoint(this.pos) < r * r;
  }

  shoot() {
    this.state = 'hit';
    this.t = 0;
    this.effects.feathers(this.pos, this.sex === 'male' ? [0x9d978c, 0x1d6b42, 0xf4f1ea, 0x6e3a24] : [0x8f6c48, 0x765838, 0xc9a77c]);
  }

  escape() {
    if (this.state !== 'flying') return;
    this.state = 'escaping';
    this.vel.set(this.vel.x * 0.3, 1, -0.9).normalize().multiplyScalar(this.speed * 1.3);
  }

  pickDirection() {
    // 偏向水平移動，帶有上下起伏；越靠邊界越往中間轉
    const center = tmp.set((F.minX + F.maxX) / 2, (F.minY + F.maxY) / 2, (F.minZ + F.maxZ) / 2).sub(this.pos);
    const dir = new THREE.Vector3((rand() - 0.5) * 2, (rand() - 0.4) * 1.1, (rand() - 0.5) * 0.8);
    dir.addScaledVector(center.normalize(), 0.5).normalize();
    if (Math.abs(dir.x) < 0.35) dir.x = Math.sign(dir.x || 1) * 0.35;
    this.targetVel = dir.normalize().multiplyScalar(this.speed);
    this.turnTimer = 0.5 + rand() * 1.2;
  }

  update(dt, time) {
    this.t += dt;
    const flap = (rate, amp) => {
      this.flapPhase += dt * rate;
      for (const w of this.wings) w.rotation.z = w.userData.side * Math.sin(this.flapPhase) * amp;
    };

    if (this.state === 'flying' || this.state === 'escaping') {
      if (this.state === 'flying') {
        // 起飛後才開始隨機轉向
        if (this.t > 0.7) {
          this.turnTimer -= dt;
          if (this.turnTimer <= 0 || !this.targetVel) this.pickDirection();
          this.vel.lerp(this.targetVel, Math.min(dt * 2.5, 1));
          // 邊界反彈
          if ((this.pos.x < F.minX && this.vel.x < 0) || (this.pos.x > F.maxX && this.vel.x > 0)) { this.vel.x *= -1; this.targetVel.x = this.vel.x; }
          if ((this.pos.y < F.minY && this.vel.y < 0) || (this.pos.y > F.maxY && this.vel.y > 0)) { this.vel.y *= -1; this.targetVel.y = this.vel.y; }
          if ((this.pos.z < F.minZ && this.vel.z < 0) || (this.pos.z > F.maxZ && this.vel.z > 0)) { this.vel.z *= -1; this.targetVel.z = this.vel.z; }
        }
        this.quackTimer -= dt;
        if (this.quackTimer <= 0) { this.audio?.quack(this.pos); this.quackTimer = 1.5 + rand() * 2.5; }
      }
      this.pos.addScaledVector(this.vel, dt);
      flap(18, 1.0);
      // 朝向速度方向並依轉向傾斜
      const prevYaw = this.obj.rotation.y;
      this.obj.lookAt(tmp.copy(this.pos).add(this.vel));
      const yawRate = THREE.MathUtils.euclideanModulo(this.obj.rotation.y - prevYaw + Math.PI, Math.PI * 2) - Math.PI;
      this.bank = THREE.MathUtils.lerp(this.bank, THREE.MathUtils.clamp(-yawRate * 8, -0.7, 0.7), dt * 4);
      this.model.rotation.z = this.bank;
      if (this.state === 'escaping' && this.pos.y > F.maxY + 25) this.state = 'gone';
    } else if (this.state === 'hit') {
      // 被擊中的瞬間停格、翅膀張開
      for (const w of this.wings) w.rotation.z = w.userData.side * 0.9;
      this.model.rotation.z = 0;
      if (this.t > 0.35) { this.state = 'falling'; this.vel.set(0, -2, 0); this.t = 0; }
    } else if (this.state === 'falling') {
      this.vel.y -= 22 * dt;
      this.pos.addScaledVector(this.vel, dt);
      this.obj.rotation.x = THREE.MathUtils.lerp(this.obj.rotation.x, Math.PI / 2, dt * 6);
      this.model.rotation.y += dt * 12;
      flap(30, 0.4);
      if (this.pos.y <= 0.1) {
        this.pos.y = 0.1;
        this.state = 'floating';
        this.t = 0;
        this.effects.splash(this.pos, 1.4);
        this.audio?.splash();
        this.obj.rotation.set(0, rand() * Math.PI * 2, Math.PI * 0.9); // 肚子朝上漂浮
        this.model.rotation.set(0, 0, 0);
        for (const w of this.wings) w.rotation.z = w.userData.side * -0.2;
      }
    } else if (this.state === 'floating') {
      // 隨波漂浮一陣後沉入湖中
      this.pos.y = 0.15 + Math.sin(time * 2 + this.flapPhase) * 0.06 - Math.max(this.t - 3, 0) * 0.35;
      this.obj.rotation.y += dt * 0.15;
      if (this.t > 5) this.state = 'gone';
    }
    this.obj.position.copy(this.pos);
  }

  dispose() {
    this.scene.remove(this.obj);
    this.obj.traverse((o) => {
      if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); }
    });
  }
}
