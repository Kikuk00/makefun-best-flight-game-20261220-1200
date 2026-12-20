// render-scene.js — pseudo-3D chase view: sky and sun, height-shaded terrain
// (lake, forest, meadow, rock, runway), pines, fire fronts with smoke, the
// glowing drop ring, spray / drop / steam particles and the aircraft shadow.

import {
  heightAt, surfaceAt, lakeDistance, seededRandom, smoothNoise,
  WORLD, headingDegrees,
} from './terrain-world.js';
import { dropTarget, FIRE_CELL } from './fire-simulation.js';
import { drawAircraft } from './render-aircraft.js';

const LIGHTS = {
  golden: {
    skyTop: '#1e4d7a', skyMid: '#d97b4a', skyLow: '#ffc98a', sun: '#fff3c4',
    sunAzimuth: 262, sunHeight: 0.30, haze: [226, 166, 116], ambient: 1.0,
  },
  day: {
    skyTop: '#2470b4', skyMid: '#6db3e2', skyLow: '#cfeaf8', sun: '#ffffff',
    sunAzimuth: 170, sunHeight: 0.62, haze: [168, 205, 232], ambient: 1.12,
  },
  dusk: {
    skyTop: '#141f42', skyMid: '#6e3f66', skyLow: '#f28a52', sun: '#ffb37a',
    sunAzimuth: 278, sunHeight: 0.10, haze: [178, 118, 112], ambient: 0.8,
  },
};

const SURFACE_RGB = {
  water: [14, 88, 146], sand: [206, 178, 122], forest: [26, 82, 40],
  meadow: [86, 142, 60], rock: [116, 110, 106], runway: [56, 60, 68],
};

function mix(rgb, other, t) {
  return 'rgb(' + Math.round(rgb[0] + (other[0] - rgb[0]) * t) + ',' +
    Math.round(rgb[1] + (other[1] - rgb[1]) * t) + ',' +
    Math.round(rgb[2] + (other[2] - rgb[2]) * t) + ')';
}
function shade(rgb, factor) {
  return 'rgb(' + Math.min(255, Math.round(rgb[0] * factor)) + ',' +
    Math.min(255, Math.round(rgb[1] * factor)) + ',' +
    Math.min(255, Math.round(rgb[2] * factor)) + ')';
}
function hash2(x, z) {
  const s = Math.sin(x * 91.7 + z * 47.3) * 24634.63;
  return s - Math.floor(s);
}

// Camera sits behind and above the bomber; project() maps world -> screen.
export function makeCamera(state, W, H) {
  const p = state.plane;
  const back = state.cameraBack ?? 42;
  const cam = {
    x: p.x - Math.sin(p.heading) * back,
    z: p.z - Math.cos(p.heading) * back,
    y: p.y + (state.cameraUp ?? 17),
    heading: p.heading + (state.cameraYaw ?? 0),
    horizon: H * 0.40 + p.pitch * 190,
    focal: 640,
    cx: W / 2,
  };
  cam.project = (x, y, z) => {
    const dx = x - cam.x, dz = z - cam.z;
    const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
    const forward = dx * sin + dz * cos;
    const right = dx * cos - dz * sin;
    if (forward < 6) return null;
    return {
      x: cam.cx + (right / forward) * cam.focal,
      y: cam.horizon + ((cam.y - y) / forward) * cam.focal,
      depth: forward,
      scale: cam.focal / forward,
    };
  };
  return cam;
}

