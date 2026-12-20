// main.js — EMBER SCOOP: douse wildfires by scooping lake water at speed.
// Glue only: state, game loop, particles, overlays. The flying lives in
// flight-physics.js, the valley in terrain-world.js, the fire in
// fire-simulation.js, and every pixel in the render-*.js / hud modules.

import { scatterPines, heightAt, seededRandom } from './terrain-world.js';
import { igniteFires, stepFires, nearestFire } from './fire-simulation.js';
import { freshPlane, stepFlight, waterLanded } from './flight-physics.js';
import { missionFor, windVector, objectiveText } from './missions.js';
import { createInput } from './input-controls.js';
import { createAudio } from './audio-engine.js';
import { drawScene } from './render-scene.js';
import { drawHud } from './hud-instruments.js';
import { applyShotPose } from './shot-poses.js';

const W = 1280, H = 720;
const canvas = document.getElementById('game');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = Number(params.get('shot') || 0);
const seed = Number(params.get('seed') || 1);

const audio = createAudio();
const state = {
  plane: freshPlane(),
  fire: null, mission: null, wind: { x: 0, z: 0 },
  trees: scatterPines(20261220, 2600),
  particles: [], score: 0, sortie: 0,
  phase: 'flying', paused: false, help: false,
  time: 0, message: '', messageUntil: 0, loseReason: '',
  shakeX: 0, shakeY: 0, shakeAmount: 0,
  cameraBack: 42, cameraUp: 17, planeScale: 1,
  rand: seededRandom(seed * 7919 + 13),
};

function say(text, seconds = 2.6) {
  if (state.message === text && state.time < state.messageUntil - 0.4) return;
  state.message = text;
  state.messageUntil = state.time + seconds;
  statusEl.textContent = text;
}

function startSortie(index, keepScore) {
  state.sortie = index;
  state.mission = missionFor(index);
  state.wind = windVector(state.mission);
  state.fire = igniteFires(state.mission.seed + seed, state.mission.clusters, state.mission.spread);
  state.plane = freshPlane();
  state.plane.fuel = state.mission.fuel;
  state.particles = [];
  state.phase = 'flying';
  state.paused = false;
  if (!keepScore) state.score = 0;
  say('EMBER SCOOP — ' + state.mission.brief, 5);
}

const events = {
  message: (text) => say(text),
  shake(amount) { state.shakeAmount = Math.max(state.shakeAmount, amount); },
  crash(reason) {
    if (state.phase !== 'flying') return;
    state.phase = 'lost';
    state.loseReason = reason;
    say(reason, 6);
  },
  spray(dt) {
    const p = state.plane;
    const sideX = Math.cos(p.heading), sideZ = -Math.sin(p.heading);
    const count = Math.round(dt * 260);
    for (let i = 0; i < count; i++) {
      const side = state.rand() < 0.5 ? -1 : 1;
      state.particles.push({
        kind: 'spray',
        x: p.x + sideX * side * 7, y: 1.5, z: p.z + sideZ * side * 7,
        vx: sideX * side * (20 + state.rand() * 22) - Math.sin(p.heading) * 34,
        vy: 6 + state.rand() * 10,
        vz: sideZ * side * (20 + state.rand() * 22) - Math.cos(p.heading) * 34,
        life: 0.8 + state.rand() * 0.5, maxLife: 1.1, size: 2.4 + state.rand() * 3.4,
      });
    }
  },
  dropWater(amount) {
    const p = state.plane;
    const sideX = Math.cos(p.heading), sideZ = -Math.sin(p.heading);
    const count = Math.round(amount * 7);
    for (let i = 0; i < count; i++) {
      state.particles.push({
        kind: 'drop',
        x: p.x + sideX * (state.rand() - 0.5) * 17,
        y: p.y - 6,
        z: p.z + sideZ * (state.rand() - 0.5) * 17,
        vx: Math.sin(p.heading) * p.speed * 0.42,
        vy: -7,
        vz: Math.cos(p.heading) * p.speed * 0.42,
        life: 4, maxLife: 4, size: 2.2 + state.rand() * 2.6, amount: amount / Math.max(1, count),
      });
    }
  },
  steam(x, z, cells) {
    for (let i = 0; i < cells * 7; i++) {
      const a = state.rand() * Math.PI * 2, r = state.rand() * 70;
      state.particles.push({
        kind: 'steam',
        x: x + Math.cos(a) * r, y: Math.max(4, heightAt(x, z)) + 6 + state.rand() * 30,
        z: z + Math.sin(a) * r,
        vx: state.wind.x * 5, vy: 7 + state.rand() * 6, vz: state.wind.z * 5,
        life: 1.6 + state.rand() * 1.6, maxLife: 2.6, size: 13 + state.rand() * 22,
      });
    }
  },
  heatShimmer() {
    if (state.rand() < 0.5) {
      state.particles.push({
        kind: 'ember',
        x: state.plane.x + (state.rand() - 0.5) * 60,
        y: state.plane.y - 8 + state.rand() * 26,
        z: state.plane.z + (state.rand() - 0.5) * 60,
        vx: 0, vy: 9, vz: 0,
        life: 0.7, maxLife: 0.7, size: 1.8,
      });
    }
  },
};

