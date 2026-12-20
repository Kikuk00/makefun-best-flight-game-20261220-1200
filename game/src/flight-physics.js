// flight-physics.js — the water bomber's body: throttle, bank, pitch, stall,
// scoop drag, water drops, heat and terrain damage, runway refuelling.
// Speeds are knots for the gauges; positions are metres; heading 0 = north.

import { heightAt, overWater, overRunway, WORLD } from './terrain-world.js';
import { extinguishAt, nearestFire } from './fire-simulation.js';

export function freshPlane() {
  return {
    x: WORLD.runway.x, z: WORLD.runway.z - 620, y: 130,
    heading: 0, bank: 0, pitch: 0, // radians; pitch > 0 climbs
    speed: 118, throttle: 0.72, verticalSpeed: 0,
    tank: 0, fuel: 100, hull: 100,
    scooping: false, dropping: 0, landed: false, propPhase: 0,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// One physics step. `input` = {pitch, roll, throttleDelta, drop} in [-1,1].
// Side effects (particles, score, messages) go through `events` callbacks.
export function stepFlight(state, input, dt, events) {
  const p = state.plane;
  const wind = state.wind;

  p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (p.fuel <= 0) p.throttle = 0;
  p.fuel = Math.max(0, p.fuel - dt * (0.32 + p.throttle * 0.85));

  // Bank toward the stick, turn rate grows with bank; pitch is direct but
  // the nose drops on its own when the wing stalls.
  const targetBank = input.roll * 0.95;
  p.bank += (targetBank - p.bank) * Math.min(1, dt * 3.2);
  const stallSpeed = 62 + p.tank * 0.16;
  const stalled = p.speed < stallSpeed && !p.landed;
  const targetPitch = input.pitch * 0.34 - (stalled ? 0.22 : 0);
  p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 2.6);
  p.heading += Math.sin(p.bank) * dt * 0.62 * clamp(p.speed / 110, 0.4, 1.4);

  // Energy: engine pushes, drag and climb bleed, scoop drag bites hard.
  const groundHere = Math.max(0, heightAt(p.x, p.z));
  const altitude = p.y - groundHere;
  p.scooping = overWater(p.x, p.z) && altitude < 15 && p.speed > 78 && p.speed < 165 && p.tank < 100;
  let accel = p.throttle * 26 - 9 - p.speed * 0.085 - Math.sin(p.pitch) * 30;
  if (p.scooping) accel -= 13;
  if (p.landed) accel = p.throttle * 30 - p.speed * 0.22 - 4;
  p.speed = clamp(p.speed + accel * dt, 0, 196);

  const metresPerSecond = p.speed * 0.514;
  p.verticalSpeed = Math.sin(p.pitch) * metresPerSecond * 0.72 + (stalled ? -9 : 0);
  // Gusts shove the airframe around, worse low over the fire.
  const gust = Math.sin(state.time * 1.7 + p.x * 0.01) * wind.x * 2.2;
  p.x += (Math.sin(p.heading) * metresPerSecond + wind.x * 6 + gust) * dt;
  p.z += (Math.cos(p.heading) * metresPerSecond + wind.z * 6) * dt;
  p.y += p.verticalSpeed * dt;
  p.y = Math.min(p.y, 780);
  // Soft valley walls: turn the nose back toward the lake at the rim.
  const rim = Math.hypot(p.x, p.z);
  if (rim > 1750) {
    const home = Math.atan2(-p.x, -p.z);
    let diff = home - p.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.heading += diff * dt * 0.8;
    events.message('VALLEY RIM — turning back to the fire ground');
  }
  p.propPhase += dt * (6 + p.throttle * 46);

  // --- Scooping: skim the lake, probes down, tank fills, spray flies. ---
  if (p.scooping) {
    p.tank = clamp(p.tank + dt * 26, 0, 100);
    p.y += (groundHere + 7 - p.y) * Math.min(1, dt * 2.4); // settle onto the step
    events.spray(dt);
    if (p.tank >= 100) events.message('TANK FULL — climb and drop on the ring');
  }

  // --- Dropping: hold Space / click, water leaves as a falling curtain. ---
  if (input.drop && p.tank > 0 && !p.landed) {
    const released = Math.min(p.tank, dt * 46);
    p.tank -= released;
    p.dropping = 1;
    events.dropWater(released);
  } else {
    p.dropping = Math.max(0, p.dropping - dt * 3);
  }

  // --- Ground contact: runway landing, lake hull, or terrain strike. ---
  const ground = Math.max(0, heightAt(p.x, p.z));
  const clearance = p.y - ground;
  p.landed = false;
  if (clearance < 4) {
    if (overRunway(p.x, p.z) && Math.abs(Math.sin(p.heading)) < 0.45) {
      p.y = ground + 4; p.landed = true;
      if (p.speed < 88) {
        if (p.fuel < 99 || p.hull < 99) events.message('REFUELLING + PATCHING HULL — throttle up to depart');
        p.fuel = clamp(p.fuel + dt * 16, 0, 100);
        p.hull = clamp(p.hull + dt * 7, 0, 100);
        p.tank = clamp(p.tank + dt * 10, 0, 100); // base bowser tops the tank too
      }
      if (p.verticalSpeed < -11) damage(state, 14, 'HARD LANDING', events);
    } else if (overWater(p.x, p.z)) {
      p.y = ground + 4;
      if (p.speed > 168) damage(state, dt * 26, 'HULL SLAMMING THE LAKE', events);
      if (p.verticalSpeed < -13) damage(state, 16, 'STUFFED THE NOSE INTO THE LAKE', events);
    } else {
      p.y = ground + 4;
      damage(state, dt * (p.speed > 90 ? 90 : 30), 'TERRAIN STRIKE — CLIMB!', events);
      p.speed = Math.max(52, p.speed - dt * 60);
    }
  }

  // --- Heat: low passes through the fire front cook the airframe. ---
  const near = nearestFire(state.fire, p.x, p.z);
  if (near && near.distance < 95 && altitude < 70) {
    damage(state, dt * (70 - altitude) * 0.11, 'HEAT — hull blistering', events);
    events.heatShimmer();
  }
  if (stalled) events.message('STALL — nose down, add power');
  if (p.fuel <= 0 && !p.landed) events.message('TANKS DRY — glide for the runway');
  if (p.hull <= 0) events.crash('The hull gave out over the valley.');
  if (p.fuel <= 0 && p.landed && p.speed < 30) events.crash('Out of fuel on the strip with fires still burning.');
}

function damage(state, amount, why, events) {
  state.plane.hull = Math.max(0, state.plane.hull - amount);
  if (amount > 2) events.message(why);
  events.shake(Math.min(7, amount * 0.5));
}

// A falling water particle reached the ground: douse, steam, score.
export function waterLanded(state, x, z, amount, events) {
  const doused = extinguishAt(state.fire, x, z, 52 + amount * 0.8);
  if (doused > 0) {
    state.score += doused * 120;
    events.steam(x, z, doused);
    events.message(doused + (doused === 1 ? ' fire cell out' : ' fire cells out') + '  +' + doused * 120);
  }
  return doused;
}
