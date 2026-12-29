import * as THREE from 'three';

// low-poly 雙手：手背朝 +y、手指朝 -z、前臂（粗呢外套袖子）往 +z 延伸。
// 左手為右手的鏡像。手的位置與姿勢由武器上的錨點（anchor）決定。

const mat = (color) => new THREE.MeshLambertMaterial({
  color, emissive: new THREE.Color(color).multiplyScalar(0.3), flatShading: true, fog: false,
});
const SKIN = mat(0xd9a27c);
const SKIN_DARK = mat(0xc08866);
const TWEED = mat(0x5e4a30);
const TWEED_DARK = mat(0x48371f);
const CUFF = mat(0xe6dcc6);

function box(w, h, d, m, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  return mesh;
}

export function createHand(side = 'right') {
  const root = new THREE.Group();
  const hand = new THREE.Group();
  root.add(hand);

  hand.add(box(0.05, 0.022, 0.056, SKIN, 0, 0, -0.026));
  // 四指：各兩節，以指根為樞紐彎曲
  const fingers = [];
  for (let i = 0; i < 4; i++) {
    const knuckle = new THREE.Group();
    knuckle.position.set(-0.018 + i * 0.012, 0, -0.054);
    const len = [0.028, 0.032, 0.03, 0.024][i];
    const a = box(0.0105, 0.012, len, i % 2 ? SKIN : SKIN_DARK, 0, 0, -len / 2);
    const mid = new THREE.Group();
    mid.position.z = -len;
    mid.add(box(0.0095, 0.011, len * 0.8, SKIN, 0, 0, -len * 0.4));
    knuckle.add(a, mid);
    hand.add(knuckle);
    fingers.push({ knuckle, mid });
  }
  // 拇指在右手的 -x 側
  const thumb = new THREE.Group();
  thumb.position.set(-0.026, -0.004, -0.012);
  thumb.rotation.set(0, 0.55, 0.4);
  const thumbTip = new THREE.Group();
  thumbTip.position.z = -0.026;
  thumbTip.add(box(0.012, 0.012, 0.022, SKIN, 0, 0, -0.011));
  thumb.add(box(0.014, 0.014, 0.028, SKIN_DARK, 0, 0, -0.013), thumbTip);
  hand.add(thumb);

  // 手腕、襯衫袖口、粗呢外套袖子
  hand.add(box(0.042, 0.03, 0.03, SKIN_DARK, 0, -0.002, 0.012));
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.025, 7).rotateX(Math.PI / 2), CUFF);
  cuff.position.z = 0.035;
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.42, 7).rotateX(Math.PI / 2), TWEED);
  sleeve.position.z = 0.25;
  const seam = box(0.006, 0.008, 0.4, TWEED_DARK, 0, 0.04, 0.25);
  const arm = new THREE.Group();
  arm.add(cuff, sleeve, seam);
  hand.add(arm);

  if (side === 'left') root.scale.x = -1;
  root.traverse((o) => { o.frustumCulled = false; });

  return {
    root,
    // curl: 0 張開 ~ 1 握拳；thumb: 0 張開 ~ 1 扣住
    // bend：手腕彎曲，讓前臂往下方延伸出畫面
    setBend(bend) { arm.rotation.set(bend[0], bend[1], 0); },
    setCurl(curl, thumbCurl = curl) {
      for (const f of fingers) {
        f.knuckle.rotation.x = -1.35 * curl;
        f.mid.rotation.x = -1.5 * curl;
      }
      thumb.rotation.x = -0.6 * thumbCurl;
      thumbTip.rotation.x = -0.8 * thumbCurl;
    },
  };
}

// 錨點：手的目標位置與朝向（相對於武器模型），可掛在會動的零件上
export function anchor(parent, x, y, z, rx = 0, ry = 0, rz = 0, curl = 1, bend = [0.6, 0]) {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.userData.curl = curl;
  o.userData.bend = bend;
  parent.add(o);
  return o;
}

const R = Math.PI / 2;
// 常用握法：右手／左手握直立握把（手背朝外）、左手由下方托住護木
export const gripR = (p, x, y, z, pitch = -0.15) => anchor(p, x, y, z, pitch, 0, -R, 1, [0, 0.9]);
export const gripL = (p, x, y, z, pitch = -0.15) => anchor(p, x, y, z, pitch, 0, R, 1, [0, 0.9]);
export const underL = (p, x, y, z, yaw = -0.9, curl = 0.85) => anchor(p, x, y, z, 0, yaw, Math.PI, curl, [-0.6, 0]);

const mInv = new THREE.Matrix4();
const mA = new THREE.Matrix4();
const pA = new THREE.Vector3();
const pB = new THREE.Vector3();
const qA = new THREE.Quaternion();
const qB = new THREE.Quaternion();
const sc = new THREE.Vector3();

function localPose(group, a, pos, quat) {
  mA.multiplyMatrices(mInv, a.matrixWorld);
  mA.decompose(pos, quat, sc);
}

// 把手放到錨點 a 與 b 之間（t 為混合比例），手在途中會稍微抬起避免穿過槍身
export function placeHand(hand, group, a, b = null, t = 0, lift = 0.04) {
  group.updateMatrixWorld(true);
  mInv.copy(group.matrixWorld).invert();
  localPose(group, a, pA, qA);
  let curl = a.userData.curl;
  const bend = [...a.userData.bend];
  if (b && t > 0) {
    localPose(group, b, pB, qB);
    pA.lerp(pB, t);
    qA.slerp(qB, t);
    curl = THREE.MathUtils.lerp(curl, b.userData.curl, t);
    bend[0] = THREE.MathUtils.lerp(bend[0], b.userData.bend[0], t);
    bend[1] = THREE.MathUtils.lerp(bend[1], b.userData.bend[1], t);
    pA.y -= Math.sin(t * Math.PI) * lift;
    curl *= 1 - Math.sin(t * Math.PI) * 0.6;
  }
  hand.root.position.copy(pA);
  hand.root.quaternion.copy(qA);
  hand.setCurl(curl);
  hand.setBend(bend);
}
