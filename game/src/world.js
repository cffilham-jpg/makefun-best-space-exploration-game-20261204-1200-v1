import { UPGRADE_LIST, START } from "./config.js";
import { createGalaxy, distanceBetween, siteLabel } from "./galaxy.js";
import { makeRng } from "./rng.js";
import { createShip, estimateFuel, updateShip } from "./ship.js";

export function createWorld(seed = 1) {
  return {
    seed, galaxy: createGalaxy(seed), ship: createShip(), mode: "title", chart: false, paused: false,
    waypointId: "vesskar", log: [], rings: [], particles: [], floaters: [], banner: null, toast: null,
    timer: 0, pulse: 0, shake: 0, scannedCount: 0, visited: new Set(), flareClock: 0,
    muted: false, best: Number(localStorage.getItem("starward-best") || 0), cause: "",
    rescueMarked: false, station: null, surface: null, lastContact: null,
  };
}

export function pushLog(world, title, detail, kind = "scan") {
  world.log.unshift({ title, detail, kind, time: world.timer });
  world.log = world.log.slice(0, 12);
}

export function notify(world, title, detail = "", style = "good") {
  world.banner = { title, detail, style, until: world.timer + 3.5 };
}

function toast(world, message) {
  world.toast = { message, until: world.timer + 2.4 };
}

function floating(world, x, y, message, color = "#9bffc8") {
  world.floaters.push({ x, y, message, color, life: 1.35, maxLife: 1.35 });
}

function addParticles(world, x, y, count, color) {
  for (let i = 0; i < count; i++) {
    const angle = world.galaxy.rng.range(0, Math.PI * 2);
    const speed = world.galaxy.rng.range(28, 145);
    world.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: world.galaxy.rng.range(0.25, 0.8), size: world.galaxy.rng.range(1.3, 4), color,
    });
  }
}

export function beginExpedition(world) {
  if (world.mode === "title") {
    world.mode = "flight";
    notify(world, "EXPEDITION UNDERWAY", "Fourteen contacts. One route home.", "info");
  }
}

function discover(world, site, source) {
  site.found = true;
  site.discoveredAt = world.timer;
  world.visited.add(site.id);
  const title = site.kind === "planet" ? site.epithet + " of " + site.name : site.epithet;
  const science = site.yield + (site.kind === "distress" ? 65 : 0);
  world.ship.science += science;
  const result = "Survey archived · +" + science + " SCIENCE";
  pushLog(world, site.name, title + " — " + source, "discovery");
  notify(world, "NEW DISCOVERY", title + "  +" + science + " SCIENCE", "good");
  floating(world, site.x, site.y, "+" + science + " SCIENCE", "#7bf1df");
  addParticles(world, site.x, site.y, 20, "#7bf1df");
  return result;
}

export function scanNearest(world, audio) {
  if (world.mode !== "flight" || world.paused) return;
  audio?.play("scan");
  world.rings.push({ x: world.ship.x, y: world.ship.y, radius: 20, life: 1.1, maxLife: 1.1 });
  world.pulse = 0.45;
  const range = world.ship.upgrades.has("scanner") ? 648 : 360;
  const candidates = world.galaxy.sites
    .filter((site) => !site.explored && distanceBetween(world.ship, site) < range)
    .sort((a, b) => distanceBetween(world.ship, a) - distanceBetween(world.ship, b));
  if (!candidates.length) {
    toast(world, "NO UNREAD CONTACT IN RANGE");
    return;
  }
  const site = candidates[0];
  site.explored = true;
  site.reveal = site.kind;
  world.galaxy.charted.add(site.id);
  world.scannedCount++;
  world.ship.science += 18 + Math.round(site.yield * 0.18);
  pushLog(world, site.name, site.epithet + " · " + site.kind.toUpperCase() + " · YIELD " + site.yield, "scan");
  world.lastContact = site;
  notify(world, "SIGNAL ACQUIRED", site.name + " · " + site.kind.toUpperCase() + " · HAZARD " + site.hazard, "info");
  addParticles(world, site.x, site.y, 12, "#77ebe0");
  if (site.kind === "derelict") {
    const beacon = world.galaxy.sites.find((item) => item.id === "far");
    beacon.explored = true;
    beacon.reveal = "beacon";
    world.galaxy.charted.add(beacon.id);
    pushLog(world, "BEARING FOUND", "The Far Beacon waits beyond the redline.", "discovery");
    toast(world, "FAR BEACON BEARING ADDED TO CHART");
  }
  if (site.kind === "cache") {
    const gained = Math.min(28, world.ship.fuelCap - world.ship.fuel);
    world.ship.fuel += gained;
    world.ship.science += 24;
    world.galaxy.charted.add("far");
    toast(world, "CACHE FOUND · +" + gained + " FUEL · +24 SCIENCE");
    audio?.play("cache");
  }
  if (site.kind === "distress") {
    world.rescueMarked = true;
    world.galaxy.charted.add("far");
    pushLog(world, "RESCUE VECTOR", "A stranded survey team is beaconing from Mercy Call.", "signal");
    toast(world, "DISTRESS BEACON LOCKED · RESCUE FOR +65 SCIENCE");
  }
}

