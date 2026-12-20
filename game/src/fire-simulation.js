// fire-simulation.js — wildfire cells: ignition clusters, wind-driven spread,
// water extinguishing and steam. Cells sit on a 46 m grid over burnable ground.

import { isBurnable, heightAt, seededRandom } from './terrain-world.js';

export const FIRE_CELL = 46;

export function cellKey(cx, cz) { return cx + ',' + cz; }

// Light `clusters` fire fronts at seeded spots away from lake and runway.
export function igniteFires(seed, clusters, spreadRate) {
  const rand = seededRandom(seed);
  const fires = new Map();
  const centres = [];
  let guard = 0;
  while (centres.length < clusters && guard++ < 400) {
    const x = (rand() - 0.5) * 2300, z = (rand() - 0.5) * 2300;
    if (!isBurnable(x, z)) continue;
    if (Math.hypot(x - 620, z + 760) < 520) continue; // keep the base clear
    if (centres.some((c) => Math.hypot(c.x - x, c.z - z) < 620)) continue;
    centres.push({ x, z });
  }
  for (const c of centres) {
    const radius = 2 + Math.floor(rand() * 2);
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        if (Math.hypot(dx, dz) > radius + rand() * 0.6) continue;
        const x = c.x + dx * FIRE_CELL, z = c.z + dz * FIRE_CELL;
        if (!isBurnable(x, z)) continue;
        const cx = Math.round(x / FIRE_CELL), cz = Math.round(z / FIRE_CELL);
        fires.set(cellKey(cx, cz), {
          cx, cz, x: cx * FIRE_CELL, z: cz * FIRE_CELL,
          y: heightAt(cx * FIRE_CELL, cz * FIRE_CELL),
          intensity: 0.55 + rand() * 0.45, age: rand() * 20,
        });
      }
    }
  }
  return { cells: fires, centres, spreadRate, spreadTimer: 0, extinguished: 0, burnedOut: 0 };
}

// Explicit cluster for screenshot poses, so the cover shot always has a front
// of flame exactly where the composition needs it.
export function igniteClusterAt(fire, centreX, centreZ, radiusCells, seed) {
  const rand = seededRandom(seed);
  for (let dx = -radiusCells; dx <= radiusCells; dx++) {
    for (let dz = -radiusCells; dz <= radiusCells; dz++) {
      if (Math.hypot(dx, dz) > radiusCells + 0.3) continue;
      const cx = Math.round(centreX / FIRE_CELL) + dx;
      const cz = Math.round(centreZ / FIRE_CELL) + dz;
      const x = cx * FIRE_CELL, z = cz * FIRE_CELL;
      fire.cells.set(cellKey(cx, cz), {
        cx, cz, x, z, y: Math.max(0, heightAt(x, z)),
        intensity: 0.7 + rand() * 0.3, age: rand() * 30,
      });
    }
  }
  fire.centres.push({ x: centreX, z: centreZ });
}

// Fires creep downwind, flare up, and eventually burn out to black ground.
export function stepFires(fire, wind, dt, rand) {
  for (const cell of fire.cells.values()) {
    cell.age += dt;
    cell.intensity = Math.min(1, cell.intensity + dt * 0.012);
  }
  fire.spreadTimer -= dt;
  if (fire.spreadTimer > 0) return;
  fire.spreadTimer = 2.4;
  const additions = [];
  for (const cell of fire.cells.values()) {
    if (cell.age > 150 && rand() < 0.25) { additions.push(['out', cell]); continue; }
    if (rand() > fire.spreadRate) continue;
    // Bias spread downwind: wind is {x,z} unit-ish vector.
    const dx = Math.round(wind.x + (rand() - 0.5) * 1.6);
    const dz = Math.round(wind.z + (rand() - 0.5) * 1.6);
    if (dx === 0 && dz === 0) continue;
    const nx = cell.cx + dx, nz = cell.cz + dz;
    const key = cellKey(nx, nz);
    if (fire.cells.has(key)) continue;
    const x = nx * FIRE_CELL, z = nz * FIRE_CELL;
    if (!isBurnable(x, z)) continue;
    additions.push(['new', {
      cx: nx, cz: nz, x, z, y: heightAt(x, z), intensity: 0.35, age: 0,
    }]);
  }
  for (const [kind, cell] of additions) {
    if (kind === 'out') { fire.cells.delete(cellKey(cell.cx, cell.cz)); fire.burnedOut++; }
    else fire.cells.set(cellKey(cell.cx, cell.cz), cell);
  }
}

// A water drop landing at (x,z) douses cells inside its footprint.
// Returns how many cells went out, for scoring and steam placement.
export function extinguishAt(fire, x, z, radius) {
  let doused = 0;
  for (const cell of [...fire.cells.values()]) {
    const d = Math.hypot(cell.x - x, cell.z - z);
    if (d < radius) {
      cell.intensity -= 1.15 * (1 - d / (radius * 1.6));
      if (cell.intensity <= 0.05) {
        fire.cells.delete(cellKey(cell.cx, cell.cz));
        doused++;
      }
    }
  }
  fire.extinguished += doused;
  return doused;
}

export function nearestFire(fire, x, z) {
  let best = null, bestD = Infinity;
  for (const cell of fire.cells.values()) {
    const d = Math.hypot(cell.x - x, cell.z - z);
    if (d < bestD) { bestD = d; best = cell; }
  }
  return best ? { cell: best, distance: bestD } : null;
}

// Weighted centre of the strongest cluster — the glowing drop target.
export function dropTarget(fire) {
  if (fire.cells.size === 0) return null;
  let sx = 0, sz = 0, sw = 0;
  for (const cell of fire.cells.values()) {
    const w = cell.intensity;
    sx += cell.x * w; sz += cell.z * w; sw += w;
  }
  return { x: sx / sw, z: sz / sw };
}
