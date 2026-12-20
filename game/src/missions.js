// missions.js — successive sorties: each one lights new fire fronts, turns the
// wind, tightens the fuel and changes the light over the valley.

export const MISSIONS = [
  {
    name: 'SORTIE 1 — LAKESHORE IGNITION',
    brief: 'Scoop the lake, douse the shore fire before it takes the pines.',
    seed: 1201, clusters: 1, spread: 0.16,
    windFrom: 315, windKnots: 8, fuel: 100, light: 'golden',
  },
  {
    name: 'SORTIE 2 — TWO FRONTS',
    brief: 'Two fronts, freshening wind. Refuel at the strip if you must.',
    seed: 2718, clusters: 2, spread: 0.22,
    windFrom: 250, windKnots: 13, fuel: 92, light: 'day',
  },
  {
    name: 'SORTIE 3 — DUSK RUN',
    brief: 'Last light. Three fronts and a gusting crosswind on the strip.',
    seed: 3141, clusters: 3, spread: 0.27,
    windFrom: 200, windKnots: 17, fuel: 86, light: 'dusk',
  },
  {
    name: 'SORTIE 4 — NIGHT EMBERS',
    brief: 'Ember storm over the whole valley. Fly the gauges, trust the ring.',
    seed: 4242, clusters: 3, spread: 0.32,
    windFrom: 140, windKnots: 20, fuel: 82, light: 'dusk',
  },
];

export function missionFor(sortieIndex) {
  // After the scripted sorties the valley keeps burning, harder each time.
  if (sortieIndex < MISSIONS.length) return MISSIONS[sortieIndex];
  const extra = sortieIndex - MISSIONS.length + 1;
  return {
    name: 'SORTIE ' + (sortieIndex + 1) + ' — EMBER SEASON',
    brief: 'The valley will not quit. Neither do you.',
    seed: 9000 + sortieIndex * 733, clusters: 3,
    spread: Math.min(0.45, 0.32 + extra * 0.03),
    windFrom: (140 + extra * 47) % 360, windKnots: Math.min(26, 20 + extra * 2),
    fuel: Math.max(70, 82 - extra * 3), light: extra % 2 ? 'golden' : 'dusk',
  };
}

// Wind vector the fire and the aircraft feel (blowing TOWARD, unit-ish).
export function windVector(mission) {
  const toward = (mission.windFrom + 180) * Math.PI / 180;
  const strength = mission.windKnots / 22;
  return { x: Math.sin(toward) * strength, z: Math.cos(toward) * strength };
}

export function objectiveText(state) {
  if (state.phase === 'won') return 'ALL FRONTS OUT — valley saved. Press Enter for the next sortie.';
  if (state.phase === 'lost') return state.loseReason + ' Press R to fly again.';
  const cells = state.fire.cells.size;
  if (state.plane.tank > 8) return 'TANK ' + Math.round(state.plane.tank) + '% — drop on the glowing ring  ·  ' + cells + ' fire cells burning';
  if (state.plane.fuel < 18) return 'LOW FUEL — land on the lit runway to refuel  ·  ' + cells + ' fire cells burning';
  return 'SCOOP: skim the lake low and fast to fill the tank  ·  ' + cells + ' fire cells burning';
}
