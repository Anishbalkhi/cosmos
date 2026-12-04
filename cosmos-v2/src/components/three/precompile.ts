import type * as THREE from "three";

/**
 * Prepares a scene's shaders ahead of time, one object at a time in the page's idle moments (perf audit, 3 Dec 2026).
 * Without it each part's shaders are compiled the first time that part shows, and the page freezes there (up to two
 * seconds on a laptop's own graphics chip); compiling the whole scene in one go still froze it for half a second. The
 * programs land in the renderer's cache, so the later frames find them ready. Nothing drawn changes.
 */
export async function precompile(
  renderer: THREE.WebGLRenderer,
  root: THREE.Object3D,
  camera: THREE.Camera,
  alive: () => boolean = () => true,
  // the scene it is drawn in (its lights decide which shaders are needed)
  scene: THREE.Object3D = root,
) {
  const objs: THREE.Object3D[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).material) objs.push(o);
  });
  const idle = () =>
    new Promise<void>((res) => {
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      if (ric) ric(() => res(), { timeout: 600 });
      else setTimeout(res, 30);
    });
  for (const o of objs) {
    if (!alive()) return;
    await idle();
    if (!alive()) return;
    try {
      // (the object's own materials, lit by the scene it belongs to)
      await renderer.compileAsync(o, camera, scene as THREE.Scene);
    } catch {
      // a part that can't be prepared early is simply compiled when it first shows, as before
    }
  }
}
