export const VIEW = Object.freeze({ width: 1280, height: 720, step: 1 / 60, worldWidth: 1900, worldHeight: 1320 });
export const PALETTE = Object.freeze({
  ink: "#06101d", panel: "#0b1928", cyan: "#62eee0", pale: "#dffcf5", gold: "#ffd28a",
  muted: "#7994a4", coral: "#ff6e6b", violet: "#a98bff", green: "#9bffc8",
});
export const START = Object.freeze({ x: 430, y: 690, fuel: 80, fuelCap: 100, hull: 100, cargoCap: 12 });
export const SITE_SEEDS = Object.freeze([
  { id: "vesskar", name: "Vesskar", epithet: "Glass Dunes", kind: "desert", x: 745, y: 430, yield: 40, hazard: 1, radius: 40, scanned: true },
  { id: "thrensong", name: "Thren", epithet: "Singing Ice", kind: "frost", x: 1020, y: 350, yield: 54, hazard: 2, radius: 36 },
  { id: "pelagos", name: "Pelagos", epithet: "Blue Archive", kind: "ocean", x: 720, y: 905, yield: 48, hazard: 1, radius: 44 },
  { id: "verdance", name: "Verdance", epithet: "Canopy Reach", kind: "jungle", x: 1260, y: 710, yield: 68, hazard: 2, radius: 42 },
  { id: "cinder", name: "Cinderwake", epithet: "Ember Crown", kind: "ember", x: 340, y: 290, yield: 72, hazard: 3, radius: 38 },
  { id: "morrow", name: "Morrow", epithet: "Quiet Stone", kind: "barren", x: 1385, y: 1015, yield: 31, hazard: 1, radius: 34 },
  { id: "calder", name: "Calder Station", epithet: "Wayfarer Pier", kind: "station", x: 550, y: 830, yield: 0, hazard: 0, radius: 32, scanned: true },
  { id: "lumen", name: "Lumen Station", epithet: "Relay Nine", kind: "station", x: 1080, y: 870, yield: 0, hazard: 0, radius: 34 },
  { id: "anvil", name: "Anvil Station", epithet: "The Quiet Forge", kind: "station", x: 1500, y: 440, yield: 0, hazard: 0, radius: 34 },
  { id: "hollow", name: "The Hollow Choir", epithet: "Derelict Array", kind: "derelict", x: 915, y: 585, yield: 52, hazard: 2, radius: 24 },
  { id: "kepler", name: "Kepler's Lantern", epithet: "Signal Cache", kind: "cache", x: 420, y: 1015, yield: 44, hazard: 1, radius: 22 },
  { id: "mercy", name: "Mercy Call", epithet: "Distress Signal", kind: "distress", x: 1470, y: 770, yield: 86, hazard: 2, radius: 22 },
  { id: "shards", name: "The Shardwake", epithet: "Drifting Belt", kind: "asteroids", x: 815, y: 180, yield: 60, hazard: 3, radius: 62 },
  { id: "far", name: "Far Beacon", epithet: "Edge of the Known", kind: "beacon", x: 1780, y: 220, yield: 100, hazard: 1, radius: 34 },
]);
export const UPGRADE_LIST = Object.freeze([
  { id: "tank", name: "Ion Tank", detail: "+60% fuel capacity", cost: 120 },
  { id: "scanner", name: "Long Scanner", detail: "scan range ×1.8", cost: 100 },
  { id: "plating", name: "Hull Plating", detail: "+50% hull capacity", cost: 140 },
  { id: "cargo", name: "Cargo Bay", detail: "double cargo capacity", cost: 90 },
]);
export const WORLD_TYPES = Object.freeze({
  ember: { color: "#ff896d", secondary: "#ffc078", label: "EMBER WORLD" },
  desert: { color: "#e8b675", secondary: "#ffe1a6", label: "DESERT WORLD" },
  ocean: { color: "#55d3dc", secondary: "#9effed", label: "OCEAN WORLD" },
  frost: { color: "#a5c9ff", secondary: "#e2f5ff", label: "FROST WORLD" },
  jungle: { color: "#91db93", secondary: "#d8f7a2", label: "JUNGLE WORLD" },
  barren: { color: "#a9adbb", secondary: "#d8d6cb", label: "BARREN WORLD" },
});
