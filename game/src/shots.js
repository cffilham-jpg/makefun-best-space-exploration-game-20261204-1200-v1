import { beginExpedition, createWorld, notify, pushLog } from "./world.js";
import { render } from "./render.js";

const COVER_LOG = [
  ["VESSKAR", "Glass Dunes · desert · yield 40", "scan"],
  ["KEPLER'S LANTERN", "Signal cache · +28 fuel recovered", "discovery"],
  ["CALDER STATION", "Wayfarer Pier · services available", "station"],
  ["THREN", "Singing Ice · frost signal acquired", "scan"],
  ["BLUE ARCHIVE", "Pelagos ocean chart updated", "discovery"],
];
const SURFACE_LOG = [
  ["SURFACE SAMPLE", "Pelagos · +2 luminous ore", "cargo"],
  ["BLUE ARCHIVE", "First landing · ocean flora logged", "discovery"],
  ["MERCY CALL", "Distress signal · rescue vector marked", "signal"],
  ["VESSKAR", "Glass Dunes · desert survey", "scan"],
  ["CALDER STATION", "Wayfarer Pier · route resupplied", "station"],
  ["KEPLER'S LANTERN", "Signal cache · free fuel recovered", "discovery"],
];

function loadLog(world, rows) {
  world.log = rows.map(([title, detail, kind], index) => ({
    title, detail, kind, time: world.timer - index * 0.7,
  }));
}

function visibleContacts(world, ids) {
  for (const site of world.galaxy.sites) {
    if (ids.includes(site.id)) {
      site.explored = true;
      world.galaxy.charted.add(site.id);
    }
  }
}

export function prepareShot(name, seed = 1) {
  const world = createWorld(seed);
  beginExpedition(world);
  if (name === "cover") {
    world.ship.x = 560;
    world.ship.y = 650;
    world.ship.angle = -0.64;
    world.ship.vx = 9;
    world.ship.vy = -3;
    for (let frame = 0; frame < 54; frame++) {
      const nose = world.ship.angle;
      world.ship.vx += Math.cos(nose) * 190 / 60;
      world.ship.vy += Math.sin(nose) * 190 / 60;
      world.ship.x += world.ship.vx / 60;
      world.ship.y += world.ship.vy / 60;
      world.ship.trail.push({ x: world.ship.x, y: world.ship.y });
    }
    world.ship.fuel = 68;
    world.ship.hull = 84;
    world.ship.science = 240;
    world.ship.cargo = 6;
    world.ship.thrusting = true;
    world.ship.heat = 0.8;
    world.coverShot = true;
    world.galaxy.sites.find((site) => site.id === "cinder").x = 400;
    world.galaxy.sites.find((site) => site.id === "cinder").y = 365;
    world.galaxy.sites.find((site) => site.id === "thrensong").x = 915;
    world.galaxy.sites.find((site) => site.id === "thrensong").y = 410;
    world.galaxy.sites.find((site) => site.id === "vesskar").y = 495;
    world.galaxy.sites.find((site) => site.id === "pelagos").y = 860;
    world.galaxy.sites.find((site) => site.id === "verdance").x = 1150;
    world.galaxy.sites.find((site) => site.id === "verdance").y = 670;
    world.galaxy.sites.find((site) => site.id === "calder").y = 780;
    world.waypointId = "vesskar";
    visibleContacts(world, ["vesskar", "thrensong", "pelagos", "verdance", "calder", "cinder"]);
    world.timer = 12;
    loadLog(world, COVER_LOG);
    world.rings.push({ x: world.ship.x - 32, y: world.ship.y + 12, radius: 154, life: 0.72, maxLife: 1.1 });
    world.rings.push({ x: world.ship.x - 32, y: world.ship.y + 12, radius: 108, life: 0.48, maxLife: 1.1 });
    world.particles.push({ x: world.ship.x - 27, y: world.ship.y - 45, vx: -15, vy: -28, life: 0.72, size: 3, color: "#81fff0" });
    world.particles.push({ x: world.ship.x + 18, y: world.ship.y - 18, vx: 19, vy: -11, life: 0.68, size: 2, color: "#fff0b2" });
    world.floaters.push({ x: world.ship.x + 12, y: world.ship.y + 62, message: "SCAN PULSE · 3 CONTACTS", color: "#9bfff0", life: 0.95, maxLife: 1.2 });
    world.banner = null;
  } else if (name === "surface") {
    const site = world.galaxy.sites.find((entry) => entry.id === "pelagos");
    site.explored = true;
    site.found = true;
    world.galaxy.charted.add(site.id);
    world.mode = "surface";
    world.surface = {
      site, first: false, moonPhase: 0.8,
      rover: { x: 742, y: 548, vx: 110 },
      nodes: [
        { id: 0, x: 770, y: 550, amount: 2, gathered: false, hue: "#7affdc" },
        { id: 1, x: 355, y: 502, amount: 1, gathered: false, hue: "#ffdc95" },
        { id: 2, x: 492, y: 570, amount: 3, gathered: true, hue: "#b6a0ff" },
        { id: 3, x: 930, y: 493, amount: 2, gathered: false, hue: "#79f5e1" },
        { id: 4, x: 1080, y: 568, amount: 1, gathered: true, hue: "#ffd895" },
      ],
    };
    world.ship.fuel = 68;
    world.ship.hull = 84;
    world.ship.science = 278;
    world.ship.cargo = 8;
    world.visited.add(site.id);
    world.galaxy.charted.add("far");
    world.waypointId = "far";
    world.timer = 18;
    loadLog(world, SURFACE_LOG);
    world.floaters.push({ x: 760, y: 468, message: "+2 CARGO", color: "#8bffe5", life: 1, maxLife: 1.2 });
    world.floaters.push({ x: 512, y: 449, message: "+40 SCIENCE", color: "#ffe1a0", life: 0.85, maxLife: 1.1 });
    world.particles.push({ x: 772, y: 548, vx: 11, vy: -44, life: 0.65, size: 4, color: "#9affdf" });
    notify(world, "NEW DISCOVERY", "Blue Archive of Pelagos  +40 SCIENCE", "good");
    world.banner.until = world.timer + 2.3;
  } else if (name === "chart") {
    world.chart = true;
    world.routeDemo = true;
    world.waypointId = "far";
    world.ship.science = 362;
    world.ship.fuel = 68;
    world.ship.hull = 84;
    world.ship.cargo = 6;
    for (const site of world.galaxy.sites) {
      site.explored = true;
      world.galaxy.charted.add(site.id);
    }
    world.timer = 24;
    loadLog(world, COVER_LOG);
  } else if (name === "complete") {
    world.mode = "complete";
    world.ship.science = 1240;
    world.ship.fuel = 68;
    world.ship.hull = 84;
    world.ship.cargo = 6;
    world.best = 1240;
    world.visited = new Set(["vesskar", "thrensong", "pelagos", "verdance", "cinder", "morrow", "hollow", "kepler", "mercy", "calder", "lumen"]);
    for (const site of world.galaxy.sites) {
      site.explored = true;
      world.galaxy.charted.add(site.id);
    }
    world.timer = 30;
    loadLog(world, SURFACE_LOG);
  }
  return world;
}

export function announceShotReady(canvas, ctx, world) {
  render(ctx, world, 0);
  requestAnimationFrame(() => {
    render(ctx, world, 0);
    document.title = "SHOT-READY";
  });
}
