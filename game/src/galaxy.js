import { SITE_SEEDS } from "./config.js";
import { makeRng, hashSeed } from "./rng.js";

export function createGalaxy(seed = 1) {
  const rng = makeRng(hashSeed(seed));
  const sites = SITE_SEEDS.map((entry, index) => ({
    ...entry,
    x: entry.x + rng.range(-11, 11),
    y: entry.y + rng.range(-11, 11),
    phase: rng.range(0, Math.PI * 2),
    explored: Boolean(entry.scanned),
    found: false,
    discoveredAt: 0,
    reveal: entry.scanned ? entry.kind : "?",
  }));
  const rocks = Array.from({ length: 28 }, (_, index) => ({
    x: 790 + rng.range(-74, 74),
    y: 180 + index * 17 + rng.range(-8, 8),
    radius: rng.range(3, 8),
    spin: rng.range(-1, 1),
    phase: rng.range(0, 6.28),
  }));
  const flares = [
    { x: 1325, y: 300, radius: 112, name: "HELIOS FLARE" },
    { x: 1640, y: 930, radius: 126, name: "REDLINE CORONA" },
  ];
  return { seed, sites, rocks, flares, rng, charted: new Set(["vesskar", "calder"]) };
}

export function siteLabel(site) {
  if (!site) return "Open drift";
  return site.kind === "station" ? site.name : site.name + " · " + site.epithet;
}

export function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