function drawSky(ctx, W, H, state, cam) {
  const light = LIGHTS[state.mission.light] || LIGHTS.golden;
  const grad = ctx.createLinearGradient(0, 0, 0, cam.horizon + 130);
  grad.addColorStop(0, light.skyTop);
  grad.addColorStop(0.55, light.skyMid);
  grad.addColorStop(1, light.skyLow);
  ctx.fillStyle = grad;
  // Oversized fill: the scene rolls with bank, corners must stay sky.
  ctx.fillRect(-260, -260, W + 520, H + 520);

  // Sun disc + glow at its compass azimuth relative to the nose.
  const headingDeg = headingDegrees(state.plane.heading);
  let sunOffset = ((light.sunAzimuth - headingDeg + 540) % 360) - 180;
  const sunX = W / 2 + sunOffset * 7.2;
  const sunY = cam.horizon - light.sunHeight * 330;
  if (Math.abs(sunOffset) < 95) {
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 260);
    glow.addColorStop(0, 'rgba(255,240,200,0.95)');
    glow.addColorStop(0.18, 'rgba(255,205,130,0.55)');
    glow.addColorStop(1, 'rgba(255,180,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 270, sunY - 270, 540, 540);
    ctx.fillStyle = light.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();
  }

  // Clouds: seeded puffs on a far ring, warm-lit undersides at golden hour.
  const rand = seededRandom(777);
  for (let i = 0; i < 26; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 2400 + rand() * 900;
    const cx = state.plane.x + Math.sin(angle) * dist;
    const cz = state.plane.z + Math.cos(angle) * dist;
    const cy = 430 + rand() * 260;
    const pt = cam.project(cx, cy, cz);
    if (!pt || pt.x < -260 || pt.x > W + 260) continue;
    const w = (130 + rand() * 190) * pt.scale * 2.1;
    const warm = state.mission.light !== 'day';
    ctx.fillStyle = warm ? 'rgba(255,214,178,0.82)' : 'rgba(255,255,255,0.9)';
    for (const [ox, oy, r] of [[-0.32, 0.05, 0.34], [0, -0.1, 0.46], [0.34, 0.04, 0.36], [0.05, 0.12, 0.4]]) {
      ctx.beginPath();
      ctx.ellipse(pt.x + ox * w, pt.y + oy * w * 0.4, r * w, r * w * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = warm ? 'rgba(190,110,110,0.20)' : 'rgba(150,180,210,0.22)';
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y + w * 0.11, w * 0.52, w * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far mountain silhouette ringing the valley, parallaxed by heading.
  ctx.fillStyle = state.mission.light === 'dusk' ? 'rgba(52,48,86,0.85)' : 'rgba(74,96,122,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, cam.horizon + 26);
  for (let sx = 0; sx <= W; sx += 32) {
    const worldAngle = headingDeg + (sx - W / 2) / 7.2;
    const peak = smoothNoise(worldAngle / 14, 3.7) * 120 + smoothNoise(worldAngle / 5, 9.1) * 44;
    ctx.lineTo(sx, cam.horizon + 18 - peak);
  }
  ctx.lineTo(W, cam.horizon + 26);
  ctx.closePath(); ctx.fill();
  // Snow flecks on the high peaks.
  ctx.fillStyle = 'rgba(255,246,235,0.8)';
  for (let sx = 16; sx < W; sx += 64) {
    const worldAngle = headingDeg + (sx - W / 2) / 7.2;
    const peak = smoothNoise(worldAngle / 14, 3.7) * 120 + smoothNoise(worldAngle / 5, 9.1) * 44;
    if (peak > 108) {
      ctx.beginPath();
      ctx.moveTo(sx - 13, cam.horizon + 30 - peak);
      ctx.lineTo(sx, cam.horizon + 16 - peak);
      ctx.lineTo(sx + 13, cam.horizon + 30 - peak);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawTerrain(ctx, W, H, state, cam) {
  const light = LIGHTS[state.mission.light] || LIGHTS.golden;
  const p = state.plane;
  const cells = [];
  // Two grids: fine near the aircraft, coarse to the rim.
  for (const [step, inner, outer] of [[46, 0, 880], [104, 780, 1900]]) {
    const gx0 = Math.floor((p.x - outer) / step), gx1 = Math.ceil((p.x + outer) / step);
    const gz0 = Math.floor((p.z - outer) / step), gz1 = Math.ceil((p.z + outer) / step);
    for (let gx = gx0; gx < gx1; gx++) {
      for (let gz = gz0; gz < gz1; gz++) {
        const cx = (gx + 0.5) * step, cz = (gz + 0.5) * step;
        const dist = Math.hypot(cx - p.x, cz - p.z);
        if (dist > outer || dist < inner) continue;
        // Cull outside the view cone: a cell 1.8 km to the side has near-zero
        // forward depth and would otherwise paint a giant facet over the sky.
        const cdx = cx - cam.x, cdz = cz - cam.z;
        const cSin = Math.sin(cam.heading), cCos = Math.cos(cam.heading);
        const cForward = cdx * cSin + cdz * cCos;
        const cRight = cdx * cCos - cdz * cSin;
        if (cForward < 24 || Math.abs(cRight) > cForward * 1.8 + 220) continue;
        // Clip the cell polygon against the camera near plane (forward >= 16)
        // in camera space, then project. Clamping instead would smear giant
        // polygons across the sky; dropping would hole the foreground.
        const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
        let poly = [
          [gx * step, gz * step], [(gx + 1) * step, gz * step],
          [(gx + 1) * step, (gz + 1) * step], [gx * step, (gz + 1) * step],
        ].map(([x, z]) => {
          const dx = x - cam.x, dz = z - cam.z;
          return {
            forward: dx * sin + dz * cos,
            right: dx * cos - dz * sin,
            y: Math.max(0, heightAt(x, z)),
          };
        });
        const clipped = [];
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i], b = poly[(i + 1) % poly.length];
          if (a.forward >= 16) clipped.push(a);
          if ((a.forward >= 16) !== (b.forward >= 16)) {
            const t = (16 - a.forward) / (b.forward - a.forward);
            clipped.push({
              forward: 16,
              right: a.right + (b.right - a.right) * t,
              y: a.y + (b.y - a.y) * t,
            });
          }
        }
        poly = clipped;
        if (poly.length < 3) continue;
        const corners = poly.map((pt) => ({
          x: cam.cx + (pt.right / pt.forward) * cam.focal,
          y: cam.horizon + ((cam.y - pt.y) / pt.forward) * cam.focal,
          depth: pt.forward,
        }));
        // Painter order by true distance to the camera, not forward depth.
        const depth = Math.hypot(cx - cam.x, cz - cam.z);
        if (corners.every((c) => c.x < -80 || c.x > W + 80 || c.y < cam.horizon - 60)) continue;
        cells.push({ cx, cz, corners, depth, step });
      }
    }
  }
  cells.sort((a, b) => b.depth - a.depth);

  for (const cell of cells) {
    const surface = surfaceAt(cell.cx, cell.cz);
    const h = Math.max(0, heightAt(cell.cx, cell.cz));
    const vary = 0.94 + hash2(cell.cx, cell.cz) * 0.13;
    let rgb = SURFACE_RGB[surface].map((v) => v * vary * light.ambient);
    if (surface === 'water') {
      // Sun glitter path + gentle wave bands on the lake.
      const glint = Math.pow(Math.max(0, 1 - Math.abs(cell.cx + 420) / 620), 2) *
        (0.5 + 0.5 * Math.sin(cell.cz * 0.045 + cell.cx * 0.02 + state.time * 2.2 + hash2(cell.cx, cell.cz) * 6));
      rgb = [
        rgb[0] + glint * 74, rgb[1] + glint * 66, rgb[2] + glint * 44,
      ];
      if (hash2(cell.cx * 3, cell.cz * 3) > 0.93) rgb = rgb.map((v) => v + 34);
    }
    if (surface === 'forest') rgb = rgb.map((v, i) => v * (i === 1 ? 1.05 : 0.92));
    if (surface === 'rock' && h > 390) rgb = [222, 226, 234].map((v) => v * light.ambient); // snowfields
    const slope = Math.abs(heightAt(cell.cx + 30, cell.cz) - heightAt(cell.cx - 30, cell.cz)) / 60;
    const lit = 1 - Math.min(0.34, slope * 0.5);
    const hazeT = Math.min(0.55, Math.max(0, (cell.depth - 750) / 1900));
    ctx.fillStyle = mix(rgb.map((v) => v * lit), light.haze, hazeT);
    ctx.beginPath();
    cell.corners.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)));
    ctx.closePath(); ctx.fill();
  }
}

function drawRunway(ctx, state, cam) {
  const r = WORLD.runway;
  const half = r.width / 2, len = r.length / 2;
  const quad = (x0, z0, x1, z1, fill) => {
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
      .map(([x, z]) => cam.project(x, 1.2, z));
    if (pts.some((pt) => !pt)) return;
    ctx.fillStyle = fill;
    ctx.beginPath();
    pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.closePath(); ctx.fill();
  };
  quad(r.x - half - 14, r.z - len - 20, r.x + half + 14, r.z + len + 20, 'rgba(120,110,88,0.9)');
  quad(r.x - half, r.z - len, r.x + half, r.z + len, '#3c4048');
  // Threshold piano keys + centreline dashes.
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    quad(r.x + i * 8 - 2.4, r.z - len + 8, r.x + i * 8 + 2.4, r.z - len + 52, '#eef1f4');
    quad(r.x + i * 8 - 2.4, r.z + len - 52, r.x + i * 8 + 2.4, r.z + len - 8, '#eef1f4');
  }
  for (let z = -len + 80; z < len - 70; z += 64) {
    quad(r.x - 1.8, r.z + z, r.x + 1.8, r.z + z + 34, '#f5f7f9');
  }
  // Edge lights, glowing harder at dusk.
  const glow = state.mission.light === 'day' ? 0.35 : 1;
  for (let z = -len; z <= len; z += 76) {
    for (const side of [-1, 1]) {
      const pt = cam.project(r.x + side * (half + 5), 2.5, r.z + z);
      if (!pt) continue;
      const rad = Math.max(1.6, Math.min(7, 7 * pt.scale));
      const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, rad * 3.4);
      g.addColorStop(0, 'rgba(255,214,120,' + glow + ')');
      g.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, rad * 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.beginPath(); ctx.arc(pt.x, pt.y, rad * 0.55, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Little base buildings + windsock beside the strip.
  for (const [bx, bz, bw, bh, colour] of [
    [r.x + 120, r.z - 120, 70, 20, '#b8573f'], [r.x + 128, r.z + 40, 54, 15, '#8a8f99'],
    [r.x - 118, r.z + 150, 60, 17, '#a34a38'],
  ]) {
    const base = cam.project(bx, 0, bz);
    const top = cam.project(bx, bh, bz);
    if (!base || !top) continue;
    const w = bw * base.scale;
    ctx.fillStyle = colour;
    ctx.fillRect(base.x - w / 2, top.y, w, base.y - top.y);
    ctx.fillStyle = 'rgba(40,36,40,0.9)';
    ctx.beginPath();
    ctx.moveTo(base.x - w / 2 - 3, top.y);
    ctx.lineTo(base.x, top.y - w * 0.2);
    ctx.lineTo(base.x + w / 2 + 3, top.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,140,0.95)';
    const winW = Math.max(2, w * 0.1);
    for (let i = -1; i <= 1; i++) ctx.fillRect(base.x + i * w * 0.28 - winW / 2, top.y + (base.y - top.y) * 0.4, winW, winW * 1.2);
  }
}

// One pine: trunk + three stacked, sun-lit triangles.
function drawPine(ctx, pt, heightM, tone, charred) {
  const h = heightM * pt.scale;
  if (h < 3) return;
  const w = h * 0.42;
  ctx.fillStyle = charred ? '#1c1a18' : '#4a3626';
  ctx.fillRect(pt.x - Math.max(1, w * 0.05), pt.y - h * 0.16, Math.max(2, w * 0.1), h * 0.16);
  for (let layer = 0; layer < 3; layer++) {
    const ly = pt.y - h * (0.1 + layer * 0.3);
    const lw = w * (1 - layer * 0.26);
    const topY = ly - h * 0.42;
    ctx.fillStyle = charred ? '#24211e' : shade([30 + tone * 22, 92 + tone * 34, 44 + tone * 18], 0.82);
    ctx.beginPath();
    ctx.moveTo(pt.x - lw / 2, ly); ctx.lineTo(pt.x, topY); ctx.lineTo(pt.x + lw / 2, ly);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = charred ? '#2e2a26' : shade([46 + tone * 26, 128 + tone * 40, 58 + tone * 20], 1.02);
    ctx.beginPath();
    ctx.moveTo(pt.x, topY); ctx.lineTo(pt.x + lw / 2, ly); ctx.lineTo(pt.x, ly);
    ctx.closePath(); ctx.fill();
  }
}

function drawFlame(ctx, pt, sizeM, intensity, time, seed) {
  const h = sizeM * pt.scale * (0.8 + intensity * 0.55);
  const w = h * 0.42;
  const flick = Math.sin(time * 12 + seed * 40) * 0.14 + Math.sin(time * 23 + seed * 17) * 0.08;
  const layers = [
    ['rgba(214,48,20,0.92)', 1], ['rgba(245,110,24,0.95)', 0.72], ['rgba(255,196,48,0.97)', 0.46],
  ];
  for (const [colour, s] of layers) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(pt.x - w * s / 2, pt.y);
    ctx.quadraticCurveTo(pt.x - w * s * 0.42, pt.y - h * s * 0.55, pt.x + flick * w * s, pt.y - h * s);
    ctx.quadraticCurveTo(pt.x + w * s * 0.42, pt.y - h * s * 0.55, pt.x + w * s / 2, pt.y);
    ctx.quadraticCurveTo(pt.x, pt.y + h * 0.06, pt.x - w * s / 2, pt.y);
    ctx.fill();
  }
  // Ember sparks lifting off the flame.
  ctx.fillStyle = 'rgba(255,170,60,0.9)';
  for (let i = 0; i < 3; i++) {
    const phase = (time * 0.7 + seed + i * 0.37) % 1;
    const ex = pt.x + Math.sin(seed * 90 + i * 7 + phase * 5) * w * 0.4;
    const ey = pt.y - h * (0.7 + phase * 0.9);
    ctx.beginPath(); ctx.arc(ex, ey, Math.max(1, 2.6 * pt.scale * 8 * (1 - phase)), 0, Math.PI * 2); ctx.fill();
  }
}

function drawDropRing(ctx, state, cam) {
  const target = dropTarget(state.fire);
  if (!target) return;
  const radius = 150;
  const pulse = 0.72 + 0.28 * Math.sin(state.time * 3.4);
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const a = i / 40 * Math.PI * 2;
    const x = target.x + Math.cos(a) * radius, z = target.z + Math.sin(a) * radius;
    pts.push(cam.project(x, Math.max(2, heightAt(x, z)) + 2.5, z));
  }
  if (pts.some((pt) => !pt)) return;
  // Light pillar so the target reads from across the valley.
  const centre = cam.project(target.x, Math.max(2, heightAt(target.x, target.z)), target.z);
  const top = cam.project(target.x, Math.max(2, heightAt(target.x, target.z)) + 190, target.z);
  if (centre && top) {
    const pillar = ctx.createLinearGradient(0, top.y, 0, centre.y);
    pillar.addColorStop(0, 'rgba(90,220,255,0)');
    pillar.addColorStop(1, 'rgba(90,220,255,' + (0.32 * pulse) + ')');
    ctx.fillStyle = pillar;
    const pw = Math.max(3, radius * 0.5 * centre.scale);
    ctx.fillRect(centre.x - pw / 2, top.y, pw, centre.y - top.y);
  }
  ctx.strokeStyle = 'rgba(80,225,255,' + (0.55 * pulse) + ')';
  ctx.lineWidth = Math.max(3, Math.min(15, 11 * (centre ? centre.scale : 0.01)));
  ctx.beginPath();
  pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,' + (0.95 * pulse) + ')';
  ctx.lineWidth = Math.max(1.6, Math.min(7, 5 * (centre ? centre.scale : 0.01)));
  ctx.beginPath();
  pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.closePath(); ctx.stroke();
  // Inward chevrons + label.
  ctx.fillStyle = 'rgba(160,240,255,' + pulse + ')';
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + state.time * 0.5;
    const x = target.x + Math.cos(a) * radius, z = target.z + Math.sin(a) * radius;
    const pt = cam.project(x, Math.max(2, heightAt(x, z)) + 9, z);
    if (!pt) continue;
    const s = Math.max(5, Math.min(28, 32 * pt.scale));
    ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.5); ctx.lineTo(-s * 0.42, -s * 0.3); ctx.lineTo(s * 0.42, -s * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  if (centre && centre.depth > 260) {
    ctx.font = 'bold ' + Math.max(13, Math.min(24, 9000 * centre.scale)) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,30,44,0.55)';
    const label = '▼ DROP HERE';
    const tw = ctx.measureText(label).width + 22;
    ctx.fillRect(centre.x - tw / 2, Math.max(58, centre.y - 118) - 20, tw, 28);
    ctx.fillStyle = '#aef1ff';
    ctx.fillText(label, centre.x, Math.max(58, centre.y - 118));
  }
}

