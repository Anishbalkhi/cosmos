/**
 * Starts the browser's 3D drawing on a background thread, before any of the page's own 3D canvases ask for it (perf
 * audit, 4 Dec 2026). The first WebGL context a page makes is slow (the browser sets up the graphics card for the
 * page: 0.2–1.5 s on a laptop), and the page's own thread stands still while it waits, so the loader's count froze.
 * Made in a worker on a 1×1 OffscreenCanvas, the wait happens off the page's thread; once it is done, the canvases'
 * own contexts start in a few milliseconds. Nothing is drawn. Browsers without workers' WebGL skip it.
 */
let ready: Promise<void> | null = null;

export function gpuReady(): Promise<void> {
  if (ready) return ready;
  ready = new Promise<void>((resolve) => {
    try {
      if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return resolve();
      const src = "try{var c=new OffscreenCanvas(1,1);postMessage(!!(c.getContext('webgl2')||c.getContext('webgl')))}catch(e){postMessage(false)}";
      const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
      const w = new Worker(url);
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(cap);
        URL.revokeObjectURL(url);
        resolve();
        // (the worker and its 1×1 context are let go a little later, once the page's own contexts are up)
        setTimeout(() => w.terminate(), 10000);
      };
      // never hold the page's 3D back for long, whatever happens in the worker
      const cap = setTimeout(finish, 3000);
      w.onmessage = finish;
      w.onerror = finish;
    } catch {
      resolve();
    }
  });
  return ready;
}
