import * as THREE from "three";

/**
 * The jellyfish (reference: the Noomo Labs hero) as a living constellation: a starlight, violet and
 * nebula-blue bell with a gold rim, four frilled oral arms and long trailing tentacles that lag behind its swimming. Additive,
 * so it glows over the headline. Built as a group for the shared stage scene.
 */

const BELL_VS = /* glsl */ `
uniform float uTime;
uniform float uPulse;
varying vec3 vN;
varying vec3 vView;
varying vec3 vPos;
varying float vRim;
void main(){
  vec3 p = position;
  float h = clamp(p.y, 0.0, 1.0);
  float rim = 1.0 - h;
  p.xz *= 1.0 - 0.17 * uPulse * rim * rim;
  p.y *= 0.74 + 0.1 * uPulse;
  float ang = atan(p.z, p.x);
  p.y += rim * rim * 0.055 * sin(ang * 16.0 + uTime * 2.2);
  p += normal * 0.018 * sin(ang * 7.0 + p.y * 7.0 + uTime * 1.4);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * normal);
  vView = normalize(-mv.xyz);
  vPos = p;
  vRim = rim;
  gl_Position = projectionMatrix * mv;
}`;

const BELL_FS = /* glsl */ `
uniform float uTime;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uLime;
uniform float uBright;
uniform float uFade;
varying vec3 vN;
varying vec3 vView;
varying vec3 vPos;
varying float vRim;
void main(){
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  float f = pow(1.0 - abs(dot(n, vView)), 2.0);
  float t = f * 0.7 + vPos.y * 0.6 + 0.12 * sin(uTime * 0.4);
  vec3 iri = 0.5 + 0.5 * cos(6.2831 * (t + vec3(0.0, 0.3, 0.62)));
  vec3 base = mix(uA, uB, clamp(vPos.y * 1.3, 0.0, 1.0));
  float ang = atan(vPos.z, vPos.x);
  float canal = smoothstep(0.9, 1.0, abs(sin(ang * 4.0)));
  vec3 col = base * 0.1 + mix(base, iri, 0.45) * f * 1.35 + uLime * pow(vRim, 6.0) * 0.7 + base * canal * 0.3 * (1.0 - vRim);
  float a = (0.035 + f * 0.8 + canal * 0.06) * uBright * uFade;
  gl_FragColor = vec4(col * a, a);
}`;

const ARM_VS = /* glsl */ `
uniform float uTime;
uniform float uPulse;
uniform float uK;
varying vec2 vUv;
varying float vDepth;
void main(){
  vUv = uv;
  vec3 p = position;
  float d = 1.0 - uv.y;
  p.x *= 1.0 - 0.6 * d;
  p.x += sin(d * 5.0 - uTime * 1.6 + uK * 1.7) * 0.16 * d;
  p.z += cos(d * 4.0 - uTime * 1.2 + uK) * 0.12 * d;
  p.x += sin(d * 22.0 + uTime * 3.0 + uK) * 0.03 * d;
  p.y *= 0.96 + 0.05 * uPulse;
  vDepth = d;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const ARM_FS = /* glsl */ `
