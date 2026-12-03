import * as THREE from "three";
import { createSky } from "./sky";

/**
 * The site-wide night sky (the user's request, 2 Dec 2026): the range's galaxy band and stars on their own small
 * canvas behind every page. The view turns slowly as the page scrolls, so the sky drifts behind the sections.
 */
export function createSkyScene(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 1000);
  const sky = createSky();
  scene.add(sky.group);
  const resize = () => {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    const pr = Math.min(window.devicePixelRatio || 1, 1.25);
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    sky.setPixelRatio(pr);
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 70 : 50;
    camera.updateProjectionMatrix();
  };
  const render = (yaw: number, pitch: number) => {
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    renderer.render(scene, camera);
  };
  const dispose = () => {
    sky.dispose();
    renderer.dispose();
  };
  return { resize, render, dispose };
}
