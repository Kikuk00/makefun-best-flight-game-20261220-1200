// shot-poses.js — deterministic screenshot scenes (?shot=1..4&seed=n).
// Each pose parks the bomber, lights exact fire fronts and pre-rolls the
// particles, then main.js freezes time so the frame is a real game render.

import { igniteFires, igniteClusterAt } from './fire-simulation.js';
import { seededRandom, heightAt } from './terrain-world.js';

function emptyFire() {
  return igniteFires(1, 0, 0.2);
}

function sprayParticles(state, count, rand) {
  const p = state.plane;
  const sideX = Math.cos(p.heading), sideZ = -Math.sin(p.heading);
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const age = rand();
    state.particles.push({
      kind: 'spray',
      x: p.x + sideX * side * (6 + age * 46) - Math.sin(p.heading) * age * 130,
      y: 1 + age * 13 * (0.4 + rand() * 0.8),
      z: p.z + sideZ * side * (6 + age * 46) - Math.cos(p.heading) * age * 130,
      vx: sideX * side * 26, vy: 7 - age * 9, vz: sideZ * side * 26,
      life: 1 - age, maxLife: 1, size: 2.6 + age * 5.5,
    });
  }
}

function dropParticles(state, count, rand) {
  const p = state.plane;
  const sideX = Math.cos(p.heading), sideZ = -Math.sin(p.heading);
  for (let i = 0; i < count; i++) {
    const fall = rand(); // 0 at the belly doors, 1 at the ground
    const back = fall * 120;
    state.particles.push({
      kind: 'drop',
      x: p.x - Math.sin(p.heading) * back + sideX * (rand() - 0.5) * (16 + fall * 90),
      y: Math.max(3, p.y - 6 - fall * (p.y - 8)),
      z: p.z - Math.cos(p.heading) * back + sideZ * (rand() - 0.5) * (16 + fall * 90),
      vx: 0, vy: -26, vz: 0,
      life: 1, maxLife: 1, size: 2.4 + rand() * 2.6,
    });
  }
}

function steamParticles(state, x, z, count, rand) {
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2, r = rand() * 85;
    state.particles.push({
      kind: 'steam',
      x: x + Math.cos(a) * r,
      y: Math.max(4, heightAt(x, z)) + 8 + rand() * 66,
      z: z + Math.sin(a) * r,
      vx: 0, vy: 6, vz: 0,
      life: 0.45 + rand() * 0.55, maxLife: 1, size: 9 + rand() * 15,
    });
  }
}

export function applyShotPose(state, shot, seed) {
  const rand = seededRandom(seed * 1000 + shot);
  const p = state.plane;
  state.particles = [];
  state.phase = 'flying';
  state.time = 14.37;
  state.cameraBack = 42;
  state.cameraUp = 17;
  state.cameraYaw = 0;
  state.planeScreenX = 0;
  state.planeScale = 1;
  state.shakeX = 0; state.shakeY = 0;
  p.hull = 96; p.fuel = 78; p.landed = false; p.dropping = 0; p.scooping = false;

  if (shot === 1) {
    // COVER: low scoop run across the lake toward a shore fire + drop ring.
    state.mission = { ...state.mission, light: 'golden', name: 'SORTIE 1 — LAKESHORE IGNITION', windFrom: 315, windKnots: 8 };
    state.wind = { x: 0.26, z: -0.26 };
    p.x = -40; p.z = 30; p.y = 8; p.heading = -0.72; p.bank = -0.10; p.pitch = 0.015;
    p.speed = 126; p.throttle = 0.86; p.tank = 70; p.scooping = true; p.verticalSpeed = 0;
    state.fire = emptyFire();
    igniteClusterAt(state.fire, -560, 640, 3, seed + 11);
    igniteClusterAt(state.fire, -430, 720, 2, seed + 12);
    sprayParticles(state, 240, rand);
    state.cameraYaw = -0.20; state.planeScreenX = -128;
    state.score = 1440;
    state.message = 'SCOOPING — probes down, tank filling';
  } else if (shot === 2) {
    // The drop: banking over the front, curtain falling, steam boiling up.
    state.mission = { ...state.mission, light: 'golden', name: 'SORTIE 1 — LAKESHORE IGNITION', windFrom: 315, windKnots: 8 };
    state.wind = { x: 0.26, z: -0.26 };
    p.x = -235; p.z = 415; p.y = 128; p.heading = -0.62; p.bank = -0.46; p.pitch = 0.05;
    p.speed = 112; p.throttle = 0.74; p.tank = 38; p.dropping = 1; p.verticalSpeed = 2.4;
    state.fire = emptyFire();
    igniteClusterAt(state.fire, -560, 640, 3, seed + 11);
    igniteClusterAt(state.fire, -430, 720, 2, seed + 12);
    igniteClusterAt(state.fire, -690, 560, 2, seed + 13);
    dropParticles(state, 230, rand);
    steamParticles(state, -520, 620, 30, rand);
    state.cameraYaw = -0.12; state.planeScreenX = -64;
    state.score = 2880;
    state.message = 'DROP! — 6 fire cells out  +720';
  } else if (shot === 3) {
    // Final approach to the lit strip at dusk, gauges glowing.
    state.mission = { ...state.mission, light: 'dusk', name: 'SORTIE 3 — DUSK RUN', windFrom: 200, windKnots: 17 };
    state.wind = { x: 0.24, z: 0.68 };
    p.x = 618; p.z = -1430; p.y = 172; p.heading = 0.02; p.bank = 0.05; p.pitch = -0.045;
    state.cameraYaw = -0.17; state.planeScreenX = -150; state.planeScale = 0.86;
    p.speed = 94; p.throttle = 0.46; p.tank = 12; p.fuel = 21; p.hull = 81; p.verticalSpeed = -1.9;
    state.fire = emptyFire();
    igniteClusterAt(state.fire, -540, 180, 3, seed + 21);
    igniteClusterAt(state.fire, -320, 620, 2, seed + 22);
    state.score = 5640;
    state.message = 'FINAL — runway in sight, refuel and go again';
  } else {
    // Wide valley: lake, three smoke columns, whole mission at a glance.
    state.mission = { ...state.mission, light: 'golden', name: 'SORTIE 2 — TWO FRONTS', windFrom: 250, windKnots: 13 };
    state.wind = { x: 0.55, z: 0.19 };
    p.x = 430; p.z = -90; p.y = 365; p.heading = -0.88; p.bank = -0.28; p.pitch = 0.02;
    state.cameraYaw = -0.08; state.planeScreenX = -40;
    p.speed = 138; p.throttle = 0.8; p.tank = 100; p.verticalSpeed = 1.7;
    state.cameraBack = 74; state.cameraUp = 44; state.planeScale = 0.66;
    state.fire = emptyFire();
    igniteClusterAt(state.fire, -620, 640, 3, seed + 11);
    igniteClusterAt(state.fire, -170, 390, 3, seed + 21);
    igniteClusterAt(state.fire, 190, 720, 2, seed + 23);
    state.score = 4200;
    state.message = 'TANK FULL — pick a front and drop on the ring';
  }
  state.messageUntil = state.time + 999;
  return state;
}
