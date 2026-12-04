import * as THREE from "three";

/**
 * Prepares the shaders a PMREMGenerator needs for `fromScene` without making the page wait for them (perf audit,
 * 4 Dec 2026). `fromScene` builds its blur and lighting programs on first use and waits for each one to finish
 * compiling: on a laptop that held the page for about 0.6 s as the range's shelf was set up. Here the same materials
 * are made ahead (by running the generator's own steps with its drawing switched off) and compiled with
 * `compileAsync`, which lets the browser compile them in the background. The programs land in the renderer's cache, so
 * the real `fromScene` afterwards finds them ready and draws exactly the same light. Pinned to three 0.187 (it uses
 * the generator's private steps); if anything differs it simply does nothing and `fromScene` compiles as before.
 */
type Internals = {
  _setSize(size: number): void;
  _allocateTarget(): THREE.WebGLCubeRenderTarget;
  _getSourceTarget(depthBuffer?: boolean): THREE.WebGLCubeRenderTarget;
  _blur(target: THREE.WebGLCubeRenderTarget, sigma: number): void;
  _applyPMREM(target: THREE.WebGLCubeRenderTarget): void;
  _renderCube?: unknown;
  _boxMesh: THREE.Mesh;
  _cubeCamera: THREE.CubeCamera;
  _blurMaterial: THREE.Material | null;
  _ggxMaterial: THREE.Material | null;
  _integrationMaterial: THREE.Material | null;
};

export async function warmPmrem(renderer: THREE.WebGLRenderer, pmrem: THREE.PMREMGenerator, room: THREE.Object3D, sigma: number) {
  const g = pmrem as unknown as Internals;
  const before = renderer.getRenderTarget();
  let scratch: THREE.WebGLCubeRenderTarget | null = null;
  try {
    g._setSize(256);
    scratch = g._allocateTarget();
    const source = g._getSourceTarget(true);
    // (the generator's own steps, run once with nothing drawn, just to make its materials)
    g._renderCube = () => {};
    try {
      if (sigma > 0) g._blur(scratch, sigma);
      g._applyPMREM(scratch);
    } finally {
      delete g._renderCube;
    }
    const cam = g._cubeCamera.children[0] as THREE.Camera;
    // (compiled as they will be used: drawn into the generator's half-float cube target)
    renderer.setRenderTarget(source);
    const jobs: Promise<unknown>[] = [renderer.compileAsync(room, cam)];
    for (const m of [g._blurMaterial, g._ggxMaterial, g._integrationMaterial]) {
      if (m) jobs.push(renderer.compileAsync(new THREE.Mesh(g._boxMesh.geometry, m), cam));
    }
    renderer.setRenderTarget(before);
    await Promise.all(jobs);
  } catch {
    // nothing prepared: fromScene compiles its shaders itself, as before
  } finally {
    renderer.setRenderTarget(before);
    scratch?.dispose();
  }
}
