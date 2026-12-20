import { sourceTime } from "./cut.js";
import { createStage, draw } from "./draw.js";
import { FPS, frameAt } from "./timing.js";

const get = id => document.getElementById(id);
const canvas = get("frame");
const slider = get("seek");
const scene = JSON.parse(get("model").textContent);
const first = Number(slider.min);
const last = Number(slider.max);

async function init() {
  await Promise.all([...document.fonts].map(face => face.load()));
  const stage = createStage(canvas.width, canvas.height, scene);
  get("gpu").textContent = stage.renderer;

  function show(n) {
    if (!Number.isInteger(n) || n < first || n > last) throw Error("Outside preview range");
    draw(canvas, stage, scene, sourceTime(scene.cuts,n));
    slider.value = n;
    get("position").textContent = (n / FPS).toFixed(3) + " s  ·  Frame " + n;
  }
  const dialogue = get("dialogue");
  let playback;
  function pause() {
    dialogue?.pause();
    cancelAnimationFrame(playback);
    playback = undefined;
    get("play").textContent = "Play";
  }
  function seek(n) { pause(); show(n); }
  get("play").onclick = () => {
    if (playback !== undefined) return pause();
    const from = Number(slider.value) === last ? first : Number(slider.value);
    const start = performance.now();
    get("play").textContent = "Pause";
    if (dialogue) {
      dialogue.currentTime = from / FPS;
      dialogue.play().catch(err => { pause(); get("result").textContent = err.message; });
    }
    function tick(now) {
      const clock = dialogue ? dialogue.currentTime : from / FPS + Math.max(0, now - start) / 1000;
      const current = Math.max(first, Math.min(last, Math.floor(clock * FPS)));
      if (current !== Number(slider.value)) show(current);
      if (clock >= (last + 1) / FPS || dialogue?.ended) pause();
      else playback = requestAnimationFrame(tick);
    }
    playback = requestAnimationFrame(tick);
  };
  slider.oninput = () => seek(Number(slider.value));
  get("back").onclick = () => seek(Math.max(first, Number(slider.value) - 1));
  get("next").onclick = () => seek(Math.min(last, Number(slider.value) + 1));
  for (const [from, to, kind, camera] of scene.scenes) {
    const n = Math.max(first, frameAt(from));
    if (n > last || n / FPS >= to) continue;
    const b = document.createElement("button");
    b.textContent = (n / FPS).toFixed(2) + " · " + (camera || kind);
    b.onclick = () => seek(n);
    get("cuts").append(b);
  }
  get("measure").onclick = () => {
    pause();
    const selected = Number(slider.value);
    const read = () => {
      show(selected);
      return canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    };
    const a = read();
    const start = performance.now();
    const b = read();
    const ms = performance.now() - start;
    const same = a.every((v, i) => v === b[i]);
    get("result").textContent = ms.toFixed(1) + " ms with readback · " + (same ? "Identical pixels" : "Pixels changed");
  };
  if (!location.hash.includes("batch")) show(first);
  window.cuecutFrame = n => { show(n); return canvas.toDataURL("image/jpeg",.97).split(",")[1]; };
  return stage.renderer;
}
window.ready = init();
window.ready.catch(err => { get("result").textContent = err.message; });
