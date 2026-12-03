import * as THREE from "three";

/**
 * The night sky used across the whole site: clean black with crisp stars (the user's ask, 3 Dec 2026: no foggy
 * galaxy band, "the 2nd one is good, you can also improve it"). Stars are spread evenly, mostly small sharp points of
 * different warmths, with a few bright ones that carry a soft halo and faint four-point spikes. One group, meant to
 * sit at infinity: keep it centred on the camera.
 */
// the sky behind the stars: plain black
const SKY_VERT = /* glsl */ `
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const SKY_FRAG = /* glsl */ `
void main() {
  gl_FragColor = vec4(vec3(0.0), 1.0);
}
`;

// stars: a sharp core with a little glow; the bright few get a halo and thin spikes
const STAR_VERT = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
attribute float aSpike;
uniform float uPR;
varying vec3 vC;
varying float vSpike;
void main() {
  vC = aColor;
  vSpike = aSpike;
  gl_PointSize = aSize * uPR;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const STAR_FRAG = /* glsl */ `
varying vec3 vC;
varying float vSpike;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p) * 2.0;
  float core = exp(-d * d * mix(16.0, 70.0, vSpike));
  float halo = exp(-d * d * mix(4.0, 9.0, vSpike)) * mix(0.1, 0.22, vSpike);
  float spikes = vSpike * (exp(-abs(p.x) * 90.0) + exp(-abs(p.y) * 90.0)) * pow(max(0.0, 1.0 - d), 2.0) * 0.55;
  float a = core + halo + spikes;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vC * a, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export type Sky = { group: THREE.Group; setPixelRatio(pr: number): void; dispose(): void };

export function createSky(count = 2600): Sky {
  const sky = new THREE.Group();
  const skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(600, 48, 24),
    new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false }),
  );
  sky.add(skyMesh);
  let stars!: THREE.Points;
  {
    const r = rng(42);
    const N = count;
    const pos = new Float32Array(N * 3);
    const size = new Float32Array(N);
    const colr = new Float32Array(N * 3);
    const spike = new Float32Array(N);
    const v = new THREE.Vector3();
    const tint = [new THREE.Color("#ffffff"), new THREE.Color("#ffffff"), new THREE.Color("#dfe7ff"), new THREE.Color("#a9c1ff"), new THREE.Color("#fff0d6"), new THREE.Color("#ffd2a1")];
    for (let i = 0; i < N; i++) {
      // evenly over the whole sky
      for (;;) {
        v.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1);
        const l = v.length();
        if (l < 0.05 || l > 1) continue;
        v.divideScalar(l);
        break;
      }
      v.multiplyScalar(500);
      pos.set([v.x, v.y, v.z], i * 3);
      const m = Math.pow(r(), 4);
      const c = tint[Math.floor(r() * tint.length)];
      // about one star in seventy is a bright one with a halo and spikes
      const big = r() < 0.014;
      spike[i] = big ? 1 : 0;
      size[i] = big ? 14 + r() * 8 : 1.6 + m * 2.8;
      const b = big ? 1.1 + r() * 0.6 : 0.32 + m * 1.9;
      colr.set([c.r * b, c.g * b, c.b * b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aColor", new THREE.BufferAttribute(colr, 3));
    g.setAttribute("aSpike", new THREE.BufferAttribute(spike, 1));
    const m = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: { uPR: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    stars = new THREE.Points(g, m);
    sky.add(stars);
  }
  return {
    group: sky,
    setPixelRatio: (pr) => {
      (stars.material as THREE.ShaderMaterial).uniforms.uPR.value = pr;
    },
    dispose: () => {
      skyMesh.geometry.dispose();
      (skyMesh.material as THREE.Material).dispose();
      stars.geometry.dispose();
      (stars.material as THREE.Material).dispose();
    },
  };
}
