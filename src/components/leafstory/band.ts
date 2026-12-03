import * as THREE from "three";

/**
 * The leaf story's background from its second section on: the sweeping curved band of the old manifesto valley
 * (the user's reference image, 2 Dec 2026), remade in space. Instead of flowers it is a ring of stars seen at a slant,
 * so it sweeps down from the top left and up to the right, widening as it comes closer; a comet of light runs along
 * its inner edge. Mostly white, with orange and warm amber kept to about a tenth. The stars flow slowly round the
 * ring, faster as you scroll, and each one twinkles.
 */
const VS = /* glsl */ `
uniform float uTime;
uniform float uFlow;
uniform float uPx;
uniform float uHead;
attribute vec4 aRing;   // angle, radial offset (across the band), height (its thickness), seed
attribute vec3 aColor;
attribute float aSize;
varying vec3 vColor;
varying float vA;
varying float vStar;
const float R = 7.0;
void main(){
  float th = aRing.x + uFlow;
  float off = aRing.y;
  float sd = aRing.w;
  vec3 p = vec3((R + off) * cos(th), aRing.z, (R + off) * sin(th));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float depth = -mv.z;
  gl_Position = projectionMatrix * mv;
  // each star twinkles on its own beat
  float tw = 0.55 + 0.45 * sin(uTime * (0.8 + sd * 2.2) + sd * 40.0);
  // the comet: a bright stretch running along the band's inner edge
  float inner = 1.0 - smoothstep(-1.75, -1.35, off);
  float d = mod(th - uHead + 3.14159, 6.28318) - 3.14159;
  float comet = inner * exp(-d * d / 0.08) * (d < 0.0 ? 1.0 : 0.25);
  gl_PointSize = aSize * uPx / depth * (1.0 + 1.6 * comet);
  vColor = mix(aColor, vec3(1.0, 0.94, 0.82), comet);
  vA = tw * (0.55 + 0.45 * smoothstep(26.0, 6.0, depth)) + comet * 1.8;
  vStar = step(0.93, sd);
}`;

const FS = /* glsl */ `
uniform float uFade;
varying vec3 vColor;
varying float vA;
varying float vStar;
void main(){
  vec2 q = gl_PointCoord - 0.5;
  float r = length(q);
  float a = smoothstep(0.5, 0.0, r);
  a *= a;
  // the brightest few have the four points of a star
  float spikes = vStar * (exp(-abs(q.x) * 40.0) + exp(-abs(q.y) * 40.0)) * smoothstep(0.5, 0.1, r) * 0.7;
  gl_FragColor = vec4(vColor * (a + spikes), (a + spikes) * vA * uFade);
}`;

export type StarBand = { object: THREE.Object3D; update: (t: number, scroll: number, fade: number) => void; setPx: (px: number) => void; dispose: () => void };

export function createStarBand(small: boolean): StarBand {
  const N = small ? 9000 : 20000;
  const ring: number[] = [];
  const col: number[] = [];
  const size: number[] = [];
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const white = new THREE.Color(0.95, 0.96, 1.0);
  const warm = new THREE.Color(1.0, 0.8, 0.55);
  const orange = new THREE.Color(1.0, 0.42, 0.1);
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const th = rnd() * Math.PI * 2;
    // denser towards the inner edge, where the comet runs, and thinning out to the outside
    const off = -1.7 + Math.pow(rnd(), 2.4) * 2.8;
    const h = (rnd() - 0.5) * (0.5 + 0.35 * (off + 1.7));
    const sd = rnd();
    ring.push(th, off, h, sd);
    const k = rnd();
    c.copy(k < 0.1 ? orange : k < 0.24 ? warm : white).multiplyScalar(0.7 + rnd() * 0.3);
    col.push(c.r, c.g, c.b);
    size.push((sd > 0.93 ? 0.3 : 0.1 + rnd() * 0.12) * (off < -1.4 ? 1.35 : 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
  g.setAttribute("aRing", new THREE.Float32BufferAttribute(ring, 4));
  g.setAttribute("aColor", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("aSize", new THREE.Float32BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uFlow: { value: 0 }, uPx: { value: 900 }, uHead: { value: 0 }, uFade: { value: 0 } },
    vertexShader: VS,
    fragmentShader: FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  // the ring, tipped so it is seen at a slant and sweeps across the screen as a curve
  const holder = new THREE.Group();
  holder.add(pts);
  // tipped so it sweeps down from the top left into a deep curve and up to the right (the reference's shape)
  const baseX = small ? 1.4 : 3.4;
  holder.position.set(baseX, small ? 0 : 0.3, -7);
  holder.rotation.set(-1.08, 0.65, 0.72);
  return {
    object: holder,
    update(t, scroll, fade) {
      mat.uniforms.uTime.value = t;
      // the stars drift round the band, and scrolling carries them on
      mat.uniforms.uFlow.value = t * 0.012 + scroll * 0.35;
      mat.uniforms.uHead.value = t * 0.35 + scroll * 1.2;
      mat.uniforms.uFade.value = fade;
      pts.visible = fade > 0.002;
      // the band leans a little differently in each section
      // and slides away from each screen's words: left when they are on the right (every second screen), a little
      // right when they are on the left
      const near = (c: number) => Math.max(0, 1 - Math.abs(scroll - c));
      const ease = (k: number) => k * k * (3 - 2 * k);
      let slide = 0;
      for (let c = 2; c <= 9; c++) slide += c % 2 === 0 ? -(small ? 0.8 : 4.2) * ease(near(c)) : (small ? 0.2 : 1.2) * ease(near(c));
      holder.position.x = baseX + slide;
      holder.rotation.z = 0.72 + Math.sin(scroll * 1.1) * 0.1;
      holder.rotation.x = -1.08 + Math.sin(scroll * 0.7) * 0.05;
    },
    setPx(px) {
      mat.uniforms.uPx.value = px;
    },
    dispose() {
      g.dispose();
      mat.dispose();
    },
  };
}
