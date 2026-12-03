import * as THREE from "three";

/**
 * The sativa fan leaf from the previous Cosmos site (its Science page, `leafFrag` in cosmos-cannabis), rebuilt as a
 * real 3D mesh so it can turn and travel: the same seven leaflets at the same angles and lengths, each long and
 * narrow with forward-pointing teeth, bent back along its length and folded along its midrib, the outer ones cupping
 * forward more; the same lighting: a dark green blade, lime light coming through it from a star behind, veins that
 * block that light, and a warm serrated rim catching it. The leaf's hub is at the origin, its top tip at y ≈ 1.0 and
 * the cut end of its stalk at y ≈ -0.95.
 */
const BEND = 0.22;
const FOLD = 0.17;
// angle from straight up (radians) and length of each leaflet
const DEFS: [number, number][] = [
  [0, 1],
  [-0.8203, 0.889],
  [0.8203, 0.889],
  [-1.7104, 0.711],
  [1.7104, 0.711],
  [-2.4784, 0.444],
  [2.4784, 0.444],
];
export const REAL_LEAF_TOP = 1.0;
export const REAL_LEAF_BOTTOM = -0.95;

const bladeWidth = (s: number, L: number) => {
  const w = L * 0.24 * Math.pow(s, 0.55) * Math.pow(1 - s, 0.9);
  // forward-pointing teeth along the edge
  const f = s * L * 24;
  return w * (1 - 0.2 * (f - Math.floor(f)) * THREE.MathUtils.smoothstep(s, 0.04, 0.2));
};

