import { NOISE } from "./noise";

/**
 * The planets' shaders, shared by the range's planet tour (orbit/planets.ts), the manifesto's planet and the small
 * moon of the range's opening. Every surface comes from 3D noise in the planet's own space, picked by the KIND define:
 * 0 moon, 1 rust desert world, 2 ocean world with clouds, 3 lava world, 4 banded gas giant (with uRing for its rings'
 * shadow). uFade is the surface's opacity (1 where planets are opaque).
 */

// ---------------------------------------------------------------------------------------------------------------
// GLSL: a planet's surface. Lighting is done in the planet's own space, so its patterns turn with it.
// ---------------------------------------------------------------------------------------------------------------
export const PLANET_VERT = /* glsl */ `
uniform vec3 uSunW;
varying vec3 vObj;
varying vec3 vSun;
varying vec3 vView;
void main() {
  vObj = normalize(position);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  mat3 Rt = transpose(mat3(modelMatrix));
  vSun = normalize(Rt * uSunW);
  vView = Rt * (cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const PLANET_FRAG = /* glsl */ `
uniform float uTime;
uniform float uSunI;
uniform vec3 uAtmo;
uniform float uHaze;
uniform float uFade;
varying vec3 vObj;
varying vec3 vSun;
varying vec3 vView;
${NOISE}
vec3 srgb(vec3 c) { return pow(c, vec3(2.2)); }
// for scenes whose renderer has no tone mapping of its own (OWN_ACES): the same filmic curve, as a close fit
vec3 acesFit(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
// bump lighting from the height's screen-space slope (three.js's perturbNormalArb)
vec3 bump(vec3 N, vec3 pos, float H) {
  vec3 sx = dFdx(pos), sy = dFdy(pos);
  vec3 r1 = cross(sy, N), r2 = cross(N, sx);
  float det = dot(sx, r1);
  vec3 g = sign(det) * (dFdx(H) * r1 + dFdy(H) * r2);
  return normalize(abs(det) * N - g);
}
vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
#if KIND == 4
uniform vec2 uRing;
float ringDensity(float r) {
  float t = (r - uRing.x) / (uRing.y - uRing.x);
  if (t < 0.0 || t > 1.0) return 0.0;
  float d = 0.55 + 0.28 * snoise(vec3(r * 26.0, 0.5, 0.0)) + 0.17 * snoise(vec3(r * 90.0, 2.0, 0.0));
  d *= smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.9, 1.0, t));
  d *= 0.12 + 0.88 * smoothstep(0.012, 0.03, abs(t - 0.63));
  d *= mix(0.55, 1.0, smoothstep(0.2, 0.35, t));
  return clamp(d, 0.0, 1.0);
}
#endif

