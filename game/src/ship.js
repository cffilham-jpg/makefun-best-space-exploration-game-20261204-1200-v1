import { START } from "./config.js";

export function createShip() {
  return {
    x: START.x, y: START.y, vx: 26, vy: -8, angle: -0.42,
    fuel: START.fuel, fuelCap: START.fuelCap, hull: START.hull, hullCap: START.hull,
    cargo: 0, cargoCap: START.cargoCap, science: 0, upgrades: new Set(),
    trail: [], heat: 0, thrusting: false, boosting: false,
  };
}

export function estimateFuel(ship, target) {
  if (!target) return 0;
  const distance = Math.hypot(target.x - ship.x, target.y - ship.y);
  return Math.max(1, Math.ceil(distance * 0.035 + Math.hypot(ship.vx, ship.vy) * 0.04));
}

export function updateShip(ship, controls, dt) {
  const turn = Number(controls.right) - Number(controls.left);
  ship.angle += turn * 2.65 * dt;
  ship.thrusting = Boolean(controls.thrust && ship.fuel > 0);
  ship.boosting = Boolean(ship.thrusting && controls.boost);
  if (ship.thrusting) {
    const boost = ship.boosting ? 1.62 : 1;
    const accel = 190 * boost;
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;
    ship.fuel = Math.max(0, ship.fuel - (ship.boosting ? 13 : 5.2) * dt);
    ship.heat = Math.min(1, ship.heat + dt * 3.8);
  } else {
    ship.heat = Math.max(0, ship.heat - dt * 2.3);
  }
  if (controls.brake) {
    const brake = Math.min(1, dt * 1.9);
    ship.vx *= 1 - brake;
    ship.vy *= 1 - brake;
  }
  const drag = Math.pow(0.996, dt * 60);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 330) {
    ship.vx *= 330 / speed;
    ship.vy *= 330 / speed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 46) ship.trail.shift();
}

export function resetShip(ship) {
  Object.assign(ship, createShip());
}
