import * as THREE from "three";

/**
 * The hero's creature: one large cannabis fan leaf, the Cosmos mark made into a detailed 3D object, moving
 * the way the Noomo Labs jellyfish did:
 *   - the pulse: on every beat the leaflets spread and curl back, then relax (the bell's contraction); the
 *     beat ripples out from the top leaflet to the smallest ones
 *   - the swim: the scene lifts it on each beat, sways and turns it slowly in 3D and lets it follow the cursor
 * Seven leaflets at the logo's exact angles and lengths (so it settles into the headline's O as the mark),
 * each a long serrated blade folded along a raised midrib, with veins, solid green shading, a gold edge and
 * a glassy rim, on a short stalk.
 */

// the logo's leaflets (LeafMark): angle in degrees (90 = straight up) and relative length
const LEAFLETS: [number, number][] = [
  [90, 1],
  [42, 0.88],
  [138, 0.88],
  [-10, 0.7],
  [190, 0.7],
  [-45, 0.48],
  [225, 0.48],
];
/** length of the top leaflet at scale 1, in scene units (the logo's leaflet length is 1) */
export const LEAF_TOP = 1.5;

const BLADE_VS = /* glsl */ `
uniform float uTime;
attribute float aAng;
attribute float aLen;
attribute float aK;
attribute float aDelay;
varying float vT;
varying float vU;
varying vec3 vView;
void main(){
  float pulse = pow(0.5 + 0.5 * sin(uTime * 1.55 - aDelay), 2.2);
  float t = position.y + 0.5;                  // 0 at the hub, 1 at the tip
  float u = position.x * 2.0;                  // -1 .. 1 across the blade
  float L = aLen;
  // lanceolate: a narrow neck, widest a third of the way out, a long taper to a fine tip
  float w = L * 0.115 * pow(sin(3.14159 * pow(t, 0.7)), 0.9);
  w *= 0.2 + 0.8 * smoothstep(0.0, 0.08, t);
  // saw teeth along both edges, leaning toward the tip
  float saw = fract(t * 22.0 + 0.3);
  w *= 1.0 - 0.2 * (1.0 - saw) * smoothstep(0.1, 0.22, t) * (1.0 - smoothstep(0.9, 1.0, t));
  vec3 p = vec3(u * w, t * L, 0.0);
  // folded along the midrib (edges forward), a raised rib, arched back along its length (more on each beat)
  p.z += abs(u) * w * 0.38;
  p.z += L * 0.012 * (1.0 - smoothstep(0.0, 0.12, abs(u))) * (1.0 - t);
  p.z -= L * t * t * (0.14 + 0.16 * pulse);
  // the tips flutter
  p.z += sin(t * 7.0 - uTime * 2.2 + aK * 1.3) * 0.03 * L * t * t;
  p.x += sin(t * 5.0 - uTime * 1.6 + aK) * 0.02 * L * t * t;
  // fanned out to its angle, a little wider on the beat; side and lower leaflets droop back
  float a = aAng * (1.0 + 0.08 * pulse);
  float c = cos(a), s = sin(a);
  p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  p.z -= abs(sin(aAng)) * t * L * 0.2;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vT = t;
  vU = u;
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const BLADE_FS = /* glsl */ `
uniform float uTime;
uniform float uFade;
uniform float uGrain;
uniform vec3 uLeaf;
uniform vec3 uDeep;
uniform vec3 uPale;
uniform vec3 uGold;
uniform vec3 uViolet;
varying float vT;
varying float vU;
varying vec3 vView;
void main(){
  // grainy: only dots on a screen-space grid draw, growing until they join up (uGrain 1 = fine dots, 0 = solid)
  if (uGrain > 0.001 && length(fract(gl_FragCoord.xy / 7.0) - 0.5) > mix(0.75, 0.22, uGrain)) discard;
  vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
  vec3 v = normalize(-vView);
  if (dot(n, v) < 0.0) n = -n;
  float f = pow(1.0 - abs(dot(n, v)), 1.8);
  // soft light from the upper left gives the blade its form
  float light = 0.35 + 0.65 * max(dot(n, normalize(vec3(-0.4, 0.6, 0.7))), 0.0);
  // the body: deep green at the neck and along the fold, the logo's green across the blade, paler to the tip
  float across = abs(vU);
  vec3 body = mix(uDeep, uLeaf, smoothstep(0.0, 0.55, across) * 0.6 + 0.4 * smoothstep(0.0, 0.25, vT));
  body = mix(body, uPale, smoothstep(0.55, 1.0, vT) * 0.35);
  // the midrib, and side veins running out toward the edge and the tip
  float mid = 1.0 - smoothstep(0.03, 0.09, across);
  float veins = smoothstep(0.86, 1.0, sin(vT * 34.0 - across * 7.0)) * smoothstep(0.1, 0.25, across) * (1.0 - across) * smoothstep(0.06, 0.2, vT);
  float edge = smoothstep(0.82, 1.0, across);
  float tip = smoothstep(0.9, 1.0, vT);
  // a thin-film sheen on the rim, like glass
  vec3 iri = 0.5 + 0.5 * cos(6.2831 * (f * 0.7 + vT * 0.4 + uTime * 0.05 + vec3(0.0, 0.33, 0.67)));
  vec3 col = body * light * 0.9
           + uPale * (mid * 0.45 + veins * 0.22)
           + uGold * (edge * 0.35 + tip * 0.5)
           + mix(uLeaf, iri, 0.5) * f * 0.9
           + uViolet * f * 0.18;
  float a = (0.62 + f * 0.3 + mid * 0.1) * uFade;
  gl_FragColor = vec4(col * a, a);
}`;

const STEM_VS = /* glsl */ `
varying vec3 vN;
varying vec3 vView;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const STEM_FS = /* glsl */ `
uniform vec3 uLeaf;
uniform vec3 uDeep;
uniform float uFade;
uniform float uGrain;
varying vec3 vN;
varying vec3 vView;
void main(){
  if (uGrain > 0.001 && length(fract(gl_FragCoord.xy / 7.0) - 0.5) > mix(0.75, 0.22, uGrain)) discard;
  float f = pow(1.0 - abs(dot(normalize(vN), vView)), 1.5);
  vec3 col = mix(uDeep, uLeaf * 1.2, f);
  float a = (0.6 + 0.35 * f) * uFade;
  gl_FragColor = vec4(col * a, a);
}`;