uniform vec3 uA;
uniform vec3 uB;
uniform float uFade;
varying vec2 vUv;
varying float vDepth;
void main(){
  float edge = 1.0 - abs(vUv.x - 0.5) * 2.0;
  float ruffle = 0.75 + 0.25 * sin(vUv.y * 23.0 + sin(vUv.y * 7.0) * 2.0);
  float fold = smoothstep(0.0, 0.35, edge) * (0.6 + 0.4 * smoothstep(0.7, 0.2, edge));
  float a = fold * (1.0 - vDepth * 0.9) * 0.13 * ruffle * uFade;
  vec3 col = mix(uB, uA, vDepth) * 1.2;
  gl_FragColor = vec4(col * a, a);
}`;

const TENT_VS = /* glsl */ `
uniform float uTime;
uniform float uPulse;
uniform vec2 uDrift;
attribute float aT;
attribute float aAng;
attribute float aLen;
attribute float aSeed;
varying float vT;
varying float vSeed;
void main(){
  float rimR = 0.9 * (1.0 - 0.17 * uPulse);
  vec3 p = vec3(cos(aAng) * rimR, -0.05, sin(aAng) * rimR);
  float t = aT;
  p.y -= t * aLen;
  p.xz *= 1.0 - 0.35 * t;
  p.x += sin(t * 6.0 - uTime * 1.5 + aSeed * 6.283) * 0.13 * t;
  p.z += cos(t * 5.0 - uTime * 1.2 + aSeed * 3.1) * 0.13 * t;
  p.xy += uDrift * t * t * 1.6;
  vT = t;
  vSeed = aSeed;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = (1.6 + 2.2 * step(0.93, fract(aSeed * 91.7 + t * 13.0))) * (8.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;

const TENT_FS = /* glsl */ `
uniform vec3 uA;
uniform vec3 uLime;
uniform float uPoints;
uniform float uFade;
varying float vT;
varying float vSeed;
void main(){
  if (uPoints > 0.5) {
    vec2 c = gl_PointCoord - 0.5;
    if (dot(c, c) > 0.25) discard;
  }
  float a = (1.0 - vT) * (1.0 - vT) * (uPoints > 0.5 ? 0.5 : 0.32) * uFade;
  vec3 col = mix(uA, uLime, step(0.75, fract(vSeed * 7.3)) * 0.8);
  gl_FragColor = vec4(col * a, a);
}`;

const additive = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
} as const;

export type Jelly = { group: THREE.Group; update: (t: number, fade: number) => void; dispose: () => void };

export function createJelly(small: boolean): Jelly {
  const group = new THREE.Group();
  const uTime = { value: 0 };
  const uPulse = { value: 0 };
  const uFade = { value: 1 };
  const uDrift = { value: new THREE.Vector2() };
  const common = {
    uTime,
    uPulse,
    uFade,
    uDrift,
    // starlight white, violet and nebula blue in the bell, the gold accent at the rim (project brief)
    uA: { value: new THREE.Color(0.55, 0.72, 1.0) },
    uB: { value: new THREE.Color(0.76, 0.64, 1.0) },
    uLime: { value: new THREE.Color(1.0, 0.82, 0.55) },
  };
  const mats: THREE.ShaderMaterial[] = [];

  const bellGeo = new THREE.SphereGeometry(1, 112, 56, 0, Math.PI * 2, 0, Math.PI * 0.53);
  const bell = new THREE.ShaderMaterial({ uniforms: { ...common, uBright: { value: 1 } }, vertexShader: BELL_VS, fragmentShader: BELL_FS, side: THREE.DoubleSide, ...additive });
  const inner = new THREE.ShaderMaterial({ uniforms: { ...common, uBright: { value: 0.35 } }, vertexShader: BELL_VS, fragmentShader: BELL_FS, side: THREE.DoubleSide, ...additive });
  const b2 = new THREE.Mesh(bellGeo, inner);
  b2.scale.setScalar(0.55);
  b2.position.y = 0.08;
  group.add(new THREE.Mesh(bellGeo, bell), b2);
  mats.push(bell, inner);

  for (let k = 0; k < 4; k++) {
    const geo = new THREE.PlaneGeometry(0.34, 2.6, 1, 80);
    geo.translate(0, -1.3, 0);
    const m = new THREE.ShaderMaterial({ uniforms: { ...common, uK: { value: k } }, vertexShader: ARM_VS, fragmentShader: ARM_FS, side: THREE.DoubleSide, ...additive });
    const arm = new THREE.Mesh(geo, m);
    arm.rotation.y = (k / 4) * Math.PI + 0.35;
    group.add(arm);
    mats.push(m);
  }

  const N = small ? 22 : 34;
  const SEG = 90;
  const aT: number[] = [], aAng: number[] = [], aLen: number[] = [], aSeed: number[] = [], pos: number[] = [], idx: number[] = [];
  for (let i = 0; i < N; i++) {
    const ang = (i / N) * Math.PI * 2 + Math.random() * 0.08;
    const len = 3.2 + Math.random() * 2.2;
    const seed = Math.random();
    for (let s = 0; s <= SEG; s++) {
      aT.push(s / SEG);
      aAng.push(ang);
      aLen.push(len);
      aSeed.push(seed);
      pos.push(0, 0, 0);
      if (s < SEG) idx.push(i * (SEG + 1) + s, i * (SEG + 1) + s + 1);
    }
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  tg.setAttribute("aT", new THREE.Float32BufferAttribute(aT, 1));
  tg.setAttribute("aAng", new THREE.Float32BufferAttribute(aAng, 1));
  tg.setAttribute("aLen", new THREE.Float32BufferAttribute(aLen, 1));
  tg.setAttribute("aSeed", new THREE.Float32BufferAttribute(aSeed, 1));
  tg.setIndex(idx);
  tg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -2.5, 0), 6);
  const lines = new THREE.ShaderMaterial({ uniforms: { ...common, uPoints: { value: 0 } }, vertexShader: TENT_VS, fragmentShader: TENT_FS, ...additive });
  const pts = new THREE.ShaderMaterial({ uniforms: { ...common, uPoints: { value: 1 } }, vertexShader: TENT_VS, fragmentShader: TENT_FS, ...additive });
  group.add(new THREE.LineSegments(tg, lines), new THREE.Points(tg, pts));
  mats.push(lines, pts);
  group.rotation.x = 0.18;

  const prev = new THREE.Vector3();
  let first = true;
  return {
    group,
    update(t, fade) {
      uTime.value = t;
      uPulse.value = Math.pow(0.5 + 0.5 * Math.sin(t * 1.55), 2.2);
      uFade.value = fade;
      group.visible = fade > 0.002;
      const p = group.position;
      if (first) {
        prev.copy(p);
        first = false;
      }
      const v = new THREE.Vector2(prev.x - p.x, prev.y - p.y).multiplyScalar(18);
      uDrift.value.lerp(v, 0.06);
      prev.copy(p);
    },
    dispose() {
      mats.forEach((m) => m.dispose());
      bellGeo.dispose();
      tg.dispose();
    },
  };
}
