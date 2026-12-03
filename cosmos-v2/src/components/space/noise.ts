/**
 * GLSL noise shared by the space scenes (the range's planets and the site-wide sky). Simplex noise by Ian McEwan and
 * Stefan Gustavson (Ashima Arts, MIT licence); hash by Dave Hoskins.
 */
export const NOISE = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
// fractal noise, about -1..1
float fbm(vec3 p, int oct) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 8; i++) {
    if (i >= oct) break;
    s += a * snoise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.3);
    a *= 0.5;
  }
  return s;
}
// the same, but octaves smaller than a pixel fade out (pf: object units per pixel times the base frequency)
float fbmL(vec3 p, int oct, float pf) {
  float s = 0.0, a = 0.5, f = 1.0;
  for (int i = 0; i < 8; i++) {
    if (i >= oct) break;
    float w = 1.0 - smoothstep(0.2, 0.5, pf * f);
    if (w <= 0.0) break;
    s += a * w * snoise(p * f + float(i) * vec3(1.7, 9.2, 3.3));
    f *= 2.03;
    a *= 0.5;
  }
  return s;
}
vec3 hash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}
// distance to the nearest and second nearest cell points
vec2 worley(vec3 p) {
  vec3 ip = floor(p), fp = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(float(x), float(y), float(z));
    vec3 r = o + hash33(ip + o) - fp;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return sqrt(vec2(d1, d2));
}
// one crater's height, x = distance from its centre over its radius: a bowl with a flat floor and a raised rim
float craterProfile(float x) {
  float bowl = max(x * x - 1.0, -0.62);
  float rim = 0.3 * exp(-(x - 1.0) * (x - 1.0) * 20.0);
  return mix(bowl, 0.0, smoothstep(0.88, 1.0, x)) + rim;
}
// a field of craters; every nearby crater adds in, so the field has no seams
float craterField(vec3 p, float dens) {
  vec3 ip = floor(p), fp = fract(p);
  float h = 0.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(float(x), float(y), float(z));
    vec3 r = hash33(ip + o);
    if (r.z > dens) continue;
    float rad = 0.12 + 0.36 * r.x * r.x;
    float d = length(o + r - fp) / rad;
    if (d > 1.6) continue;
    h += craterProfile(d) * rad;
  }
  return h;
}
// one layer of craters at scale S, in object units; it fades out once its craters are under about three pixels across
float craterLayer(vec3 p, float S, float dens, float amp, float px) {
  float w = 1.0 - smoothstep(0.06, 0.2, px * S);
  if (w <= 0.0) return 0.0;
  return craterField(p * S + vec3(S * 1.7, -S * 0.3, S * 2.1), dens) * amp * w / S;
}
`;
