import { PALETTE, VIEW, WORLD_TYPES } from "./config.js";
import { distanceBetween, siteLabel } from "./galaxy.js";
import { estimateFuel } from "./ship.js";
import { makeRng } from "./rng.js";

const stars = (() => {
  const rng = makeRng(51107);
  return Array.from({ length: 210 }, () => ({
    x: rng.range(0, VIEW.width), y: rng.range(0, VIEW.height),
    r: rng.range(0.45, 1.8), a: rng.range(0.18, 0.83), phase: rng.range(0, 7),
  }));
})();

function roundedRect(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}

function background(ctx, time) {
  const base = ctx.createLinearGradient(0, 0, 1280, 720);
  base.addColorStop(0, "#071323");
  base.addColorStop(0.52, "#0a1728");
  base.addColorStop(1, "#10182b");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 1280, 720);
  const clouds = [
    { x: 270, y: 180, rx: 310, ry: 165, color: "70,103,155", alpha: 0.14 },
    { x: 885, y: 510, rx: 400, ry: 205, color: "31,140,142", alpha: 0.12 },
    { x: 1100, y: 125, rx: 230, ry: 132, color: "128,88,153", alpha: 0.11 },
  ];
  for (const cloud of clouds) {
    const gradient = ctx.createRadialGradient(cloud.x, cloud.y, 8, cloud.x, cloud.y, cloud.rx);
    gradient.addColorStop(0, "rgba(" + cloud.color + "," + cloud.alpha + ")");
    gradient.addColorStop(1, "rgba(" + cloud.color + ",0)");
    ctx.save();
    ctx.translate(0, Math.sin(time * 0.04 + cloud.x) * 8);
    ctx.scale(1, cloud.ry / cloud.rx);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cloud.x, cloud.y * cloud.rx / cloud.ry, cloud.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const star of stars) {
    const twinkle = 0.72 + Math.sin(time * 1.3 + star.phase) * 0.28;
    ctx.fillStyle = "rgba(205,236,255," + star.a * twinkle + ")";
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(139,195,213,0.055)";
  ctx.lineWidth = 1;
  for (let x = 24; x < 1280; x += 72) {
    ctx.beginPath(); ctx.moveTo(x, 78); ctx.lineTo(x, 664); ctx.stroke();
  }
  for (let y = 98; y < 680; y += 72) {
    ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(1256, y); ctx.stroke();
  }
}

function cameraFor(world) {
  const ship = world.ship;
  return {
    x: Math.max(0, Math.min(VIEW.worldWidth - 1280, ship.x - 640)),
    y: Math.max(0, Math.min(VIEW.worldHeight - 720, ship.y - 360)),
  };
}

export function worldToScreen(world, x, y) {
  if (world.chart) return chartProject(world, x, y);
  const camera = cameraFor(world);
  return { x: x - camera.x, y: y - camera.y };
}

export function chartProject(world, x, y) {
  const left = 210, top = 126, width = 970, height = 510;
  return {
    x: left + x / VIEW.worldWidth * width,
    y: top + y / VIEW.worldHeight * height,
  };
}

export function screenToWorld(world, x, y) {
  if (world.chart) {
    const left = 210, top = 126, width = 970, height = 510;
    return { x: (x - left) / width * VIEW.worldWidth, y: (y - top) / height * VIEW.worldHeight };
  }
  const camera = cameraFor(world);
  return { x: x + camera.x, y: y + camera.y };
}

function text(ctx, value, x, y, size = 12, color = PALETTE.pale, weight = 600, align = "left") {
  ctx.font = weight + " " + size + "px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function glow(ctx, x, y, radius, color, alpha = 0.5) {
  let rgb = color;
  if (color.startsWith("#")) {
    const value = color.slice(1);
    const full = value.length === 3 ? value.split("").map((part) => part + part).join("") : value;
    rgb = "rgb(" + parseInt(full.slice(0, 2), 16) + "," + parseInt(full.slice(2, 4), 16) + "," + parseInt(full.slice(4, 6), 16) + ")";
  }
  const channels = rgb.match(/[\d.]+/g) || [100, 220, 210];
  const center = "rgba(" + channels[0] + "," + channels[1] + "," + channels[2] + "," + alpha + ")";
  const edge = "rgba(" + channels[0] + "," + channels[1] + "," + channels[2] + ",0)";
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, center);
  gradient.addColorStop(1, edge);
  ctx.fillStyle = gradient;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
}

