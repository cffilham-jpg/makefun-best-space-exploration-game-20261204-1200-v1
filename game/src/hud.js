import { UPGRADE_LIST } from "./config.js";
import { distanceBetween, siteLabel } from "./galaxy.js";
import { estimateFuel } from "./ship.js";

const el = (id) => document.getElementById(id);
const number = (value) => Math.round(value).toLocaleString("en-US");

export function wireHud(onAction) {
  el("modal").addEventListener("click", (event) => {
    if (event.target.closest("[data-action]")) onAction(event.target.closest("[data-action]").dataset.action);
  });
  el("upgrade-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (button) onAction(button.dataset.action);
  });
}

function showModal(world) {
  const modal = el("modal");
  const content = el("modal-content");
  if (["flight", "surface", "station"].includes(world.mode) && !world.paused) {
    modal.classList.add("hidden");
    return;
  }
  modal.classList.remove("hidden");
  if (world.mode === "title") {
    content.innerHTML =
      '<div class="modal-kicker">STARWARD SURVEY CORPS · FLIGHT 08</div>' +
      '<h1 class="modal-title">STARWARD<br>DRIFT</h1>' +
      '<div class="modal-subtitle">CHART. SCAN. DISCOVER.</div><div class="modal-rule"></div>' +
      '<div class="modal-copy">Fourteen sites mark this quiet sector. Drift between them, scan what the dark is hiding, and bring your discoveries to the Far Beacon.</div>' +
      '<div class="modal-controls"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> PILOT</span><span><kbd>E</kbd> SCAN</span><span><kbd>F</kbd> LAND</span><span><kbd>TAB</kbd> CHART</span></div>' +
      '<button class="primary-button" data-action="start">BEGIN EXPEDITION &nbsp; ↗</button>';
  } else if (world.paused) {
    content.innerHTML =
      '<div class="modal-kicker">AUTOPILOT HOLDING COURSE</div><h2 class="modal-title">PAUSED</h2>' +
      '<div class="modal-subtitle">PRESS P TO RESUME YOUR FLIGHT</div>' +
      '<button class="primary-button" data-action="resume">RESUME FLIGHT</button>';
  } else {
    const won = world.mode === "complete";
    const title = won ? "EXPEDITION<br>COMPLETE" : "EXPEDITION<br>LOST";
    const result = '<div class="result-label">SCIENCE RECOVERED</div><div class="result-score">' + number(world.ship.science) + '</div>' +
      '<div class="result-detail">DISCOVERIES ' + world.visited.size + ' &nbsp;·&nbsp; SITES CHARTED ' + world.galaxy.charted.size + '/14</div>' +
      '<div class="result-best">BEST EXPEDITION &nbsp; ' + number(world.best) + '</div>';
    content.innerHTML =
      '<div class="modal-kicker">' + (won ? "FAR BEACON / SIGNAL RECEIVED" : "MISSION CONTROL / FLIGHT ENDED") + '</div>' +
      '<h2 class="modal-title">' + title + '</h2>' + result +
      (won ? "" : '<div class="result-cause">' + world.cause + '</div>') +
      '<button class="primary-button" data-action="restart">PRESS R TO FLY AGAIN</button>';
  }
}

function renderLog(world) {
  const list = el("log-list");
  const entries = world.log.slice(0, 6);
  el("log-count").textContent = String(world.log.length).padStart(2, "0");
  if (!entries.length) {
    list.innerHTML = '<div class="empty-log">NO FILES YET · SCAN A SIGNAL</div>';
    return;
  }
  const glyphs = { discovery: "✧", scan: "⌁", signal: "◉", station: "⌖", cargo: "▣" };
  list.innerHTML = entries.map((entry, index) =>
    '<div class="log-entry ' + entry.kind + (index === 0 && world.timer - entry.time < 1.5 ? " new-flash" : "") + '">' +
      '<span class="log-glyph">' + (glyphs[entry.kind] || "✧") + '</span><span class="log-copy"><b>' + entry.title + '</b><small>' + entry.detail + '</small></span></div>'
  ).join("");
}