// Trees, flames, smoke and particles, all depth-sorted together.
function drawWorldObjects(ctx, W, H, state, cam) {
  const items = [];
  for (const tree of state.trees) {
    const pt = cam.project(tree.x, tree.y, tree.z);
    if (!pt || pt.depth < 85 || pt.depth > 1550 || pt.x < -90 || pt.x > W + 90 || pt.y > H + 40) continue;
    const key = Math.round(tree.x / FIRE_CELL) + ',' + Math.round(tree.z / FIRE_CELL);
    items.push({ depth: pt.depth, kind: 'tree', pt, tree, charred: state.fire.cells.has(key) });
  }
  for (const cell of state.fire.cells.values()) {
    const pt = cam.project(cell.x, cell.y, cell.z);
    if (!pt || pt.depth > 2100 || pt.x < -160 || pt.x > W + 160) continue;
    items.push({ depth: pt.depth, kind: 'fire', pt, cell });
    // Smoke column: puffs rising and drifting downwind, seeded per cell.
    const seed = hash2(cell.cx, cell.cz);
    for (let i = 0; i < 2; i++) {
      const phase = (state.time * 0.055 + seed + i / 2) % 1;
      const sx = cell.x + state.wind.x * phase * 190 + Math.sin(seed * 40 + phase * 6) * 14;
      const sz = cell.z + state.wind.z * phase * 190;
      const sy = cell.y + 26 + phase * 210;
      const spt = cam.project(sx, sy, sz);
      if (spt && spt.x > -220 && spt.x < W + 220) items.push({ depth: spt.depth + 1, kind: 'smoke', pt: spt, phase, seed });
    }
  }
  for (const particle of state.particles) {
    const pt = cam.project(particle.x, particle.y, particle.z);
    if (!pt || pt.x < -80 || pt.x > W + 80 || pt.y > H + 60) continue;
    items.push({ depth: pt.depth, kind: 'particle', pt, particle });
  }
  items.sort((a, b) => b.depth - a.depth);

  // Cap the tree count for frame rate, keeping the nearest (drawn last).
  let treesDrawn = 0;
  const treeBudget = 760;
  const treeTotal = items.filter((i) => i.kind === 'tree').length;

  // Ground glow first, in its own pass, so nearer glows never paint over
  // farther flames and turn the whole front into an orange cloud.
  for (const item of items) {
    if (item.kind !== 'fire') continue;
    const { pt, cell } = item;
    const glowR = Math.min(86, FIRE_CELL * 0.55 * pt.scale);
    const glow = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, glowR);
    glow.addColorStop(0, 'rgba(255,120,30,' + (0.20 * cell.intensity) + ')');
    glow.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, glowR, glowR * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const item of items) {
    if (item.kind === 'tree') {
      treesDrawn++;
      if (treeTotal - treesDrawn > treeBudget) continue;
      drawPine(ctx, item.pt, item.tree.h, item.tree.tone, item.charred);
    } else if (item.kind === 'fire') {
      const { pt, cell } = item;
      // Cap flame screen height so a close front stays flame-shaped.
      const flameM = Math.min(46, 150 / pt.scale);
      drawFlame(ctx, pt, flameM, cell.intensity, state.time, hash2(cell.cx * 7, cell.cz * 7));
      const side = cam.project(cell.x + 17, cell.y, cell.z + 9);
      if (side) drawFlame(ctx, side, flameM * 0.68, cell.intensity, state.time, hash2(cell.cx * 3, cell.cz * 11));
    } else if (item.kind === 'smoke') {
      const { pt, phase } = item;
      const r = Math.min(125, (18 + phase * 62) * pt.scale);
      const alpha = 0.19 * (1 - phase) * Math.min(1, phase * 6 + 0.25);
      const g = ctx.createRadialGradient(pt.x, pt.y, r * 0.1, pt.x, pt.y, r);
      g.addColorStop(0, 'rgba(58,54,58,' + alpha + ')');
      g.addColorStop(0.7, 'rgba(88,82,88,' + alpha * 0.65 + ')');
      g.addColorStop(1, 'rgba(110,104,110,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2); ctx.fill();
    } else if (item.kind === 'particle') {
      const { pt, particle } = item;
      const lifeFrac = particle.life / particle.maxLife;
      if (particle.kind === 'spray') {
        ctx.fillStyle = 'rgba(240,250,255,' + (0.75 * lifeFrac) + ')';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1.2, particle.size * pt.scale), 0, Math.PI * 2);
        ctx.fill();
      } else if (particle.kind === 'drop') {
        ctx.strokeStyle = 'rgba(150,210,255,' + (0.85 * lifeFrac + 0.15) + ')';
        ctx.lineWidth = Math.max(1.4, particle.size * pt.scale * 0.55);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - particle.size * pt.scale * 2.6);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
        ctx.fillStyle = 'rgba(230,246,255,0.9)';
        ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(1.2, particle.size * pt.scale * 0.6), 0, Math.PI * 2); ctx.fill();
      } else if (particle.kind === 'steam') {
        const r = particle.size * pt.scale * (1.6 - lifeFrac * 0.7);
        const g = ctx.createRadialGradient(pt.x, pt.y, r * 0.1, pt.x, pt.y, r);
        g.addColorStop(0, 'rgba(255,255,255,' + (0.45 * lifeFrac) + ')');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2); ctx.fill();
      } else if (particle.kind === 'ember') {
        ctx.fillStyle = 'rgba(255,160,50,' + lifeFrac + ')';
        ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(1, particle.size * pt.scale), 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawAircraftShadowAndWake(ctx, state, cam) {
  const p = state.plane;
  const groundY = Math.max(0, heightAt(p.x, p.z));
  const pt = cam.project(p.x, groundY + 0.6, p.z);
  if (!pt) return;
  const altitude = p.y - groundY;
  const alpha = Math.max(0, 0.42 - altitude / 420);
  if (alpha > 0.02) {
    ctx.fillStyle = 'rgba(8,16,24,' + alpha + ')';
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, 17 * pt.scale, 4.6 * pt.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Foam wake fanning behind the hull while scooping.
  if (p.scooping) {
    const backX = p.x - Math.sin(p.heading) * 150;
    const backZ = p.z - Math.cos(p.heading) * 150;
    const sideX = Math.cos(p.heading), sideZ = -Math.sin(p.heading);
    const pts = [
      cam.project(p.x - sideX * 7, 0.7, p.z - sideZ * 7),
      cam.project(p.x + sideX * 7, 0.7, p.z + sideZ * 7),
      cam.project(backX + sideX * 52, 0.7, backZ + sideZ * 52),
      cam.project(backX - sideX * 52, 0.7, backZ - sideZ * 52),
    ];
    if (pts.every(Boolean)) {
      ctx.fillStyle = 'rgba(245,252,255,0.5)';
      ctx.beginPath();
      pts.forEach((q, i) => (i === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y)));
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[3].x, pts[3].y);
      ctx.moveTo(pts[1].x, pts[1].y); ctx.lineTo(pts[2].x, pts[2].y);
      ctx.stroke();
    }
  }
}

