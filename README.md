# EMBER SCOOP: douse wildfires by scooping lake water at speed

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Kikuk00/makefun-best-flight-game-20261220-1200/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Kikuk00/makefun-best-flight-game-20261220-1200/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

You fly a twin-turboprop water bomber over a pine valley that keeps catching
fire. There is no water cannon and no refill truck: the lake is your magazine.
Skim it low and fast with the scoop probes down, feel the drag bite and the
spray blast sideways while the tank fills, then climb, line up the glowing
drop ring over the fire front, and pour the whole lake onto the flames.

## How to play

1. **Scoop** — fly low over the lake (under about 50 ft) at speed. The probes
   deploy, spray flies, and the big blue WATER TANK bar fills.
2. **Drop** — hold SPACE (or the mouse button) over the glowing ring. Water
   falls as a curtain; where it lands, fire cells hiss out in steam and score.
3. **Keep up** — fires spread downwind and flare up over time. Heat, hard
   lake contact and terrain strikes chew the hull; fuel burns the whole time.
4. **Refuel** — land on the lit runway to refuel, patch the hull and top the
   tank from the base bowser, then throttle up and go again.
5. **Sorties** — clear every front to advance: more clusters, stronger wind,
   tighter fuel, and light that slides from golden hour to dusk.

## Controls

- **W / S** (or Shift / Ctrl) — throttle up / down
- **Arrow keys or A/D + Up/Down** — bank and pitch
- **Mouse** — steer by offset from screen centre; hold button to drop
- **SPACE** — drop water
- **P** pause · **H** help · **M** mute · **R** restart sortie · **Enter** next sortie

## The valley

A seeded, analytic world: a scoop lake with a glitter path, pine forest,
meadow, snow-dusted rim mountains, a second pond, and a lit base runway with
hangars. The instrument panel is live — airspeed, altitude, heading, vertical
speed, compass tape, water tank, fuel, hull and throttle — and the sound is
synthesised WebAudio: turboprops, scoop spray, falling water and fire crackle.
No libraries, no network requests; `game/index.html` runs offline.

Run locally with `node serve.ts`, then open the printed localhost address.
Screenshot poses are deterministic: append `?shot=1` … `?shot=4` (see
`shots.json`).
