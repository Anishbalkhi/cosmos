import * as THREE from "three";
import { ATMO_FRAG, ATMO_VERT, PLANET_FRAG, PLANET_VERT } from "./planetShaders";

/**
 * The manifesto's and the leaf story's background object since 2 Dec 2026: a realistic ocean world with continents,
 * moving clouds and a blue atmosphere, hanging low behind the leaf (the user's request, in place of the swept ring of
 * stars). It is lit from the upper right, so the terminator runs across it and the night side melts into the sky.
 * Same surface shader as the range's planets, so the whole site shares one look.
 *
 * Same shape as the old star band: `update(t, scroll, fade)` each frame, where scroll counts the story's screens.
 */
export type Backdrop = { object: THREE.Object3D; update: (t: number, scroll: number, fade: number) => void; setPx: (px: number) => void; dispose: () => void };

// from the right and a little behind: the half towards the words is night, so they stay easy to read
const SUN = new THREE.Vector3(0.9, 0.42, -0.12).normalize();
const SUN_I = 2.4;

export function createBackdropPlanet(small: boolean): Backdrop {
  const R = small ? 5.2 : 7;
  const base = small ? new THREE.Vector3(2.2, -6.6, -16) : new THREE.Vector3(7.2, -6.2, -16);
  const mat = new THREE.ShaderMaterial({
    vertexShader: PLANET_VERT,
    fragmentShader: PLANET_FRAG,
    // the manifesto's and the leaf story's renderers have no tone mapping, so the shader brings its own
    defines: { KIND: 2, OWN_ACES: 1 },
    uniforms: {
      uSunW: { value: SUN },
      uTime: { value: 0 },
      uSunI: { value: SUN_I },
      uAtmo: { value: new THREE.Color("#4f8dff") },
      uHaze: { value: 0.85 },
      uFade: { value: 0 },
      uRing: { value: new THREE.Vector2(0, 0) },
    },
    transparent: true,
  });
  const atmoMat = new THREE.ShaderMaterial({
    vertexShader: ATMO_VERT,
    fragmentShader: ATMO_FRAG,
    defines: { OWN_ACES: 1 },
    uniforms: { uSunW: { value: SUN }, uColor: { value: new THREE.Color("#4f8dff") }, uDusk: { value: new THREE.Color("#ff9a5a") }, uStrength: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const surface = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 80), mat);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1.035, 96, 48), atmoMat);
  surface.renderOrder = -2;
  shell.renderOrder = -1;
  const spin = new THREE.Group();
  spin.add(surface);
  const holder = new THREE.Group();
  holder.add(spin, shell);
  holder.scale.setScalar(R);
  holder.position.copy(base);
  // the axis tipped, like a real world's
  holder.rotation.set(0.25, 0, 0.38);
  return {
    object: holder,
    update(t, scroll, fade) {
      const f = Math.max(0, Math.min(1, fade));
      holder.visible = f > 0.002;
      if (!holder.visible) return;
      mat.uniforms.uTime.value = t;
      mat.uniforms.uFade.value = f;
      atmoMat.uniforms.uStrength.value = 2.4 * f;
      // it turns slowly, and scrolling turns it on a little
      spin.rotation.y = 1.9 + t * 0.012 + scroll * 0.22;
      // it rises in as the section starts, and moves aside from each screen's words: left when they are on the right
      // (every second screen of the leaf story), a little right when they are on the left
      const near = (c: number) => Math.max(0, 1 - Math.abs(scroll - c));
      const ease = (k: number) => k * k * (3 - 2 * k);
      let slide = 0;
      for (let c = 2; c <= 9; c++) slide += c % 2 === 0 ? -(small ? 0.9 : 3.2) * ease(near(c)) : (small ? 0.3 : 1.2) * ease(near(c));
      holder.position.set(base.x + slide, base.y - (1 - ease(f)) * 2.2 + Math.sin(scroll * 0.6) * 0.35, base.z);
    },
    setPx() {
      // (the surface's detail follows its own pixel size)
    },
    dispose() {
      surface.geometry.dispose();
      shell.geometry.dispose();
      mat.dispose();
      atmoMat.dispose();
    },
  };
}