function stepParticles(dt) {
  const kept = [];
  for (const particle of state.particles) {
    particle.life -= dt;
    if (particle.life <= 0) continue;
    if (particle.kind === 'drop') particle.vy -= 26 * dt;
    if (particle.kind === 'spray') particle.vy -= 17 * dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.z += particle.vz * dt;
    const ground = Math.max(0, heightAt(particle.x, particle.z));
    if (particle.kind === 'drop' && particle.y <= ground + 2) {
      waterLanded(state, particle.x, particle.z, (particle.amount || 0.2) * 40, events);
      continue;
    }
    if (particle.y < ground + 0.5 && particle.kind !== 'steam') continue;
    kept.push(particle);
  }
  state.particles = kept.slice(-1400);
}

const input = createInput(canvas, {
  togglePause() { if (state.phase === 'flying') state.paused = !state.paused; },
  toggleHelp() { state.help = !state.help; },
  toggleMute() { say(audio.toggleMute() ? 'Sound off (M)' : 'Sound on (M)', 1.4); },
  restart() { startSortie(state.sortie, state.phase === 'won'); },
  confirm() {
    if (state.phase === 'won') startSortie(state.sortie + 1, true);
    else if (state.phase === 'lost') startSortie(state.sortie, false);
    else if (state.help) state.help = false;
  },
  userGesture() { audio.userGesture(); },
});

function drawOverlay() {
  if (!state.help && !state.paused && state.phase === 'flying') return;
  ctx.fillStyle = 'rgba(8,12,20,0.62)';
  ctx.fillRect(0, 0, W, H);
  const bw = 640, bh = state.help ? 430 : 240;
  const bx = (W - bw) / 2, by = (H - bh) / 2 - 30;
  ctx.fillStyle = 'rgba(16,22,34,0.96)';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 16); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('EMBER SCOOP', W / 2, by + 58);
  ctx.fillStyle = '#cfe0f2';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('Douse wildfires by scooping lake water at speed.', W / 2, by + 88);

  ctx.textAlign = 'left';
  ctx.font = '600 16.5px system-ui, sans-serif';
  ctx.fillStyle = '#eef3fa';
  let lines;
  if (state.help) {
    lines = [
      '1. Skim the lake low (under 50 ft) at speed — probes fill the tank.',
      '2. Climb, line up the glowing DROP ring over the fire front.',
      '3. Hold SPACE (or mouse) to pour. Steam means cells going out.',
      '4. Fires spread downwind. Heat and terrain chew the hull.',
      '5. Land on the lit runway to refuel, patch up and top the tank.',
      '',
      'W / S throttle      ← → ↑ ↓ or mouse steer      SPACE drop',
      'P pause      H help      M mute      R restart sortie',
    ];
  } else if (state.paused) {
    lines = ['Paused. Press P to keep flying, H for help.'];
  } else if (state.phase === 'won') {
    lines = [
      'Every front is out and the valley still stands.',
      'Score ' + state.score.toLocaleString('en-US') + ' — press Enter for the next sortie.',
    ];
  } else {
    lines = [state.loseReason, 'Score ' + state.score.toLocaleString('en-US') + ' — press R to fly the sortie again.'];
  }
  lines.forEach((line, i) => ctx.fillText(line, bx + 46, by + 138 + i * 31));
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - frame.last) / 1000 || 0.016);
  frame.last = now;

  if (shot >= 1 && shot <= 4) {
    // Frozen deterministic pose for screenshots: render, never simulate.
    drawScene(ctx, W, H, state);
    drawHud(ctx, W, H, state, objectiveText(state));
    return;
  }

  if (!state.paused && state.phase === 'flying') {
    state.time += dt;
    stepFlight(state, input.sample(), dt, events);
    stepFires(state.fire, state.wind, dt, state.rand);
    stepParticles(dt);
    if (state.fire.cells.size === 0) {
      state.phase = 'won';
      const bonus = Math.round(state.plane.fuel) * 10 + Math.round(state.plane.hull) * 8;
      state.score += bonus;
      say('ALL FRONTS OUT — sortie bonus +' + bonus, 6);
    }
    const near = nearestFire(state.fire, state.plane.x, state.plane.z);
    audio.update(state.plane, near ? Math.max(0, 1 - near.distance / 420) : 0);
  } else if (!state.paused) {
    state.time += dt;
    stepParticles(dt);
  }

  state.shakeAmount = Math.max(0, state.shakeAmount - dt * 14);
  state.shakeX = (state.rand() - 0.5) * state.shakeAmount * 2;
  state.shakeY = (state.rand() - 0.5) * state.shakeAmount * 2;

  drawScene(ctx, W, H, state);
  drawHud(ctx, W, H, state, objectiveText(state));
  drawOverlay();
}

startSortie(0, false);
if (shot >= 1 && shot <= 4) applyShotPose(state, shot, seed);
requestAnimationFrame(frame);