function makeSurface(world, site) {
  const rng = makeRng(site.x * 73 + site.y * 19 + world.seed);
  const nodes = Array.from({ length: 6 }, (_, index) => ({
    id: index, x: 320 + index * 132 + rng.range(-34, 34), y: rng.range(420, 580),
    amount: rng.int(1, 3), gathered: false, hue: rng.pick(["#71f1db", "#ffd28a", "#b5a0ff"]),
  }));
  return { site, rover: { x: 560, y: 545, vx: 0 }, nodes, moonPhase: rng.range(0, 6.28), first: !world.visited.has(site.id) };
}

function dockAt(world, site, audio) {
  world.station = site;
  world.mode = "station";
  world.ship.vx = 0;
  world.ship.vy = 0;
  world.ship.x = site.x;
  world.ship.y = site.y;
  world.visited.add(site.id);
  audio?.play("dock");
  pushLog(world, "DOCKED", site.name + " · services online", "station");
  toast(world, "DOCKED AT " + site.name.toUpperCase() + " · REFUEL / UPGRADE");
}

export function landOrLift(world, audio) {
  if (world.paused || world.mode === "title" || world.mode === "complete" || world.mode === "lost") return;
  if (world.mode === "surface") {
    world.mode = "flight";
    world.ship.x = world.surface.site.x + world.surface.site.radius + 20;
    world.ship.y = world.surface.site.y;
    world.ship.vx = 42;
    world.surface = null;
    audio?.play("dock");
    toast(world, "LIFT-OFF · SURVEY CONTINUES");
    return;
  }
  if (world.mode === "station") {
    world.mode = "flight";
    world.station = null;
    world.ship.vx = 28;
    toast(world, "UNDOCKED · SAFE FLIGHT");
    return;
  }
  const site = world.galaxy.sites
    .filter((item) => item.explored && distanceBetween(world.ship, item) < item.radius + 27)
    .sort((a, b) => distanceBetween(world.ship, a) - distanceBetween(world.ship, b))[0];
  if (!site) {
    toast(world, "APPROACH A SCANNED SITE TO LAND");
    return;
  }
  if (Math.hypot(world.ship.vx, world.ship.vy) > 88) {
    toast(world, "TOO FAST TO LAND · BRAKE FIRST");
    return;
  }
  if (site.kind === "station") {
    dockAt(world, site, audio);
    return;
  }
  if (site.kind === "beacon") {
    world.mode = "complete";
    world.visited.add(site.id);
    world.ship.science += 120;
    world.galaxy.charted.add(site.id);
    pushLog(world, "FAR BEACON", "Expedition complete · chart's edge reached", "discovery");
    const finalScore = world.ship.science;
    world.best = Math.max(world.best, finalScore);
    localStorage.setItem("starward-best", String(world.best));
    notify(world, "EXPEDITION COMPLETE", "The last light is yours to name.", "good");
    audio?.play("discovery");
    return;
  }
  if (site.kind === "distress" && world.rescueMarked) {
    world.visited.add(site.id);
    site.found = true;
    world.ship.science += 65;
    pushLog(world, "RESCUE COMPLETE", "Mercy Call crew recovered · +65 SCIENCE", "discovery");
    notify(world, "RESCUE COMPLETE", "Mercy Call crew recovered  +65 SCIENCE", "good");
    floating(world, site.x, site.y, "+65 SCIENCE", "#ffe09a");
    audio?.play("discovery");
    return;
  }
  world.mode = "surface";
  world.surface = makeSurface(world, site);
  world.ship.vx = 0;
  world.ship.vy = 0;
  world.visited.add(site.id);
  if (!site.found) {
    const label = site.kind === "ocean" ? "Blue Archive of " + site.name : site.epithet + " of " + site.name;
    site.landed = true;
    world.ship.science += Math.round(site.yield * 0.45);
    site.found = true;
    site.discoveredAt = world.timer;
    pushLog(world, site.name, label + " · first landing", "discovery");
    notify(world, "NEW DISCOVERY", label + "  +" + Math.round(site.yield * 0.45) + " SCIENCE", "good");
    audio?.play("discovery");
  } else {
    toast(world, "SURFACE SURVEY · DRIVE OVER A GLOWING NODE");
  }
}