void main() {
  vec3 N0 = normalize(vObj);
  vec3 L = normalize(vSun);
  vec3 V = normalize(vView);
  vec3 p = vObj;
  float px = length(fwidth(vObj));
  float mu = max(dot(N0, V), 0.0);
  float ndl = dot(N0, L);
  float day = smoothstep(-0.12, 0.25, ndl);
  // relief fades out at the limb, where screen-space slopes run off the edge of the sphere
  float edge = smoothstep(0.02, 0.2, mu);
  vec3 col = vec3(0.0);
  float H = 0.0;
  vec3 alb = vec3(0.5);

#if KIND == 0
  // ---- Lunar Landing: a grey-beige moon, dark seas and craters at every size ----
  float mare = smoothstep(-0.05, 0.25, fbm(p * 1.3 + vec3(3.1, 0.4, 1.7), 4));
  H += craterLayer(p, 2.2, 0.35, 0.24, px) * (1.0 - 0.7 * mare);
  H += craterLayer(p, 6.0, 0.55, 0.22, px) * (1.0 - 0.5 * mare);
  H += craterLayer(p, 15.0, 0.65, 0.2, px);
  H += craterLayer(p, 40.0, 0.7, 0.2, px);
  H += craterLayer(p, 100.0, 0.75, 0.2, px);
  H += craterLayer(p, 240.0, 0.8, 0.2, px);
  H += fbmL(p * 14.0, 6, px * 14.0) * 0.004 - mare * 0.006;
  vec3 high = srgb(vec3(0.80, 0.77, 0.69));
  vec3 sea = srgb(vec3(0.40, 0.39, 0.37));
  alb = mix(high, sea, mare * 0.88);
  alb *= 0.82 + 0.3 * (0.5 + 0.5 * fbm(p * 7.0 + 11.0, 4)) + 0.12 * fbmL(p * 60.0, 4, px * 60.0);
  // gentle relief: the moon's dust scatters light back (Lommel-Seeliger), so slopes shade softly, not to black
  vec3 Nb = bump(N0, vObj, H * 0.95 * edge);
  float mu0 = max(dot(Nb, L), 0.0);
  float lommel = 2.0 * mu0 / (mu0 + max(mu, 0.05));
  float diff = mix(mu0, lommel, 0.6) * smoothstep(-0.02, 0.12, ndl);
  // and a faint earthshine on the night side
  col = alb * diff * uSunI + alb * 0.012 * (0.4 + 0.6 * mu);

#elif KIND == 1
  // ---- Asteroid Belt: a rust-red desert world, dark plains, worn craters, a canyon and thin ice caps ----
  vec3 q = p + 0.3 * vec3(fbm(p * 1.5 + 2.0, 4), fbm(p * 1.5 + 6.0, 4), fbm(p * 1.5 + 9.0, 4));
  float dark = smoothstep(-0.05, 0.3, fbm(q * 2.2, 5));
  vec3 c1 = srgb(vec3(0.66, 0.29, 0.17));
  vec3 c2 = srgb(vec3(0.85, 0.47, 0.29));
  vec3 c3 = srgb(vec3(0.27, 0.12, 0.07));
  alb = mix(c2, c1, smoothstep(-0.25, 0.25, fbm(p * 3.0 + 1.0, 5)));
  alb = mix(alb, c3, dark * 0.7);
  float canyon = exp(-pow(snoise(p * vec3(1.1, 2.4, 1.1) + 9.0) * 10.0, 2.0)) * (1.0 - smoothstep(0.1, 0.45, abs(p.y)));
  alb *= 1.0 - 0.4 * canyon;
  float cap = smoothstep(0.84, 0.9, abs(p.y) + 0.05 * fbm(p * 8.0, 3));
  alb = mix(alb, srgb(vec3(0.92, 0.9, 0.86)), cap);
  alb *= 0.9 + 0.2 * fbmL(p * 40.0, 4, px * 40.0);
  H += craterLayer(p, 3.0, 0.3, 0.14, px);
  H += craterLayer(p, 9.0, 0.45, 0.12, px);
  H += craterLayer(p, 24.0, 0.55, 0.1, px);
  H += fbmL(p * 10.0, 6, px * 10.0) * 0.006 - canyon * 0.012;
  vec3 Nb = bump(N0, vObj, H * 1.4 * edge);
  float mu0 = max(dot(Nb, L), 0.0) * smoothstep(-0.03, 0.08, ndl);
  col = alb * mu0 * uSunI;

#elif KIND == 2
  // ---- Space Elevator: a blue ocean world with continents, ice caps and moving clouds ----
  vec3 q = p + 0.28 * vec3(fbm(p * 2.0 + 1.3, 4), fbm(p * 2.0 + 7.1, 4), fbm(p * 2.0 + 4.2, 4));
  float n = fbm(q * 1.5, 6) + 0.04 * fbmL(p * 30.0, 3, px * 30.0);
  float land = smoothstep(0.06, 0.085, n);
  float lat = abs(p.y);
  vec3 deep = srgb(vec3(0.02, 0.07, 0.24));
  vec3 shallow = srgb(vec3(0.05, 0.26, 0.5));
  vec3 ocean = mix(deep, shallow, smoothstep(-0.12, 0.07, n));
  vec3 green = srgb(vec3(0.19, 0.31, 0.15));
  vec3 dry = srgb(vec3(0.58, 0.49, 0.33));
  float arid = smoothstep(-0.1, 0.25, fbm(p * 3.0 + 5.0, 4) + 0.35 - abs(lat - 0.3) * 1.6);
  vec3 ground = mix(green, dry, arid) * (0.8 + 0.4 * (0.5 + 0.5 * fbm(q * 18.0, 4)));
  float ice = smoothstep(0.8, 0.86, lat + 0.06 * fbm(p * 6.0, 3));
  alb = mix(ocean, ground, land);
  alb = mix(alb, srgb(vec3(0.92, 0.94, 0.97)), ice);
  H = land * fbmL(q * 8.0, 5, px * 8.0) * 0.006;
  vec3 Nb = bump(N0, vObj, H * edge);
  vec3 pc = rotY(p, uTime * 0.006);
  vec3 cw = pc + 0.35 * vec3(fbm(pc * 3.0 + 2.0, 4), fbm(pc * 3.0 + 8.0, 4), 0.0);
  float cl = smoothstep(0.12, 0.55, fbm(cw * vec3(2.2, 4.2, 2.2), 6) + 0.08 * (1.0 - smoothstep(0.0, 0.25, lat))) * 0.85;
  vec3 ps = pc - L * 0.012;
  float shade = smoothstep(0.12, 0.55, fbm((ps + 0.35 * vec3(fbm(ps * 3.0 + 2.0, 4), fbm(ps * 3.0 + 8.0, 4), 0.0)) * vec3(2.2, 4.2, 2.2), 6)) * 0.85;
  float mu0 = max(dot(Nb, L), 0.0) * smoothstep(-0.05, 0.1, ndl);
  col = alb * mu0 * uSunI * (1.0 - 0.6 * shade);
  vec3 Hh = normalize(L + V);
  float fres = 0.02 + 0.98 * pow(1.0 - mu, 5.0);
  col += uSunI * pow(max(dot(N0, Hh), 0.0), 70.0) * 0.9 * (1.0 - land) * (1.0 - ice) * (1.0 - cl) * (0.25 + fres) * step(0.0, ndl);
  col = mix(col, vec3(0.95, 0.96, 1.0) * (max(ndl, 0.0) * 0.96 + 0.01) * uSunI, cl * 0.95);

#elif KIND == 3
  // ---- Event Horizon: black basalt plates split by glowing orange cracks and lava lakes ----
  vec3 q = p + 0.2 * vec3(fbm(p * 2.0 + 3.0, 4), fbm(p * 2.0 + 5.0, 4), fbm(p * 2.0 + 8.0, 4));
  vec2 w1 = worley(q * 5.0);
  vec2 w2 = worley(q * 13.0 + 4.0);
  float act = smoothstep(-0.25, 0.25, fbm(p * 1.7 + 8.0, 4));
  float crack = (1.0 - smoothstep(0.0, 0.07, w1.y - w1.x)) + 0.6 * (1.0 - smoothstep(0.0, 0.05, w2.y - w2.x)) * act;
  float pool = smoothstep(0.32, 0.5, fbm(q * 3.0 + vec3(0.0, uTime * 0.01, 0.0), 5)) * act;
  float glow = clamp(crack * (0.35 + 0.65 * act) + pool, 0.0, 1.0);
  alb = mix(srgb(vec3(0.07, 0.065, 0.07)), srgb(vec3(0.17, 0.14, 0.13)), 0.5 + 0.5 * fbm(q * 6.0, 4));
  H = w1.x * 0.01 + fbmL(q * 9.0, 6, px * 9.0) * 0.005 - glow * 0.008;
  vec3 Nb = bump(N0, vObj, H * edge);
  float mu0 = max(dot(Nb, L), 0.0) * smoothstep(-0.03, 0.08, ndl);
  float heat = glow * (0.85 + 0.15 * sin(uTime * 0.9 + fbm(p * 4.0, 2) * 6.0));
  vec3 ecol = mix(srgb(vec3(0.55, 0.06, 0.01)), srgb(vec3(1.0, 0.45, 0.1)), smoothstep(0.2, 0.8, heat));
  ecol = mix(ecol, srgb(vec3(1.0, 0.82, 0.5)), smoothstep(0.85, 1.0, heat));
  col = alb * (1.0 - glow) * mu0 * uSunI + ecol * pow(glow, 1.6) * 2.2;

#elif KIND == 4
  // ---- Nirvana Bites: a ringed gas giant in olive, leaf green, sage, gold and cream bands, with one storm ----
  vec3 pr = rotY(p, uTime * 0.01);
  float v = p.y + 0.03 * fbm(pr * vec3(4.0, 16.0, 4.0), 5) + 0.012 * fbmL(pr * vec3(12.0, 40.0, 12.0), 4, px * 30.0);
  float t = 0.5 + 0.34 * snoise(vec3(0.0, v * 6.5, 0.5)) + 0.18 * snoise(vec3(1.3, v * 19.0, 2.1)) + 0.07 * snoise(vec3(4.0, v * 50.0, 1.0));
  vec3 olive = srgb(vec3(0.22, 0.29, 0.15));
  vec3 leaf = srgb(vec3(0.36, 0.48, 0.27));
  vec3 sage = srgb(vec3(0.58, 0.64, 0.44));
  vec3 gold = srgb(vec3(0.93, 0.76, 0.38));
  vec3 cream = srgb(vec3(0.95, 0.9, 0.76));
  alb = mix(olive, leaf, smoothstep(0.18, 0.42, t));
  alb = mix(alb, sage, smoothstep(0.44, 0.58, t));
  alb = mix(alb, gold, smoothstep(0.6, 0.74, t));
  alb = mix(alb, cream, smoothstep(0.78, 0.92, t));
  // the storm: an oval that swirls the bands around it
  vec3 sc = normalize(vec3(0.55, -0.32, 0.77));
  vec3 d = p - sc;
  float so = length(vec2(length(d.xz) * 0.55, d.y * 1.25));
  float storm = 1.0 - smoothstep(0.06, 0.13, so);
  alb = mix(alb, mix(gold, srgb(vec3(0.85, 0.55, 0.25)), 0.5 + 0.5 * sin(so * 90.0)), storm * 0.85);
  float mu0 = max(ndl, 0.0);
  col = alb * pow(mu0, 0.85) * uSunI * mix(0.55, 1.0, pow(mu, 0.35));
  // the rings' shadow across the bands
  if (abs(L.y) > 0.001) {
    float tt = -p.y / L.y;
    if (tt > 0.0) col *= 1.0 - 0.85 * ringDensity(length((p + L * tt).xz));
  }
#endif

  // a thin haze toward the limb, lit by the sun
  float rim = pow(1.0 - mu, 2.6);
  col = mix(col, uAtmo * uSunI * 0.55 * day, clamp(rim * uHaze, 0.0, 1.0));
#ifdef OWN_ACES
  col = acesFit(col * 0.8);
#endif
  gl_FragColor = vec4(col, uFade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// a glow just past the limb: a slightly larger shell, added on top
export const ATMO_VERT = /* glsl */ `
varying vec3 vN;
varying vec3 vW;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
export const ATMO_FRAG = /* glsl */ `
uniform vec3 uSunW;
uniform vec3 uColor;
uniform vec3 uDusk;
uniform float uStrength;
// for scenes whose renderer has no tone mapping of its own (OWN_ACES): the same filmic curve, as a close fit
vec3 acesFit(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
varying vec3 vN;
varying vec3 vW;
void main() {
  vec3 N = normalize(vN);
  float mu = clamp(dot(N, normalize(cameraPosition - vW)), 0.0, 1.0);
  float glow = pow(1.0 - mu, 3.0) * smoothstep(0.0, 0.22, mu);
  float s = dot(N, uSunW);
  float lit = smoothstep(-0.3, 0.45, s);
  vec3 c = mix(uColor, uDusk, (1.0 - smoothstep(-0.05, 0.4, s)) * lit);
  gl_FragColor = vec4(c * glow * lit * uStrength, 1.0);
#ifdef OWN_ACES
  gl_FragColor.rgb = acesFit(gl_FragColor.rgb * 0.8);
#endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