// Full frame: sky, terrain, runway, ring, objects, then the bomber itself.
export function drawScene(ctx, W, H, state) {
  const cam = makeCamera(state, W, H);
  ctx.save();
  // Gentle scene roll opposite the bank sells the turn; shake adds damage feel.
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-state.plane.bank * 0.34);
  ctx.translate(-W / 2 + state.shakeX, -H / 2 + state.shakeY);
  drawSky(ctx, W, H, state, cam);
  drawTerrain(ctx, W, H, state, cam);
  drawRunway(ctx, state, cam);
  drawAircraftShadowAndWake(ctx, state, cam);
  drawWorldObjects(ctx, W, H, state, cam);
  // Ring last so its glow reads over flames and smoke, not under them.
  drawDropRing(ctx, state, cam);
  ctx.restore();

  // The bomber, large in frame, bobbing with speed and pitching with climb.
  const p = state.plane;
  const bob = Math.sin(state.time * 2.3) * 3 + (p.scooping ? Math.sin(state.time * 26) * 2.2 : 0);
  const planeY = H * 0.545 - p.pitch * 120 + bob;
  drawAircraft(ctx, W / 2 + (state.planeScreenX ?? 0), planeY, state.planeScale ?? 1, p, state.time);

  // Heat / damage vignette.
  if (p.hull < 45 && state.phase === 'flying') {
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.78);
    v.addColorStop(0, 'rgba(200,40,20,0)');
    v.addColorStop(1, 'rgba(200,40,20,' + (0.34 * (1 - p.hull / 45)) + ')');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
  }
  void lakeDistance;
}