export function refuel(world, audio) {
  if (world.mode !== "station") return;
  const ship = world.ship;
  const missing = Math.ceil(ship.fuelCap - ship.fuel);
  if (missing <= 0) {
    toast(world, "ION TANK ALREADY FULL");
  } else if (ship.cargo >= 4) {
    ship.cargo -= 4;
    ship.fuel = ship.fuelCap;
    toast(world, "TRADED 4 CARGO · ION TANK FULL");
  } else if (ship.science >= 15) {
    ship.science -= 15;
    ship.fuel = Math.min(ship.fuelCap, ship.fuel + 42);
    toast(world, "15 SCIENCE TRADED · +" + Math.min(42, missing) + " FUEL");
  } else {
    toast(world, "NEED 4 CARGO OR 15 SCIENCE TO REFUEL");
  }
  audio?.play("dock");
}

export function buyUpgrade(world, id, audio) {
  if (world.mode !== "station") return;
  const upgrade = UPGRADE_LIST.find((item) => item.id === id);
  if (!upgrade || world.ship.upgrades.has(id)) return;
  if (world.ship.science < upgrade.cost) {
    toast(world, "NOT ENOUGH SCIENCE · " + upgrade.cost + " NEEDED");
    return;
  }
  world.ship.science -= upgrade.cost;
  world.ship.upgrades.add(id);
  if (id === "tank") {
    const added = Math.round(START.fuelCap * 0.6);
    world.ship.fuelCap += added;
    world.ship.fuel += added;
  }
  if (id === "plating") {
    const added = Math.round(START.hull * 0.5);
    world.ship.hullCap += added;
    world.ship.hull += added;
  }
  if (id === "cargo") world.ship.cargoCap *= 2;
  pushLog(world, "UPGRADE INSTALLED", upgrade.name + " · " + upgrade.detail, "station");
  toast(world, upgrade.name.toUpperCase() + " INSTALLED");
  audio?.play("discovery");
}

function gatherNode(world, node, audio) {
  if (node.gathered || world.ship.cargo >= world.ship.cargoCap) return;
  node.gathered = true;
  const quantity = Math.min(node.amount, world.ship.cargoCap - world.ship.cargo);
  world.ship.cargo += quantity;
  world.ship.science += 6 * quantity;
  floating(world, node.x, node.y, "+" + quantity + " CARGO", node.hue);
  pushLog(world, "SURFACE SAMPLE", world.surface.site.name + " · +" + quantity + " cargo", "cargo");
  audio?.play("gather");
}