// glass: light over the night sky, and it covers the white letters it passes in front of
const glass = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
} as const;

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,0.9)");
  grd.addColorStop(0.3, "rgba(255,255,255,0.3)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** all seven leaflets as strips of one grid, merged so the leaf is a single draw */
function fanGeometry(small: boolean) {
  const SX = small ? 8 : 12;
  const SY = small ? 72 : 120;
  const pos: number[] = [], ang: number[] = [], len: number[] = [], k: number[] = [], del: number[] = [], idx: number[] = [];
  LEAFLETS.forEach(([deg, l], b) => {
    const o = pos.length / 3;
    // the beat starts in the top leaflet and ripples out to the smallest
    const delay = Math.ceil(b / 2) * 0.22;
    for (let y = 0; y <= SY; y++)
      for (let x = 0; x <= SX; x++) {
        pos.push(x / SX - 0.5, y / SY - 0.5, 0);
        ang.push(((deg - 90) * Math.PI) / 180);
        len.push(l * LEAF_TOP);
        k.push(b * 1.7);
        del.push(delay);
      }
    for (let y = 0; y < SY; y++)
      for (let x = 0; x < SX; x++) {
        const a = o + y * (SX + 1) + x;
        const c = a + SX + 1;
        idx.push(a, c, a + 1, a + 1, c, c + 1);
      }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aAng", new THREE.Float32BufferAttribute(ang, 1));
  g.setAttribute("aLen", new THREE.Float32BufferAttribute(len, 1));
  g.setAttribute("aK", new THREE.Float32BufferAttribute(k, 1));
  g.setAttribute("aDelay", new THREE.Float32BufferAttribute(del, 1));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, LEAF_TOP * 0.3, 0), LEAF_TOP * 1.2);
  return g;
}

export type Creature = { group: THREE.Group; update: (t: number, fade: number, grain?: number) => void; dispose: () => void };

export function createLeaf(small: boolean): Creature {
  const group = new THREE.Group();
  const uTime = { value: 0 };
  const uFade = { value: 1 };
  const uGrain = { value: 0 };
  const colours = {
    uLeaf: { value: new THREE.Color("#9fc657") },
    uDeep: { value: new THREE.Color(0.12, 0.26, 0.1) },
    uPale: { value: new THREE.Color(0.88, 0.96, 0.78) },
    uGold: { value: new THREE.Color(1.0, 0.8, 0.5) },
    uViolet: { value: new THREE.Color(0.55, 0.5, 1.0) },
  };

  // the leaflets
  const fan = fanGeometry(small);
  const bladeMat = new THREE.ShaderMaterial({ uniforms: { uTime, uFade, uGrain, ...colours }, vertexShader: BLADE_VS, fragmentShader: BLADE_FS, side: THREE.DoubleSide, ...glass });
  const blades = new THREE.Mesh(fan, bladeMat);
  blades.frustumCulled = false;
  group.add(blades);

  // a short stalk curving down from the hub, tapering to the cut end
  const stalk = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, 0),
    new THREE.Vector3(0.03, -LEAF_TOP * 0.2, 0.04),
    new THREE.Vector3(0.1, -LEAF_TOP * 0.42, 0.1),
  ]);
  const stalkGeo = new THREE.TubeGeometry(stalk, 24, 1, 8, false);
  {
    const p = stalkGeo.attributes.position as THREE.BufferAttribute;
    const uv = stalkGeo.attributes.uv as THREE.BufferAttribute;
    const c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i);
      stalk.getPointAt(u, c);
      v.fromBufferAttribute(p, i).sub(c).multiplyScalar(0.03 - 0.014 * u).add(c);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    stalkGeo.computeVertexNormals();
  }
  const stalkMat = new THREE.ShaderMaterial({ uniforms: { uFade, uGrain, uLeaf: colours.uLeaf, uDeep: colours.uDeep }, vertexShader: STEM_VS, fragmentShader: STEM_FS, ...glass });
  group.add(new THREE.Mesh(stalkGeo, stalkMat));

  // a soft light where the leaflets meet
  const glowTex = glowTexture();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xd8f0b0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.3 }));
  glow.scale.set(LEAF_TOP * 1.1, LEAF_TOP * 1.1, 1);
  glow.position.set(0, LEAF_TOP * 0.12, 0.05);
  group.add(glow);

  return {
    group,
    update(t, fade, grain = 0) {
      uTime.value = t;
      uFade.value = fade;
      uGrain.value = grain;
      group.visible = fade > 0.002;
      const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 1.55), 2.2);
      glow.material.opacity = 0.3 * fade * (0.75 + 0.5 * beat);
    },
    dispose() {
      [bladeMat, stalkMat].forEach((m) => m.dispose());
      [fan, stalkGeo].forEach((g) => g.dispose());
      glowTex.dispose();
      glow.material.dispose();
    },
  };
}
