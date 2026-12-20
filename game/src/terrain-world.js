// terrain-world.js — the valley itself: lake, pine forest, mountains, runway.
// Everything is analytic and seeded, so the same valley appears on every load
// and the scoop lake / fire ground / runway always sit where the brief says.

export const WORLD = {
  size: 3600, // metres, square, centred on the origin
  lake: { x: -420, z: 300, rx: 560, rz: 360, rot: -0.35 },
  pond: { x: 780, z: 760, rx: 230, rz: 150, rot: 0.5 },
  runway: { x: 620, z: -760, heading: 0, length: 760, width: 64 },
};

// Small deterministic RNG (mulberry32) so trees, fires and particles repeat.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashNoise(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Smooth value noise for forest patches and foothill lumps.
export function smoothNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hashNoise(xi, zi), b = hashNoise(xi + 1, zi);
  const c = hashNoise(xi, zi + 1), d = hashNoise(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function ellipseDistance(x, z, e) {
  const dx = x - e.x, dz = z - e.z;
  const cos = Math.cos(-e.rot), sin = Math.sin(-e.rot);
  const lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
  return Math.hypot(lx / e.rx, lz / e.rz); // 1 = shoreline
}

export function lakeDistance(x, z) {
  return Math.min(ellipseDistance(x, z, WORLD.lake), ellipseDistance(x, z, WORLD.pond));
}
export function overWater(x, z) { return lakeDistance(x, z) < 0.97; }

export function runwayLocal(x, z) {
  // Runway heading is north (0 rad = +z), so local axes are world axes.
  return { across: x - WORLD.runway.x, along: z - WORLD.runway.z };
}
export function overRunway(x, z) {
  const { across, along } = runwayLocal(x, z);
  return Math.abs(across) < WORLD.runway.width / 2 && Math.abs(along) < WORLD.runway.length / 2;
}

// Ground height in metres. Flat valley floor, lake basin, rising rim mountains.
export function heightAt(x, z) {
  const lake = lakeDistance(x, z);
  if (lake < 1) return -6 + lake * 5; // lake bed below the water plane (y=0)
  const rim = Math.max(0, (Math.hypot(x, z) - 1380) / 950);
  let h = rim * rim * 430;
  h += Math.max(0, smoothNoise(x / 420 + 9, z / 420) - 0.45) * 110 * Math.min(1, rim + 0.2);
  h += smoothNoise(x / 130, z / 130) * 14;
  // Flatten near the runway and along the lake shore so approaches are fair.
  const { across, along } = runwayLocal(x, z);
  const runwayBlend = Math.min(1, Math.max(0, (Math.hypot(across / 190, along / 560) - 0.55) / 0.6));
  h *= 0.08 + 0.92 * runwayBlend;
  const shoreBlend = Math.min(1, Math.max(0, (lake - 1) / 0.35));
  h *= 0.15 + 0.85 * shoreBlend;
  return h;
}

// Surface kind at a point: drives terrain colour and where fire can burn.
export function surfaceAt(x, z) {
  const lake = lakeDistance(x, z);
  if (lake < 0.99) return 'water';
  if (overRunway(x, z)) return 'runway';
  const h = heightAt(x, z);
  if (h > 210) return 'rock';
  if (lake < 1.08) return 'sand';
  const forest = smoothNoise(x / 300 + 40, z / 300 + 7);
  if (forest > 0.42 && h < 190) return 'forest';
  return 'meadow';
}

export function isBurnable(x, z) {
  const s = surfaceAt(x, z);
  return s === 'forest' || s === 'meadow';
}

// Pre-scatter pine trees on forest ground (seeded, stable between frames).
export function scatterPines(seed, count) {
  const rand = seededRandom(seed);
  const trees = [];
  let guard = 0;
  while (trees.length < count && guard++ < count * 30) {
    const x = (rand() - 0.5) * 3200, z = (rand() - 0.5) * 3200;
    if (surfaceAt(x, z) !== 'forest') continue;
    const rw = runwayLocal(x, z);
    if (Math.abs(rw.across) < 150 && Math.abs(rw.along) < 640) continue; // keep approaches clear
    trees.push({ x, z, y: heightAt(x, z), h: 15 + rand() * 13, tone: rand() });
  }
  return trees;
}

// Compass helpers: heading 0 = north (+z), clockwise, degrees for the HUD.
export function headingDegrees(heading) {
  return ((heading * 180 / Math.PI) % 360 + 360) % 360;
}
export function compassLabel(deg) {
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8];
}
