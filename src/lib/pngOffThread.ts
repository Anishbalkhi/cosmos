/**
 * A canvas's picture as a PNG blob, encoded on a background thread (perf audit, 4 Dec 2026). `toBlob` reads the
 * canvas's pixels back on the page's own thread first: about 50 ms for each 768 px pack face, felt when a scroll
 * started just then. Here the page only takes a snapshot of the canvas (`createImageBitmap`, a quick copy on the
 * graphics card) and a worker draws it and encodes the PNG. Same picture, same size. Browsers without workers'
 * canvases use `toBlob` as before.
 */
let worker: Worker | null = null;
let seq = 0;
const waiting = new Map<number, (b: Blob | null) => void>();

function getWorker(): Worker | null {
  if (worker) return worker;
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined" || typeof createImageBitmap === "undefined") return null;
  try {
    const src =
      "onmessage=async function(e){var d=e.data;try{var c=new OffscreenCanvas(d.bmp.width,d.bmp.height);c.getContext('2d').drawImage(d.bmp,0,0);d.bmp.close();postMessage({id:d.id,blob:await c.convertToBlob({type:'image/png'})})}catch(err){postMessage({id:d.id,blob:null})}}";
    const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
    worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = (e: MessageEvent<{ id: number; blob: Blob | null }>) => {
      waiting.get(e.data.id)?.(e.data.blob);
      waiting.delete(e.data.id);
    };
    return worker;
  } catch {
    return null;
  }
}

const viaToBlob = (c: HTMLCanvasElement) => new Promise<Blob | null>((res) => c.toBlob(res, "image/png"));

export async function pngOffThread(c: HTMLCanvasElement): Promise<Blob | null> {
  const w = getWorker();
  if (!w) return viaToBlob(c);
  try {
    const bmp = await createImageBitmap(c);
    const id = ++seq;
    const blob = await new Promise<Blob | null>((res) => {
      waiting.set(id, res);
      w.postMessage({ id, bmp }, [bmp]);
    });
    return blob ?? (await viaToBlob(c));
  } catch {
    return viaToBlob(c);
  }
}
