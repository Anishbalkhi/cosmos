import * as THREE from "three";

/**
 * The range's light (DotDNA reference, the "Know your assets" beam): a narrow shaft of the product's colour
 * that flares into a bright pool at the floor, a plinth ring the pouch stands over (an outer glowing ellipse
 * and an inner dashed one that slowly turns), and motes rising up the shaft. When one pouch hands over to the
 * next, the light swells and the motes burst out, as the outgoing pouch dissolves into them.
 */
const BEAM_VS = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const BEAM_FS = /* glsl */ `
uniform vec3 uC;
uniform float uA;
uniform float uTime;
uniform float uSwap;
uniform float uAspect;
varying vec2 vUv;
const float FOOT = 0.2;
void main(){
  float x = (vUv.x * 2.0 - 1.0) * uAspect;
  float y = vUv.y;
  float h = y - FOOT;
  // the shaft: a hair-thin core at the top, flaring into the pool at the floor
  // (x is in half-heights of the plane, y in heights: the plinth is about the pouch's width and a little more)
  float w = 0.03 + 0.3 * exp(-max(h, 0.0) * 14.0);
  float shaft = exp(-pow(x / w, 2.0)) * smoothstep(1.0, 0.45, y) * smoothstep(-0.01, 0.01, h);
  // faint streaks of light travelling up it
  shaft *= 0.8 + 0.2 * sin(y * 26.0 - uTime * 3.2 + x * 9.0);
  float core = exp(-pow(x / (w * 0.28), 2.0)) * shaft;
  // the pool of light on the floor
  float pool = exp(-pow(length(vec2(x / 0.55, h / 0.04)), 2.0) * 1.6);
  // the plinth: an outer glowing ellipse, brighter on its front arc
  float e = length(vec2(x / 0.4, h / 0.032));
  float ring = exp(-pow((e - 1.0) * 14.0, 2.0)) * mix(0.45, 1.0, step(h, 0.0));
  // and an inner dashed ellipse, slowly turning
  float e2 = length(vec2(x / 0.28, h / 0.022));
  float ang = atan(h / 0.022, x / 0.28);
  float dash = step(0.45, fract(ang * 3.8197 + uTime * 0.12));
  float ring2 = exp(-pow((e2 - 1.0) * 22.0, 2.0)) * dash * 0.55;
  float I = shaft * 0.55 + core * 0.9 + pool * 0.75 + ring * 0.9 + ring2;
  I *= 1.0 + uSwap * 0.9;
  vec3 col = mix(uC, vec3(1.0, 0.97, 0.9), clamp(core * 0.8 + pool * 0.35, 0.0, 1.0));
  gl_FragColor = vec4(col, clamp(I, 0.0, 1.0) * uA);
}`;

const MOTE_VS = /* glsl */ `
attribute vec3 aSeed;
uniform float uTime;
uniform float uSwap;
uniform float uPx;
uniform float uW;
uniform float uH;
varying float vA;
void main(){
  // each mote rises up the shaft and drifts in toward it as it climbs
  float k = fract(aSeed.y + uTime * (0.035 + aSeed.z * 0.05));
  float spread = (0.18 + 0.82 * (1.0 - k)) * (1.0 + uSwap * 1.6);
  vec3 p = vec3((aSeed.x - 0.5) * uW * spread, k * uH, (aSeed.z - 0.5) * 0.6);
  p.x += sin(uTime * 0.8 + aSeed.y * 30.0) * 0.03;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vA = smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.6, 1.0, k)) * (0.35 + 0.65 * uSwap + 0.3 * aSeed.z);
  gl_PointSize = uPx * (0.004 + 0.007 * aSeed.z) * (1.0 + uSwap) / -mv.z * 10.0;
}`;
const MOTE_FS = /* glsl */ `
uniform vec3 uC;
uniform float uA;
varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(mix(uC, vec3(1.0), 0.45), a * a * vA * uA);
}`;

export function createBeam(small: boolean) {
  const group = new THREE.Group();
  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color() }, uA: { value: 0 }, uTime: { value: 0 }, uSwap: { value: 0 }, uAspect: { value: 1 } },
    vertexShader: BEAM_VS,
    fragmentShader: BEAM_FS,
    ...additive,
  });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), beamMat);
  beam.renderOrder = -1;
  group.add(beam);

  const N = small ? 140 : 260;
  const seeds = new Float32Array(N * 3);
  for (let i = 0; i < N * 3; i++) seeds[i] = Math.random();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));
  const moteMat = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color() }, uA: { value: 0 }, uTime: { value: 0 }, uSwap: { value: 0 }, uPx: { value: 900 }, uW: { value: 1 }, uH: { value: 1 } },
    vertexShader: MOTE_VS,
    fragmentShader: MOTE_FS,
    ...additive,
  });
  const motes = new THREE.Points(g, moteMat);
  motes.frustumCulled = false;
  group.add(motes);

  return {
    object: group,
    setPx: (px: number) => (moteMat.uniforms.uPx.value = px),
    /** foot: where the pouch stands; w: the plinth's width; h: how far the light reaches up */
    update(v: { t: number; foot: THREE.Vector3; w: number; h: number; colour: THREE.Color; show: number; swap: number }) {
      // the plane: the foot sits a fifth of the way up it
      const pw = v.w * 1.6;
      beam.scale.set(pw, v.h, 1);
      beam.position.set(v.foot.x, v.foot.y + v.h * 0.3, v.foot.z - 0.6);
      const bu = beamMat.uniforms;
      bu.uC.value.copy(v.colour);
      bu.uA.value = v.show;
      bu.uTime.value = v.t;
      bu.uSwap.value = v.swap;
      bu.uAspect.value = pw / v.h;
      motes.position.set(v.foot.x, v.foot.y, v.foot.z - 0.2);
      const mu = moteMat.uniforms;
      mu.uC.value.copy(v.colour);
      mu.uA.value = v.show;
      mu.uTime.value = v.t;
      mu.uSwap.value = v.swap;
      mu.uW.value = v.w;
      mu.uH.value = v.h * 0.75;
      group.visible = v.show > 0.002;
    },
    dispose() {
      beam.geometry.dispose();
      beamMat.dispose();
      g.dispose();
      moteMat.dispose();
    },
  };
}