function renderUpgrades(world) {
  const panel = el("upgrade-panel");
  if (world.mode !== "station") {
    panel.classList.add("hidden");
    return;
  }
  panel.classList.remove("hidden");
  const list = el("upgrade-list");
  const rows = UPGRADE_LIST.map((upgrade) => {
    const done = world.ship.upgrades.has(upgrade.id);
    return '<button class="service-button' + (done ? " done" : "") + '" data-action="upgrade:' + upgrade.id + '">' +
      '<span><b>' + upgrade.name + '</b><small>' + (done ? "INSTALLED" : upgrade.detail) + '</small></span><i>' + (done ? "✓" : upgrade.cost + " SCI") + '</i></button>';
  }).join("");
  list.innerHTML = '<button class="service-button refuel" data-action="refuel"><span><b>REFUEL</b><small>Trade 4 cargo or 15 science</small></span><i>↗</i></button>' + rows +
    '<button class="service-button" data-action="land"><span><b>UNDOCK</b><small>Return to open flight</small></span><i>F</i></button>';
}

export function updateHud(world) {
  const ship = world.ship;
  const waypoint = world.galaxy.sites.find((site) => site.id === world.waypointId);
  const distance = waypoint ? distanceBetween(ship, waypoint) : 0;
  el("fuel-value").textContent = number(ship.fuel);
  el("fuel-cap").textContent = number(ship.fuelCap);
  el("fuel-bar").style.width = Math.max(0, Math.min(100, ship.fuel / ship.fuelCap * 100)) + "%";
  el("hull-value").textContent = number(ship.hull);
  el("hull-cap").textContent = number(ship.hullCap);
  el("hull-bar").style.width = Math.max(0, Math.min(100, ship.hull / ship.hullCap * 100)) + "%";
  el("science-value").textContent = number(ship.science).padStart(3, "0");
  el("cargo-value").textContent = String(ship.cargo).padStart(2, "0");
  el("cargo-cap").textContent = number(ship.cargoCap);
  el("waypoint-name").textContent = waypoint ? siteLabel(waypoint).toUpperCase() : "OPEN DRIFT";
  el("waypoint-distance").innerHTML = (distance / 100).toFixed(1) + ' <i>AU</i>';
  el("waypoint-fuel").innerHTML = estimateFuel(ship, waypoint) + ' <i>FUEL</i>';
  el("waypoint-state").textContent = world.chart ? "CHART OPEN" : "PLOTTED";
  const closest = world.mode === "surface" ? world.surface.site : world.galaxy.sites
    .slice().sort((a, b) => distanceBetween(ship, a) - distanceBetween(ship, b))[0];
  el("contact-name").textContent = (closest?.name || "OPEN SPACE").toUpperCase();
  el("contact-kind").textContent = world.mode === "surface" ? "SURFACE SURVEY IN PROGRESS" : closest ? (closest.explored ? closest.kind.toUpperCase() + " · " + Math.round(distanceBetween(ship, closest)) + " KM" : "UNSCANNED SIGNAL · " + Math.round(distanceBetween(ship, closest)) + " KM") : "NO CONTACT";
  const mode = world.chart ? "STAR CHART / PLOTTING" : world.mode === "surface" ? "PLANETARY SURFACE SURVEY" : world.mode === "station" ? "STATION DOCKED / SERVICES ONLINE" : "EXPLORATION FLIGHT";
  el("interface").classList.toggle("chart-mode", world.chart);
  el("interface").classList.toggle("cover-mode", Boolean(world.coverShot));
  el("mode-label").firstChild.textContent = mode + " ";
  el("chart-hint").classList.add("hidden");
  el("toast").classList.toggle("hidden", !world.toast || world.timer > world.toast.until);
  el("toast").textContent = world.toast?.message || "";
  const banner = el("banner");
  banner.className = "banner hidden";
  if (world.banner && world.timer < world.banner.until && world.mode !== "complete" && world.mode !== "lost") {
    banner.className = "banner " + world.banner.style + (world.banner.title === "NEW DISCOVERY" ? " discovery-focus" : "");
    banner.innerHTML = '<b>' + world.banner.title + '</b><small>' + world.banner.detail + '</small>';
  }
  el("status").textContent = world.mode + " · fuel " + number(ship.fuel) + " · science " + number(ship.science) + " · cargo " + ship.cargo;
  renderLog(world);
  renderUpgrades(world);
  showModal(world);
}
