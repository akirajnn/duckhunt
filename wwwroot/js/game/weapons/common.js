import * as THREE from 'three';

// 武器模型共用的材質與小工具

// 槍在鏡頭前常背光，加一點自發光避免整把變成黑影
const lambert = (color) => new THREE.MeshLambertMaterial({
  color, emissive: new THREE.Color(color).multiplyScalar(0.28), flatShading: true, fog: false,
});
const phong = (color, shininess = 40) => new THREE.MeshPhongMaterial({
  color, emissive: new THREE.Color(color).multiplyScalar(0.35), specular: 0x8a8f99, shininess, flatShading: true, fog: false,
});

export const MAT = {
  wood: lambert(0x7a4626),
  woodDark: lambert(0x4e2c18),
  metal: phong(0x34373d),
  blued: phong(0x1f232b, 60),
  steel: phong(0x6a6e76, 70),
  bright: phong(0xb8bcc4, 90),
  brass: phong(0xc9a043, 80),
  red: lambert(0xa82a1e),
  black: lambert(0x121212),
  tan: lambert(0x6f6550),
  cord: lambert(0x7a1e1e),
  stone: lambert(0x8a857c),
  stoneDark: lambert(0x6a665f),
};

export function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

// 沿 z 軸的圓柱（top 在 +z 端）
export function cyl(rTop, rBottom, len, seg, mat, x = 0, y = 0, z = 0) {
  const g = new THREE.CylinderGeometry(rTop, rBottom, len, seg).rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  return m;
}

export function marker(parent, x, y, z) {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}

export function triggerGuard(x, y, z, r = 0.02) {
  const g = new THREE.Mesh(new THREE.TorusGeometry(r, 0.004, 4, 10, Math.PI), MAT.blued);
  g.rotation.set(0, Math.PI / 2, Math.PI);
  g.position.set(x, y, z);
  return g;
}

// 霰彈殼：紅色塑膠殼身 + 黃銅底
export function shotShell() {
  const g = new THREE.Group();
  g.add(cyl(0.017, 0.017, 0.055, 8, MAT.red, 0, 0, -0.008));
  g.add(cyl(0.0185, 0.0185, 0.014, 8, MAT.brass, 0, 0, 0.026));
  return g;
}

export function cartridge(scale = 1) {
  const g = new THREE.Group();
  g.add(cyl(0.006 * scale, 0.006 * scale, 0.022 * scale, 6, MAT.brass));
  g.add(cyl(0.001, 0.005 * scale, 0.01 * scale, 6, MAT.brass, 0, 0, -0.016 * scale));
  return g;
}

export function muzzleFlash(parent, size = 1) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffc46b, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const g = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 5).rotateX(-Math.PI / 2).translate(0, 0, -0.08), mat);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), mat);
  star.scale.set(1.4, 1.4, 0.5);
  g.add(cone, star);
  g.scale.setScalar(size);
  g.visible = false;
  parent.add(g);
  return g;
}

export const seg = (t, a, b) => THREE.MathUtils.clamp((t - a) / (b - a), 0, 1);
export const ease = (t) => t * t * (3 - 2 * t);
// 0 → 1 → 0 的鐘形曲線
export const bump = (t, a, b, c, d) => ease(seg(t, a, b)) - ease(seg(t, c, d));