function bladeGeometry(small: boolean) {
  const NU = small ? 150 : 240; // along each leaflet: enough to draw every tooth
  const NV = 8; // across it
  const pos: number[] = [];
  const nrm: number[] = [];
  const leaf: number[] = []; // u, v, L, e (distance in from the edge)
  const idx: number[] = [];
  const a = new THREE.Vector3();
  const sv = new THREE.Vector3();
  const nv = new THREE.Vector3();
  const p = new THREE.Vector3();
  const du = new THREE.Vector3();
  const dv = new THREE.Vector3();
  let base = 0;
  for (const [th, L] of DEFS) {
    const phi = 0.2 + 0.07 * Math.abs(th);
    a.set(Math.sin(th) * Math.cos(phi), Math.cos(th) * Math.cos(phi), Math.sin(phi)).normalize();
    sv.set(Math.cos(th), -Math.sin(th), 0).normalize();
    nv.crossVectors(sv, a);
    for (let i = 0; i <= NU; i++) {
      const s = i / NU;
      const u = s * L;
      const w = Math.max(1e-4, bladeWidth(s, L));
      for (let j = 0; j <= NV; j++) {
        const v = (j / NV - 0.5) * 2 * w;
        const av = Math.sqrt(v * v + 1e-5);
        const z = -BEND * u * u + FOLD * av;
        p.copy(a).multiplyScalar(u + 0.03).addScaledVector(sv, v).addScaledVector(nv, z);
        pos.push(p.x, p.y, p.z);
        // the surface's normal from its slopes along and across the blade
        du.copy(a).addScaledVector(nv, -2 * BEND * u);
        dv.copy(sv).addScaledVector(nv, FOLD * (v / av));
        const n = new THREE.Vector3().crossVectors(dv, du).normalize();
        nrm.push(n.x, n.y, n.z);
        leaf.push(u, v, L, w - Math.abs(v));
      }
    }
    for (let i = 0; i < NU; i++)
      for (let j = 0; j < NV; j++) {
        const q = base + i * (NV + 1) + j;
        idx.push(q, q + NV + 1, q + 1, q + 1, q + NV + 1, q + NV + 2);
      }
    base += (NU + 1) * (NV + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("aLeaf", new THREE.Float32BufferAttribute(leaf, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

const VS = /* glsl */ `
attribute vec4 aLeaf;
varying vec4 vLeaf;
varying vec3 vN;
varying vec3 vW;
void main(){
  vLeaf = aLeaf;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// the old leafFrag's shadeBlade, per pixel on the mesh
const FS = /* glsl */ `
uniform vec3 uStar;
uniform vec3 uKey;
uniform float uFade;
uniform float uGrain;
varying vec4 vLeaf;
varying vec3 vN;
varying vec3 vW;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float sq(float x){ return x * x; }
void main(){
  // the grainy start: whole screen-pixel cells drop out while uGrain is above their own value
  if (uGrain > 0.0 && hash(floor(gl_FragCoord.xy / 3.0)) < uGrain) discard;
  float u = vLeaf.x, v = vLeaf.y, L = vLeaf.z, e = vLeaf.w;
  float sN = u / L;
  vec3 rd = normalize(vW - cameraPosition);
  vec3 n = normalize(vN);
  vec3 nv = dot(n, rd) < 0.0 ? n : -n;
  float mid = exp(-sq(v / (0.004 + 0.006 * (1.0 - sN))));
  float lat = pow(abs(sin((u - abs(v) * 1.5) * 34.0)), 22.0) * smoothstep(0.0, 0.012, e) * smoothstep(0.002, 0.012, abs(v));
  float vein = max(mid, lat * 0.6);
  vec3 Ls = normalize(uStar - vW);
  float back = clamp(-dot(nv, Ls), 0.0, 1.0);
  float fwd = pow(clamp(dot(rd, Ls), 0.0, 1.0), 10.0);
  vec3 lime = vec3(0.42, 0.78, 0.16);
  vec3 trans = lime * (0.5 * back + 4.5 * fwd) * (1.0 - 0.65 * vein) * (0.8 + 0.4 * noise(vec2(u, v) * 42.0));
  vec3 base = mix(vec3(0.035, 0.1, 0.022), vec3(0.075, 0.16, 0.04), sN);
  vec3 K = normalize(uKey);
  float kd = max(dot(nv, K), 0.0);
  vec3 c = base * (0.18 + 1.25 * kd) * vec3(1.0, 0.93, 0.82) + vec3(0.05, 0.09, 0.02) * vein * kd;
  c += vec3(1.0, 0.92, 0.78) * 0.35 * pow(max(dot(nv, normalize(K - rd)), 0.0), 50.0);
  c += trans;
  float edge = 1.0 - smoothstep(0.0, 0.0065, e);
  c += vec3(1.0, 0.86, 0.55) * edge * (0.5 + 2.6 * fwd) * 1.1;
  // filmic finish, so the backlit blade glows without burning out
  c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  gl_FragColor = vec4(c, uFade);
}`;

const STALK_FS = /* glsl */ `
uniform vec3 uKey;
uniform float uFade;
uniform float uGrain;
varying vec3 vN;
varying vec3 vW;
float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  if (uGrain > 0.0 && hash2(floor(gl_FragCoord.xy / 3.0)) < uGrain) discard;
  vec3 n = normalize(vN);
  vec3 rd = normalize(vW - cameraPosition);
  float rim = pow(1.0 - abs(dot(n, rd)), 3.0);
  vec3 c = vec3(0.05, 0.12, 0.03) * (0.25 + max(dot(n, normalize(uKey)), 0.0)) + vec3(0.45, 0.8, 0.2) * rim * 0.9;
  gl_FragColor = vec4(c, uFade);
}`;
const STALK_VS = /* glsl */ `
varying vec3 vN;
varying vec3 vW;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export type RealLeaf = {
  group: THREE.Group;
  /** star: where the light behind the leaf is (world space); key: the front light's direction */
  update: (star: THREE.Vector3, key: THREE.Vector3, fade?: number, grain?: number) => void;
  dispose: () => void;
};

export function createRealLeaf(small: boolean): RealLeaf {
  const group = new THREE.Group();
  const uStar = { value: new THREE.Vector3(0, 0.3, -1.4) };
  const uKey = { value: new THREE.Vector3(0.5, 0.55, 0.9) };
  const uFade = { value: 1 };
  const uGrain = { value: 0 };
  const blade = bladeGeometry(small);
  const bladeMat = new THREE.ShaderMaterial({ uniforms: { uStar, uKey, uFade, uGrain }, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, transparent: true });
  const blades = new THREE.Mesh(blade, bladeMat);
  group.add(blades);
  // the stalk: from the hub down and a little back, as in the old leaf
  const path = new THREE.LineCurve3(new THREE.Vector3(0, 0.02, 0), new THREE.Vector3(0.04, -0.95, 0.16));
  const stalk = new THREE.TubeGeometry(path, 12, 0.013, 10, false);
  const stalkMat = new THREE.ShaderMaterial({ uniforms: { uKey, uFade, uGrain }, vertexShader: STALK_VS, fragmentShader: STALK_FS, transparent: true });
  group.add(new THREE.Mesh(stalk, stalkMat));
  return {
    group,
    update(star, key, fade = 1, grain = 0) {
      uStar.value.copy(star);
      uKey.value.copy(key);
      uFade.value = fade;
      uGrain.value = grain;
      group.visible = fade > 0.002;
    },
    dispose() {
      blade.dispose();
      stalk.dispose();
      bladeMat.dispose();
      stalkMat.dispose();
    },
  };
}

/**
 * The previous site's leaf as a stand-in for the home scene's glass leaf (the user's request, 2 Dec 2026): the same
 * outer shape (hub at the origin, top leaflet reaching `top`), driven the same way (update(t, fade, grain)). Its
 * star stays behind it as seen from the camera, wherever the scene moves or turns it.
 */
export function createRealCreature(small: boolean, top: number) {
  const leaf = createRealLeaf(small);
  const group = new THREE.Group();
  leaf.group.scale.setScalar(top / REAL_LEAF_TOP);
  group.add(leaf.group);
  const at = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const star = new THREE.Vector3();
  const key = new THREE.Vector3(0.5, 0.55, 0.9);
  return {
    group,
    update(_t: number, fade: number, grain = 0) {
      group.updateWorldMatrix(true, false);
      group.getWorldPosition(at);
      group.getWorldScale(sc);
      const s = sc.x * top;
      star.set(at.x + 0.05 * s, at.y + 0.45 * s, at.z - 1.4 * s);
      leaf.update(star, key, fade, grain);
    },
    dispose: leaf.dispose,
  };
}