export function updateWorld(world, controls, dt, audio) {
  if (world.paused || world.mode === "title" || world.mode === "complete" || world.mode === "lost") return;
  world.timer += dt;
  world.pulse = Math.max(0, world.pulse - dt);
  world.shake = Math.max(0, world.shake - dt * 18);
  if (world.banner && world.timer > world.banner.until) world.banner = null;
  if (world.toast && world.timer > world.toast.until) world.toast = null;
  world.rings = world.rings.filter((ring) => ring.life > 0);
  for (const ring of world.rings) {
    ring.life -= dt;
    ring.radius += 320 * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.986;
    p.vy *= 0.986;
  }
  world.floaters = world.floaters.filter((p) => p.life > 0);
  for (const p of world.floaters) {
    p.life -= dt;
    p.y -= 27 * dt;
  }
  if (world.chart) return;

  if (world.mode === "surface") {
    const rover = world.surface.rover;
    const horizontal = Number(controls.right) - Number(controls.left);
    const vertical = Number(controls.brake) - Number(controls.thrust);
    rover.vx = horizontal * 215;
    rover.x = Math.max(92, Math.min(1188, rover.x + rover.vx * dt));
    rover.y = Math.max(425, Math.min(625, rover.y + vertical * 155 * dt));
    for (const node of world.surface.nodes) {
      if (!node.gathered && Math.hypot(rover.x - node.x, rover.y - node.y) < 40) gatherNode(world, node, audio);
    }
    return;
  }

  if (world.mode === "station") return;
  updateShip(world.ship, controls, dt);
  audio?.setEngine(world.ship.thrusting, world.ship.boosting);
  const ship = world.ship;
  const flare = world.galaxy.flares.find((zone) => Math.hypot(ship.x - zone.x, ship.y - zone.y) < zone.radius);
  if (flare) {
    world.flareClock += dt;
    if (world.flareClock > 0.55) {
      ship.hull = Math.max(0, ship.hull - 2);
      world.shake = Math.max(world.shake, 2.5);
      audio?.play("warning");
      world.flareClock = 0;
    }
  }
  const rockField = world.galaxy.sites.find((site) => site.kind === "asteroids");
  if (rockField && distanceBetween(ship, rockField) < rockField.radius && Math.hypot(ship.vx, ship.vy) > 54 && Math.sin(world.timer * 17 + rockField.phase) > 0.72) {
    ship.hull = Math.max(0, ship.hull - 0.8);
    world.shake = Math.max(world.shake, 1.5);
  }
  for (const rock of world.galaxy.rocks) {
    if (Math.hypot(ship.x - rock.x, ship.y - rock.y) < rock.radius + 10 && Math.hypot(ship.vx, ship.vy) > 74) {
      ship.hull = Math.max(0, ship.hull - 18);
      ship.vx *= -0.42;
      ship.vy *= -0.42;
      world.shake = 8;
      audio?.play("warning");
      addParticles(world, ship.x, ship.y, 16, "#ff997f");
      break;
    }
  }
  if (ship.hull <= 0) {
    world.mode = "lost";
    world.cause = flare ? "SOLAR FLARE BREACHED THE HULL" : "HULL BREACH IN DEEP SPACE";
    world.best = Math.max(world.best, ship.science);
    localStorage.setItem("starward-best", String(world.best));
  } else if (ship.fuel <= 0 && !world.galaxy.sites.some((site) => site.kind === "station" && distanceBetween(ship, site) < site.radius + 18)) {
    world.mode = "lost";
    world.cause = "FUEL EXHAUSTED · SHIP STRANDED";
    world.best = Math.max(world.best, ship.science);
    localStorage.setItem("starward-best", String(world.best));
  }
}

export function handleAction(world, action, audio) {
  if (action === "start") {
    beginExpedition(world);
  } else if (action === "restart") {
    return createWorld(world.seed);
  } else if (action === "chart" || action === "escape") {
    if (world.mode !== "title" && world.mode !== "complete" && world.mode !== "lost") {
      world.chart = action === "escape" ? false : !world.chart;
      audio?.play("click");
    }
  } else if (action === "pause" && world.mode !== "title" && world.mode !== "complete" && world.mode !== "lost") {
    world.paused = !world.paused;
    audio?.play("click");
  } else if (action === "resume") {
    world.paused = false;
  } else if (action === "mute") {
    world.muted = audio?.toggle() ?? !world.muted;
  } else if (action === "scan") {
    scanNearest(world, audio);
  } else if (action === "land") {
    landOrLift(world, audio);
  } else if (action === "refuel") {
    refuel(world, audio);
  } else if (action.startsWith("upgrade:")) {
    buyUpgrade(world, action.slice(8), audio);
  }
  return world;
}

export function selectWaypoint(world, siteId, audio) {
  if (!world.galaxy.sites.some((site) => site.id === siteId)) return;
  world.waypointId = siteId;
  world.chart = false;
  audio?.play("click");
  const target = world.galaxy.sites.find((site) => site.id === siteId);
  toast(world, "WAYPOINT SET · " + target.name.toUpperCase() + " · " + estimateFuel(world.ship, target) + " FUEL");
}

export function snapshot(world) {
  return {
    mode: world.mode, chart: world.chart, paused: world.paused,
    ship: { x: world.ship.x, y: world.ship.y, vx: world.ship.vx, vy: world.ship.vy, fuel: world.ship.fuel, hull: world.ship.hull, science: world.ship.science, cargo: world.ship.cargo, thrusting: world.ship.thrusting, boosting: world.ship.boosting },
    sites: world.galaxy.sites.map((site) => ({ id: site.id, name: site.name, x: site.x, y: site.y, explored: site.explored, kind: site.kind })),
    log: world.log.map((entry) => ({ ...entry })),
    discoveries: world.visited.size, charted: world.galaxy.charted.size,
  };
}
