// Many small shapes drawn as one: a street has thousands of them, and each mesh of its own would be a draw call.
import * as THREE from "./three.min.js";

const color = new THREE.Color();
const v = new THREE.Vector3();
const FLIP = new THREE.Matrix4();

export class Batch {
  constructor() {
    this.position = [];
    this.normal = [];
    this.uv = [];
    this.color = [];
    this.at = FLIP;
  }

  // Everything added from here on is placed relative to this matrix.
  from(matrix) {
    this.at = matrix;
    return this;
  }

  // uv: [u0, v0, u1, v1], the part of the texture to use.
  add(geo, tint, x, y, z, { ry = 0, rx = 0, rz = 0, uv } = {}) {
    const m = new THREE.Matrix4().makeTranslation(x, y, z);
    if (ry) m.multiply(new THREE.Matrix4().makeRotationY(ry));
    if (rx) m.multiply(new THREE.Matrix4().makeRotationX(rx));
    if (rz) m.multiply(new THREE.Matrix4().makeRotationZ(rz));
    m.premultiply(this.at);
    color.set(tint);
    const { position: p, normal: n, uv: t } = geo.attributes;
    const total = geo.index ? geo.index.count : p.count;
    for (let k = 0; k < total; k++) {
      const i = geo.index ? geo.index.getX(k) : k;
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      this.position.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).transformDirection(m);
      this.normal.push(v.x, v.y, v.z);
      const [u0, v0, u1, v1] = uv || [0, 0, 1, 1];
      this.uv.push(u0 + t.getX(i) * (u1 - u0), v0 + t.getY(i) * (v1 - v0));
      this.color.push(color.r, color.g, color.b);
    }
    geo.dispose();
    return this;
  }

  box(w, h, d, tint, x, y, z, turn) {
    return this.add(new THREE.BoxGeometry(w, h, d), tint, x, y, z, turn);
  }

  plane(w, h, tint, x, y, z, turn) {
    return this.add(new THREE.PlaneGeometry(w, h), tint, x, y, z, turn);
  }

  mesh(material, parent) {
    material.vertexColors = true;
    const geo = new THREE.BufferGeometry();
    for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2], ["color", 3]]) // prettier-ignore
      geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(this[name]), size));
    const mesh = new THREE.Mesh(geo, material);
    parent.add(mesh);
    return mesh;
  }
}
