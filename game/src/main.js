import { VIEW } from "./config.js";
import { FlightAudio } from "./audio.js";
import { FlightInput } from "./input.js";
import { updateHud, wireHud } from "./hud.js";
import { render, siteAtPointer } from "./render.js";
import { prepareShot, announceShotReady } from "./shots.js";
import { handleAction, selectWaypoint, snapshot, updateWorld } from "./world.js";

const canvas = document.getElementById("flight");
const context = canvas.getContext("2d", { alpha: false });
const audio = new FlightAudio();
const query = new URLSearchParams(window.location.search);
const seed = Number(query.get("seed") || 1);
let world = query.has("shot") ? prepareShot(query.get("shot"), seed) : (await import("./world.js")).createWorld(seed);
let lastFrame = 0;
let accumulator = 0;
const fixedStep = VIEW.step;
let alive = true;

function resizeCanvas() {
  const scale = Math.max(1, window.devicePixelRatio || 1);
  canvas.width = Math.round(VIEW.width * scale);
  canvas.height = Math.round(VIEW.height * scale);
}

function performAction(action) {
  world = handleAction(world, action, audio);
  updateHud(world);
}

wireHud(performAction);
new FlightInput(canvas, performAction, ({ x, y }) => {
  if (world.mode === "title" || world.mode === "complete" || world.mode === "lost") return;
  const site = siteAtPointer(world, x, y);
  if (site) selectWaypoint(world, site.id, audio);
  updateHud(world);
});
window.addEventListener("resize", resizeCanvas);
resizeCanvas();
updateHud(world);

window.__game = {
  get state() { return snapshot(world); },
  action(action) { performAction(action); },
  tick(steps = 1) {
    for (let i = 0; i < steps; i++) updateWorld(world, {}, fixedStep, audio);
    updateHud(world);
    render(context, world, 0);
    return snapshot(world);
  },
};

window.onerror = (message, source, line, column, error) => {
  alive = false;
  const status = document.getElementById("status");
  if (status) status.textContent = "ERROR · " + String(error?.message || message);
  document.title = "ERROR";
  return true;
};
window.addEventListener("unhandledrejection", (event) => {
  alive = false;
  document.getElementById("status").textContent = "ERROR · " + String(event.reason?.message || event.reason);
  document.title = "ERROR";
});

function frame(timestamp) {
  if (!alive) return;
  if (!lastFrame) lastFrame = timestamp;
  const elapsed = Math.min(0.08, (timestamp - lastFrame) / 1000);
  lastFrame = timestamp;
  accumulator += elapsed;
  let updates = 0;
  while (accumulator >= fixedStep && updates < 5) {
    updateWorld(world, new FlightInputProxy().controls(), fixedStep, audio);
    accumulator -= fixedStep;
    updates++;
  }
  render(context, world, elapsed);
  updateHud(world);
  requestAnimationFrame(frame);
}

class FlightInputProxy {
  static current;
  constructor() { return FlightInputProxy.current; }
  controls() { return {}; }
}

// The live input object is shared by the fixed-step loop and keyboard listeners.
const liveInput = new FlightInput(canvas, performAction, ({ x, y }) => {
  if (world.mode === "title" || world.mode === "complete" || world.mode === "lost") return;
  const site = siteAtPointer(world, x, y);
  if (site) selectWaypoint(world, site.id, audio);
  updateHud(world);
});
FlightInputProxy.current = liveInput;
requestAnimationFrame(frame);

if (query.has("shot")) {
  requestAnimationFrame(() => {
    updateHud(world);
    announceShotReady(canvas, context, world);
  });
}