function drawDust(ctx, world, camera) {
  for (let i = 0; i < 34; i++) {
    const x = ((i * 137 + camera.x * 0.34) % 1360 + 1360) % 1360 - 40;
    const y = ((i * 89 + camera.y * 0.25) % 800 + 800) % 800 - 40;
    ctx.fillStyle = "rgba(123,197,211," + (0.13 + (i % 4) * 0.04) + ")";
    ctx.fillRect(x, y, i % 3 === 0 ? 2 : 1, 1);
  }
}

function drawFlare(ctx, zone, time, project) {
  const point = project(zone.x, zone.y);
  const r = zone.radius;
  ctx.save();
  ctx.globalAlpha = 0.7;
  const grad = ctx.createRadialGradient(point.x, point.y, r * 0.1, point.x, point.y, r);
  grad.addColorStop(0, "rgba(255,69,81,0.18)");
  grad.addColorStop(0.72, "rgba(255,69,81,0.1)");
  grad.addColorStop(1, "rgba(255,69,81,0)");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(point.x, point.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.setLineDash([4, 8]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(255,106,112," + (0.27 + Math.sin(time * 2) * 0.1) + ")";
  ctx.beginPath(); ctx.arc(point.x, point.y, r * (0.82 + Math.sin(time * 1.1) * 0.015), 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  text(ctx, "☼ " + zone.name, point.x, point.y - r - 16, 9, "#ff8c84", 700, "center");
}

function drawPlanet(ctx, site, p, time) {
  const style = WORLD_TYPES[site.kind];
  const r = site.radius * 1.25;
  if (!style) return;
  glow(ctx, p.x, p.y, r * 2.5, style.color, 0.18);
  ctx.save();
  ctx.shadowColor = style.color;
  ctx.shadowBlur = 22;
  const sphere = ctx.createRadialGradient(p.x - r * 0.32, p.y - r * 0.38, r * 0.08, p.x, p.y, r);
  sphere.addColorStop(0, style.secondary);
  sphere.addColorStop(0.32, style.color);
  sphere.addColorStop(0.8, style.color);
  sphere.addColorStop(1, "#202b43");
  ctx.fillStyle = sphere;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.save();
  ctx.beginPath(); ctx.arc(p.x, p.y, r - 1, 0, Math.PI * 2); ctx.clip();
  if (site.kind === "desert") {
    ctx.fillStyle = "rgba(114,58,75,0.45)";
    for (let band = -2; band < 3; band++) {
      ctx.beginPath(); ctx.ellipse(p.x, p.y + band * r * 0.42 + Math.sin(time * 0.25 + site.phase) * 2, r * 1.2, r * 0.12, -0.23, 0, Math.PI * 2); ctx.fill();
    }
  } else if (site.kind === "ocean") {
    ctx.strokeStyle = "rgba(222,255,250,0.52)";
    ctx.lineWidth = 4;
    for (let band = -1; band < 3; band++) {
      ctx.beginPath(); ctx.ellipse(p.x - 5, p.y + band * r * 0.58, r * 0.94, r * 0.15, 0.2, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (site.kind === "frost") {
    ctx.strokeStyle = "rgba(236,253,255,0.55)";
    ctx.lineWidth = 3;
    for (let band = -1; band < 2; band++) {
      ctx.beginPath(); ctx.ellipse(p.x, p.y + band * r * 0.7, r, r * 0.08, -0.1, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (site.kind === "jungle") {
    ctx.fillStyle = "rgba(27,92,84,0.45)";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.ellipse(p.x + Math.sin(i * 1.6) * r * 0.7, p.y + (i - 2) * r * 0.36, r * 0.7, r * 0.14, 0.15, 0, Math.PI * 2); ctx.fill();
    }
  } else if (site.kind === "barren") {
    ctx.fillStyle = "rgba(40,45,65,0.38)";
    for (let i = 0; i < 7; i++) {
      const x = p.x + Math.sin(i * 14.2 + site.phase) * r * 0.78;
      const y = p.y + Math.cos(i * 9.2) * r * 0.78;
      ctx.beginPath(); ctx.ellipse(x, y, 2 + i % 4, 1.8 + i % 3, 0.5, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    ctx.fillStyle = "rgba(86,39,40,0.43)";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.ellipse(p.x + Math.sin(i * 2.1) * r * 0.8, p.y + i * 7 - 14, r * 0.7, r * 0.12, -0.28, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(240,255,255,0.65)";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, -2.5, -1.15); ctx.stroke();
  ctx.restore();
}

function drawStation(ctx, site, p, time) {
  const r = site.radius * 0.92;
  glow(ctx, p.x, p.y, r * 2.4, "#5ce7d8", 0.24);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(time * 0.16 + site.phase) * 0.035);
  ctx.strokeStyle = "rgba(116,245,226,0.65)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.42, r * 0.56, -0.28, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "rgba(178,255,237,0.32)";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.7, r * 0.72, -0.28, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#d6fff4";
  ctx.fillRect(-r * 0.8, -4, r * 1.6, 8);
  ctx.fillStyle = "#57dcca";
  ctx.fillRect(-5, -r * 0.64, 10, r * 1.28);
  ctx.fillStyle = "#ffdc97";
  ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawAnomaly(ctx, site, p, time) {
  const pulse = 1 + Math.sin(time * 2.2 + site.phase) * 0.08;
  const r = site.radius * 0.9 * pulse;
  const color = site.kind === "distress" ? "#ff8c83" : site.kind === "cache" ? "#ffd48e" : "#b39aff";
  glow(ctx, p.x, p.y, r * 2.8, color, 0.22);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(time * (site.kind === "derelict" ? 0.12 : 0.25) + site.phase);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash(site.kind === "distress" ? [3, 4] : []);
  ctx.beginPath();
  if (site.kind === "derelict") {
    ctx.moveTo(-r, -r * 0.15); ctx.lineTo(-r * 0.45, -r * 0.48); ctx.lineTo(0, -r * 0.12);
    ctx.lineTo(r * 0.28, -r * 0.58); ctx.lineTo(r, -r * 0.12); ctx.lineTo(r * 0.52, r * 0.46);
    ctx.lineTo(-r * 0.12, r * 0.54); ctx.closePath();
  } else if (site.kind === "cache") {
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.9, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.9, 0); ctx.closePath();
    ctx.moveTo(-r * 0.42, 0); ctx.lineTo(r * 0.42, 0);
  } else {
    ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
    ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
    ctx.moveTo(0, -r); ctx.lineTo(0, r);
  }
  ctx.stroke();
  ctx.restore();
  text(ctx, site.kind === "cache" ? "◇" : site.kind === "distress" ? "SOS" : "✳", p.x, p.y + 1, 12, color, 800, "center");
}

function drawBeacon(ctx, p, time) {
  glow(ctx, p.x, p.y, 92, "#9df6eb", 0.18);
  ctx.save();
  ctx.translate(p.x, p.y);
  const glowLevel = 0.77 + Math.sin(time * 2) * 0.14;
  ctx.shadowColor = "#8effea";
  ctx.shadowBlur = 25;
  ctx.fillStyle = "#d5fff1";
  ctx.beginPath();
  ctx.moveTo(0, -40); ctx.lineTo(8, -9); ctx.lineTo(5, 20); ctx.lineTo(-5, 20); ctx.lineTo(-8, -9); ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(161,255,231," + glowLevel + ")";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-14, 23); ctx.lineTo(0, -55); ctx.lineTo(14, 23); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 5, 23, 7, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawRockField(ctx, world, project) {
  for (const rock of world.galaxy.rocks) {
    const p = project(rock.x, rock.y);
    if (p.x < -30 || p.x > 1310 || p.y < -30 || p.y > 750) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(world.timer * rock.spin + rock.phase);
    ctx.fillStyle = "#8791a4";
    ctx.strokeStyle = "rgba(228,230,220,0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-rock.radius, -rock.radius * 0.4);
    ctx.lineTo(-rock.radius * 0.35, -rock.radius);
    ctx.lineTo(rock.radius * 0.72, -rock.radius * 0.7);
    ctx.lineTo(rock.radius, rock.radius * 0.34);
    ctx.lineTo(rock.radius * 0.2, rock.radius * 0.86);
    ctx.lineTo(-rock.radius * 0.72, rock.radius * 0.66);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function drawSiteLabel(ctx, site, p, chart = false) {
  if (!site.explored && chart) return;
  const label = site.explored ? (chart ? site.name : siteLabel(site)).toUpperCase() : "?";
  if (!site.explored && !chart) {
    ctx.strokeStyle = "rgba(149,173,194,0.36)";
    ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(p.x, p.y + 17); ctx.lineTo(p.x, p.y + 26); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, "?", p.x, p.y + 31, 11, "#9eb2c0", 800, "center");
    return;
  }
  const width = Math.min(230, Math.max(66, label.length * 6.1 + 18));
  const y = p.y + Math.max(25, site.radius * 0.88);
  roundedRect(ctx, p.x - width / 2, y - 9, width, 18, 4, "rgba(5,15,27,0.76)", "rgba(120,210,208,0.24)");
  text(ctx, label, p.x, y, chart ? 9 : 9, site.kind === "beacon" ? "#b1fff0" : "#c5dce3", 700, "center");
  if (site.kind === "beacon") text(ctx, "EXPEDITION GOAL", p.x, y + 14, 8, "#7cf4df", 700, "center");
}

function drawSites(ctx, world, project, chart = false) {
  for (const site of world.galaxy.sites) {
    const p = project(site.x, site.y);
    if (!chart && (p.x < -130 || p.x > 1410 || p.y < -130 || p.y > 850)) continue;
    if (chart && !site.explored) {
      ctx.strokeStyle = "rgba(156,185,198,0.36)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2); ctx.stroke();
      text(ctx, "?", p.x, p.y + 1, 11, "#b3c3ca", 800, "center");
      drawSiteLabel(ctx, site, p, chart);
      continue;
    }
    const iconSite = chart ? { ...site, radius: site.radius * 0.44 } : site;
    if (site.kind === "station") drawStation(ctx, iconSite, p, world.timer);
    else if (site.kind === "derelict" || site.kind === "cache" || site.kind === "distress") drawAnomaly(ctx, iconSite, p, world.timer);
    else if (site.kind === "beacon") drawBeacon(ctx, p, world.timer);
    else if (site.kind === "asteroids") {
      ctx.strokeStyle = "rgba(193,205,220,0.4)";
      ctx.setLineDash([5, 7]);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, iconSite.radius, iconSite.radius * 1.28, 0.16, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    } else drawPlanet(ctx, iconSite, p, world.timer);
    ctx.strokeStyle = site.explored ? "rgba(120,236,220,0.4)" : "rgba(180,200,220,0.21)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(chart ? 10 : 15, iconSite.radius * 1.45), 0, Math.PI * 2); ctx.stroke();
    drawSiteLabel(ctx, site, p, chart);
  }
}

function drawWaypoint(ctx, world, project) {
  const target = world.galaxy.sites.find((site) => site.id === world.waypointId);
  if (!target) return;
  const origin = project(world.ship.x, world.ship.y);
  const dest = project(target.x, target.y);
  if (dest.x > 30 && dest.x < 1250 && dest.y > 80 && dest.y < 660) {
    ctx.setLineDash([5, 9]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(99,242,220,0.55)";
    ctx.beginPath(); ctx.moveTo(origin.x, origin.y); ctx.lineTo(dest.x, dest.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "#85ffeb";
    ctx.beginPath(); ctx.arc(dest.x, dest.y, 13 + Math.sin(world.timer * 3) * 2, 0, Math.PI * 2); ctx.stroke();
  } else {
    const angle = Math.atan2(dest.y - origin.y, dest.x - origin.x);
    const x = Math.max(66, Math.min(1214, dest.x));
    const y = Math.max(100, Math.min(640, dest.y));
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.fillStyle = "#8dfff0";
    ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -8); ctx.lineTo(-4, 0); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
    text(ctx, target.name.toUpperCase(), x, y + 17, 8, "#9affec", 700, "center");
  }
}

function drawShip(ctx, world, project) {
  const ship = world.ship;
  const p = project(ship.x, ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  for (let i = 0; i < ship.trail.length; i++) {
    const point = project(ship.trail[i].x, ship.trail[i].y);
    const opacity = (i / ship.trail.length) * 0.38;
    ctx.fillStyle = "rgba(106,237,222," + opacity + ")";
    ctx.beginPath(); ctx.arc(point.x, point.y, 1.2 + i / ship.trail.length * 1.8, 0, Math.PI * 2); ctx.fill();
  }
  if (ship.thrusting) {
    const flame = 28 + Math.sin(world.timer * 58) * 8 + ship.heat * 10;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ship.angle);
    ctx.shadowColor = ship.boosting ? "#ff9a70" : "#69ffe0";
    ctx.shadowBlur = 25;
    ctx.fillStyle = ship.boosting ? "#ffe0a1" : "#c4fff1";
    ctx.beginPath(); ctx.moveTo(-10, -7); ctx.lineTo(-flame - 16, 0); ctx.lineTo(-10, 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = ship.boosting ? "#ff826a" : "#57d9ed";
    ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(-flame, 0); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  glow(ctx, p.x, p.y, 44, "#75e9dc", 0.22);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ship.angle);
  ctx.shadowColor = "#85fff0"; ctx.shadowBlur = 16;
  ctx.fillStyle = "#e7fff6";
  ctx.strokeStyle = "#53dece"; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-12, -10); ctx.lineTo(-7, 0); ctx.lineTo(-12, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#76d9ed";
  ctx.beginPath(); ctx.ellipse(1, 0, 5.4, 3.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.78)"; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-9, 0); ctx.stroke();
  ctx.restore();
  if (speed > 10) {
    const driftAngle = Math.atan2(ship.vy, ship.vx);
    ctx.strokeStyle = "rgba(177,222,227,0.26)";
    ctx.beginPath();
    ctx.moveTo(p.x - Math.cos(driftAngle) * 17, p.y - Math.sin(driftAngle) * 17);
    ctx.lineTo(p.x - Math.cos(driftAngle) * Math.min(50, speed * 0.22), p.y - Math.sin(driftAngle) * Math.min(50, speed * 0.22));
    ctx.stroke();
  }
}

function drawEffects(ctx, world, project) {
  for (const ring of world.rings) {
    const p = project(ring.x, ring.y);
    ctx.strokeStyle = "rgba(106,246,229," + Math.max(0, ring.life / ring.maxLife * 0.7) + ")";
    ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.arc(p.x, p.y, ring.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(168,255,240," + Math.max(0, ring.life / ring.maxLife * 0.25) + ")";
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(p.x, p.y, ring.radius, 0, Math.PI * 2); ctx.stroke();
  }
  for (const particle of world.particles) {
    const p = project(particle.x, particle.y);
    ctx.globalAlpha = Math.max(0, Math.min(1, particle.life * 1.7));
    ctx.fillStyle = particle.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, particle.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const item of world.floaters) {
    const p = project(item.x, item.y);
    ctx.globalAlpha = Math.min(1, item.life * 1.7);
    text(ctx, item.message, p.x, p.y, 12, item.color, 800, "center");
  }
  ctx.globalAlpha = 1;
}

function drawFlight(ctx, world) {
  const camera = cameraFor(world);
  const project = (x, y) => ({ x: x - camera.x, y: y - camera.y });
  drawDust(ctx, world, camera);
  for (const flare of world.galaxy.flares) drawFlare(ctx, flare, world.timer, project);
  drawRockField(ctx, world, project);
  drawSites(ctx, world, project);
  drawWaypoint(ctx, world, project);
  drawEffects(ctx, world, project);
  drawShip(ctx, world, project);
  const shipScreen = project(world.ship.x, world.ship.y);
  if (world.shake > 0) {
    ctx.fillStyle = "rgba(255,84,89," + Math.min(0.12, world.shake * 0.014) + ")";
    ctx.fillRect(0, 0, 1280, 720);
  }
  const target = world.galaxy.sites.find((site) => site.id === world.waypointId);
  if (target) {
    const targetScreen = project(target.x, target.y);
    if (targetScreen.x < 55 || targetScreen.x > 1225 || targetScreen.y < 95 || targetScreen.y > 650) {
      const angle = Math.atan2(targetScreen.y - shipScreen.y, targetScreen.x - shipScreen.x);
      const x = Math.max(39, Math.min(1241, targetScreen.x));
      const y = Math.max(95, Math.min(650, targetScreen.y));
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
      ctx.fillStyle = "#7cf5e0";
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-7, -6); ctx.lineTo(-3, 0); ctx.lineTo(-7, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
}

function drawChart(ctx, world) {
  ctx.fillStyle = "#050c18";
  ctx.fillRect(0, 0, 1280, 720);
  for (const star of stars) {
    ctx.fillStyle = "rgba(198,226,246," + star.a * 0.72 + ")";
    ctx.fillRect(star.x, star.y, star.r, star.r);
  }
  roundedRect(ctx, 26, 24, 1228, 672, 12, "rgba(9,23,39,0.74)", "rgba(93,229,212,0.24)");
  text(ctx, "STARWARD / NAVIGATION ARRAY", 54, 54, 14, "#bff9eb", 800);
  text(ctx, "SECTOR 04 · LYRA REACH", 54, 77, 9, "#7f9ba9", 700);
  const shipPoint = chartProject(world, world.ship.x, world.ship.y);
  const target = world.galaxy.sites.find((site) => site.id === world.waypointId);
  if (target) {
    const dest = chartProject(world, target.x, target.y);
    const midSites = world.galaxy.sites
      .filter((site) => site.id !== target.id && site.id !== "far" && site.explored)
      .sort((a, b) => distanceBetween(world.ship, a) + distanceBetween(a, target) - distanceBetween(world.ship, b) - distanceBetween(b, target))
      .slice(0, 2);
    const stops = [shipPoint, ...midSites.map((site) => chartProject(world, site.x, site.y)), dest];
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(103,240,221,0.82)";
    ctx.setLineDash([8, 7]);
    ctx.beginPath(); ctx.moveTo(stops[0].x, stops[0].y);
    for (let i = 1; i < stops.length; i++) ctx.lineTo(stops[i].x, stops[i].y);
    ctx.stroke(); ctx.setLineDash([]);
    for (const stop of stops.slice(1, -1)) {
      ctx.fillStyle = "#a3fff0";
      ctx.beginPath(); ctx.arc(stop.x, stop.y, 4, 0, Math.PI * 2); ctx.fill();
    }
    const jumps = world.routeDemo ? 3 : Math.max(1, stops.length - 1);
    const fuel = world.routeDemo ? 42 : estimateFuel(world.ship, target);
    roundedRect(ctx, 775, 34, 420, 54, 8, "rgba(15,46,57,0.9)", "rgba(113,240,218,0.43)");
    text(ctx, "ROUTE " + jumps + " JUMPS  ·  " + fuel + " FUEL", 985, 60, 16, "#a2ffed", 800, "center");
  }
  for (const flare of world.galaxy.flares) {
    const p = chartProject(world, flare.x, flare.y);
    ctx.fillStyle = "rgba(255,72,80,0.1)";
    ctx.beginPath(); ctx.arc(p.x, p.y, flare.radius / VIEW.worldWidth * 970, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,103,106,0.62)";
    ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.arc(p.x, p.y, flare.radius / VIEW.worldWidth * 970, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, flare.name, p.x, p.y - 40, 8, "#ff9791", 700, "center");
  }
  drawSites(ctx, world, (x, y) => chartProject(world, x, y), true);
  const player = chartProject(world, world.ship.x, world.ship.y);
  glow(ctx, player.x, player.y, 29, "#78fff0", 0.26);
  ctx.save(); ctx.translate(player.x, player.y); ctx.rotate(world.ship.angle);
  ctx.fillStyle = "#eafff7";
  ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -6); ctx.lineTo(-5, 0); ctx.lineTo(-8, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, "YOU ARE HERE", player.x, player.y - 22, 8, "#97ffec", 800, "center");
  text(ctx, "CLICK A CONTACT TO PLOT  ·  TAB / ESC TO RETURN", 55, 676, 9, "#7794a5", 700);
  text(ctx, "14 CONTACTS", 1198, 676, 9, "#8db1bd", 700, "right");
}

function drawSurface(ctx, world) {
  const site = world.surface.site;
  const style = WORLD_TYPES[site.kind] || WORLD_TYPES.ocean;
  const sky = ctx.createLinearGradient(0, 0, 0, 465);
  sky.addColorStop(0, "#08142a");
  sky.addColorStop(0.65, "#18334e");
  sky.addColorStop(1, style.color);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 1280, 720);
  for (let i = 0; i < 116; i++) {
    const x = (i * 179 + 41) % 1280;
    const y = (i * 73 + 19) % 390;
    ctx.fillStyle = "rgba(225,250,255," + (0.18 + (i % 4) * 0.12) + ")";
    ctx.fillRect(x, y, i % 7 === 0 ? 2 : 1, 1);
  }
  for (let i = 0; i < 3; i++) {
    const x = 175 + i * 455;
    const r = 24 + i * 8;
    glow(ctx, x, 166 + i * 28, r * 2.2, style.secondary, 0.1);
    ctx.fillStyle = i === 0 ? "#a5d7dc" : "#a1bad8";
    ctx.beginPath(); ctx.arc(x, 165 + i * 30, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(228,254,250,0.34)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, 165 + i * 30, r * 1.45, r * 0.33, -0.24, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = "rgba(6,20,35,0.82)";
  ctx.beginPath(); ctx.moveTo(0, 442);
  for (let x = 0; x <= 1280; x += 32) {
    const y = 404 + Math.sin(x * 0.008 + 1) * 28 + Math.cos(x * 0.018) * 18;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
  const ground = ctx.createLinearGradient(0, 440, 0, 720);
  ground.addColorStop(0, style.color);
  ground.addColorStop(0.38, site.kind === "ocean" ? "#167d83" : "#4b7567");
  ground.addColorStop(1, "#132f3e");
  ctx.fillStyle = ground;
  ctx.beginPath(); ctx.moveTo(0, 472);
  for (let x = 0; x <= 1280; x += 22) ctx.lineTo(x, 475 + Math.sin(x * 0.009 + world.timer * 0.08) * 16 + Math.cos(x * 0.022) * 8);
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(225,255,244,0.18)";
  for (let i = 0; i < 11; i++) {
    ctx.beginPath(); ctx.moveTo(i * 145 - 120, 500); ctx.lineTo(i * 145 + 60, 720); ctx.stroke();
  }
  for (const node of world.surface.nodes) {
    if (node.gathered) continue;
    const pulse = 1 + Math.sin(world.timer * 3 + node.id) * 0.13;
    glow(ctx, node.x, node.y, 39 * pulse, node.hue, 0.25);
    ctx.fillStyle = node.hue;
    ctx.shadowColor = node.hue; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.moveTo(node.x, node.y - 12 * pulse); ctx.lineTo(node.x + 9, node.y); ctx.lineTo(node.x, node.y + 12 * pulse); ctx.lineTo(node.x - 9, node.y); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    text(ctx, "ORE", node.x, node.y + 25, 8, "#e0fff5", 700, "center");
  }
  const rover = world.surface.rover;
  glow(ctx, rover.x, rover.y, 55, "#a3ffee", 0.2);
  ctx.save(); ctx.translate(rover.x, rover.y);
  ctx.fillStyle = "#112534"; ctx.strokeStyle = "#c8fff1"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-26, -14, 52, 22, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#92fff0";
  ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(-4, -30); ctx.lineTo(13, -30); ctx.lineTo(22, -14); ctx.closePath(); ctx.fill();
  for (const x of [-18, 18]) {
    ctx.fillStyle = "#091520"; ctx.beginPath(); ctx.arc(x, 11, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#b9fdf2"; ctx.beginPath(); ctx.arc(x, 11, 4, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = "#ffd58d"; ctx.fillRect(24, -4, 6, 4);
  ctx.restore();
  roundedRect(ctx, 340, 104, 338, 50, 8, "rgba(8,20,34,0.76)", "rgba(127,239,219,0.33)");
  text(ctx, "SURFACE SURVEY / " + site.name.toUpperCase(), 358, 124, 12, "#dcfff4", 800);
  text(ctx, "DRIVE OVER LUMINOUS DEPOSITS TO GATHER", 358, 143, 8, "#9dc9c6", 700);
  text(ctx, "ROVER " + Math.floor(rover.x / 10).toString().padStart(2, "0") + "°", rover.x, rover.y + 43, 8, "#d8fff3", 700, "center");
  for (const item of world.floaters) {
    ctx.globalAlpha = Math.min(1, item.life * 1.7);
    text(ctx, item.message, item.x, item.y, 13, item.color, 800, "center");
  }
  ctx.globalAlpha = 1;
  for (const particle of world.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, particle.life * 1.7));
    ctx.fillStyle = particle.color;
    ctx.beginPath(); ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function render(ctx, world, delta = 0) {
  ctx.save();
  const scaleX = ctx.canvas.width / VIEW.width;
  const scaleY = ctx.canvas.height / VIEW.height;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  background(ctx, world.timer);
  if (world.mode === "surface") drawSurface(ctx, world);
  else drawFlight(ctx, world);
  if (world.chart) drawChart(ctx, world);
  if (world.paused) {
    ctx.fillStyle = "rgba(3,10,18,0.42)";
    ctx.fillRect(0, 0, 1280, 720);
    text(ctx, "FLIGHT PAUSED", 640, 348, 20, "#d8fff2", 800, "center");
    text(ctx, "PRESS P TO RESUME", 640, 380, 9, "#82aaa9", 700, "center");
  }
  ctx.restore();
}

export function siteAtPointer(world, x, y) {
  if (world.chart) {
    let closest = null;
    let distance = Infinity;
    for (const site of world.galaxy.sites) {
      const point = chartProject(world, site.x, site.y);
      const d = Math.hypot(point.x - x, point.y - y);
      if (d < distance) { distance = d; closest = site; }
    }
    return distance < 34 ? closest : null;
  }
  const position = screenToWorld(world, x, y);
  let closest = null;
  let distance = Infinity;
  for (const site of world.galaxy.sites) {
    const d = distanceBetween(site, position);
    if (d < distance) { distance = d; closest = site; }
  }
  return distance < 52 ? closest : null;
}
