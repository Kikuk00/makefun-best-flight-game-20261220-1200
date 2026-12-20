// render-aircraft.js — the water bomber in REAR chase view: the camera sits
// behind and above her, so the tailplane and fin are nearest and largest,
// the fuselage tapers away to a distant nose, the high wing crosses ahead
// with twin turboprops seen from behind (discs around the nacelles, exhaust
// cones toward us), wing floats hang below, and the scoop spray streams
// back under the tail toward the camera. Yellow/red/white fire livery.

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Deterministic hash for spray droplets (frozen time = frozen frame).
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Propeller blur seen from behind: translucent disc and ghost blades
// ringing the nacelle, bright tip arc. No spinner — that faces away.
function drawPropDisc(ctx, x, y, radius, phase) {
  const disc = ctx.createRadialGradient(x, y, radius * 0.12, x, y, radius);
  disc.addColorStop(0, 'rgba(30,32,38,0.08)');
  disc.addColorStop(0.78, 'rgba(30,32,38,0.20)');
  disc.addColorStop(0.97, 'rgba(240,240,235,0.38)');
  disc.addColorStop(1, 'rgba(240,240,235,0)');
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(phase);
  ctx.fillStyle = 'rgba(22,24,30,0.5)';
  for (let i = 0; i < 3; i++) {
    ctx.rotate(Math.PI * 2 / 3);
    ctx.beginPath();
    ctx.ellipse(0, -radius * 0.58, radius * 0.09, radius * 0.46, 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Wing float (pontoon) hanging under each wing on struts, seen from behind:
// struts converge down to the float's tapered tail cone.
function drawWingFloat(ctx, x, y, side) {
  ctx.strokeStyle = 'rgba(40,42,50,0.9)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - side * 22, y - 52); ctx.lineTo(x - side * 4, y);
  ctx.moveTo(x + side * 26, y - 50); ctx.lineTo(x + side * 4, y);
  ctx.stroke();
  const body = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
  body.addColorStop(0, '#7d838e'); body.addColorStop(0.42, '#f4f6f8'); body.addColorStop(1, '#8b919b');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(x - 15, y);
  ctx.quadraticCurveTo(x - 17, y + 26, x - 6, y + 42);
  ctx.quadraticCurveTo(x, y + 48, x + 6, y + 42);
  ctx.quadraticCurveTo(x + 17, y + 26, x + 15, y);
  ctx.quadraticCurveTo(x, y - 8, x - 15, y);
  ctx.fill();
  ctx.fillStyle = '#d63a2a';
  ctx.fillRect(x - 15, y + 12, 30, 7);
  ctx.fillStyle = 'rgba(60,66,76,0.65)';
  ctx.beginPath();
  ctx.moveTo(x - 8, y + 34);
  ctx.quadraticCurveTo(x, y + 48, x + 8, y + 34);
  ctx.quadraticCurveTo(x, y + 40, x - 8, y + 34);
  ctx.fill();
}

// Scoop spray: a rooster-tail plume boiling up behind the hull and
// streaming back under the tail toward the camera, plus side fans arcing
// off the probes. Layered foam, streaks and droplets — never a flat sheet.
function drawScoopSpray(ctx, time) {
  // Central rooster tail: narrow at the hull step, widening and fading
  // as it rushes toward (and under) the camera.
  const plume = ctx.createLinearGradient(0, 70, 0, 292);
  plume.addColorStop(0, 'rgba(255,255,255,0.98)');
  plume.addColorStop(0.35, 'rgba(232,247,255,0.88)');
  plume.addColorStop(0.75, 'rgba(198,233,255,0.5)');
  plume.addColorStop(1, 'rgba(198,233,255,0)');
  ctx.fillStyle = plume;
  ctx.beginPath();
  ctx.moveTo(-40, 78);
  ctx.quadraticCurveTo(-86, 150, -196, 288);
  ctx.quadraticCurveTo(-88, 262, 0, 272);
  ctx.quadraticCurveTo(88, 262, 196, 288);
  ctx.quadraticCurveTo(86, 150, 40, 78);
  ctx.quadraticCurveTo(0, 60, -40, 78);
  ctx.closePath(); ctx.fill();
  // Foam core, brighter and narrower, hugging the centreline.
  const core = ctx.createLinearGradient(0, 84, 0, 258);
  core.addColorStop(0, 'rgba(255,255,255,0.98)');
  core.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.moveTo(-20, 88);
  ctx.quadraticCurveTo(-42, 176, -96, 260);
  ctx.quadraticCurveTo(0, 238, 96, 260);
  ctx.quadraticCurveTo(42, 176, 20, 88);
  ctx.quadraticCurveTo(0, 74, -20, 88);
  ctx.closePath(); ctx.fill();
  // Boiling foam blobs spilling around the tailplane edges.
  for (let i = 0; i < 42; i++) {
    const age = (hash(i * 23 + 5) + time * 1.05) % 1;
    const lane = (hash(i * 29 + 9) - 0.5) * 2;
    const x = lane * (30 + age * 150);
    const y = 96 + age * 150;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.75 * (1 - age * 0.65)) + ')';
    ctx.beginPath();
    ctx.ellipse(x, y, 9 + age * 17, 5 + age * 8, lane * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  // Streaks converging on the hull step sell the backward rush.
  ctx.lineCap = 'round';
  for (let i = -5; i <= 5; i++) {
    if (i === 0) continue;
    const wob = Math.sin(time * 23 + i * 2.4) * 6;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.72 - Math.abs(i) * 0.08) + ')';
    ctx.lineWidth = 4.2 - Math.abs(i) * 0.35;
    ctx.beginPath();
    ctx.moveTo(i * 8, 96);
    ctx.quadraticCurveTo(i * 21 + wob, 182, i * 37 + wob * 1.6, 268);
    ctx.stroke();
  }
  // Side fans: water flung sideways off each probe, arcing up then
  // raining back down behind the wing floats.
  for (const side of [-1, 1]) {
    const fan = ctx.createLinearGradient(side * 66, 128, side * 340, 246);
    fan.addColorStop(0, 'rgba(255,255,255,0.96)');
    fan.addColorStop(0.45, 'rgba(222,243,255,0.72)');
    fan.addColorStop(1, 'rgba(222,243,255,0)');
    ctx.fillStyle = fan;
    ctx.beginPath();
    ctx.moveTo(side * 60, 118);
    ctx.quadraticCurveTo(side * 205, 82 + Math.sin(time * 29 + side * 3) * 7, side * 344, 204);
    ctx.quadraticCurveTo(side * 225, 188, side * 78, 164);
    ctx.quadraticCurveTo(side * 62, 142, side * 60, 118);
    ctx.closePath(); ctx.fill();
    // Droplets riding the fan arc.
    for (let i = 0; i < 70; i++) {
      const age = (hash(i * 3 + (side > 0 ? 500 : 0)) + time * 0.85) % 1;
      const spread = (hash(i * 7 + (side > 0 ? 900 : 0)) - 0.5) * 58 * age;
      const x = side * (64 + age * 272);
      const y = 124 - Math.sin(age * Math.PI) * 40 + age * age * 112 + spread;
      ctx.fillStyle = 'rgba(250,253,255,' + (0.92 * (1 - age * 0.7)) + ')';
      ctx.beginPath();
      ctx.arc(x, y, 2 + age * 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Droplets boiling in the rooster tail itself.
  for (let i = 0; i < 150; i++) {
    const age = (hash(i * 11 + 40) + time * 1.15) % 1;
    const lane = (hash(i * 13 + 80) - 0.5) * 2;
    const x = lane * (18 + age * 162);
    const y = 92 + age * 178 + Math.sin(age * 9 + i) * 5;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.95 * (1 - age * 0.72)) + ')';
    ctx.beginPath();
    ctx.arc(x, y, 2.1 + age * 5.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Drop curtain: water pouring from the belly doors, falling and streaming
// back under the tail, widening as it drops away below the aircraft.
function drawDropCurtain(ctx, time, strength) {
  const curtain = ctx.createLinearGradient(0, 58, 0, 300);
  curtain.addColorStop(0, 'rgba(185,226,255,' + (0.92 * strength) + ')');
  curtain.addColorStop(0.6, 'rgba(140,200,250,' + (0.55 * strength) + ')');
  curtain.addColorStop(1, 'rgba(120,190,245,0)');
  ctx.fillStyle = curtain;
  ctx.beginPath();
  ctx.moveTo(-44, 60);
  ctx.quadraticCurveTo(-84, 178, -146, 300);
  ctx.quadraticCurveTo(0, 274, 146, 300);
  ctx.quadraticCurveTo(84, 178, 44, 60);
  ctx.quadraticCurveTo(0, 46, -42, 60);
  ctx.closePath(); ctx.fill();
  ctx.lineCap = 'round';
  for (let i = -4; i <= 4; i++) {
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.6 * strength) + ')';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(i * 10, 66);
    ctx.quadraticCurveTo(i * 19, 182, i * 30 + Math.sin(time * 17 + i * 2) * 6, 292);
    ctx.stroke();
  }
  for (let i = 0; i < 70; i++) {
    const age = (hash(i * 17 + 7) + time * 1.3) % 1;
    const lane = (hash(i * 19 + 21) - 0.5) * 2;
    const x = lane * (24 + age * 96);
    const y = 70 + age * 218;
    ctx.fillStyle = 'rgba(235,248,255,' + (0.85 * strength * (1 - age * 0.55)) + ')';
    ctx.beginPath();
    ctx.arc(x, y, 1.7 + age * 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The whole aircraft from behind, centred on (cx, cy); scale 1 ≈ 680 px
// wingspan. Local +y runs from the distant nose (top) to the near tail.
export function drawAircraft(ctx, cx, cy, scale, plane, time) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.5);
  ctx.scale(scale, scale);

  // Water first: it streams behind/under the airframe toward the camera,
  // so the tailplane and fin correctly overlap its top edge.
  if (plane.scooping) drawScoopSpray(ctx, time);
  if (plane.dropping > 0.05) drawDropCurtain(ctx, time, plane.dropping);

  // Prop discs ahead of the wing, ringing the nacelles.
  drawPropDisc(ctx, -152, -80, 77, plane.propPhase);
  drawPropDisc(ctx, 152, -80, 77, plane.propPhase + 1.1);

  // Fuselage: a long tapered body running away from us. Wide at the
  // wing, narrowing to the nose in the distance and to the tail cone
  // nearest the camera. We see its top and flanks, never its face.
  const hull = ctx.createLinearGradient(-62, 0, 62, 0);
  hull.addColorStop(0, '#7e858f'); hull.addColorStop(0.24, '#d9dde2');
  hull.addColorStop(0.46, '#ffffff'); hull.addColorStop(0.72, '#eef0f2');
  hull.addColorStop(1, '#767d88');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(0, -182);                                   // nose tip, far away
  ctx.quadraticCurveTo(30, -176, 40, -146);              // cockpit shoulders
  ctx.quadraticCurveTo(54, -104, 58, -58);               // forward flank
  ctx.quadraticCurveTo(62, 6, 58, 62);                   // mid flank
  ctx.quadraticCurveTo(52, 116, 34, 142);                 // tail cone, near us
  ctx.quadraticCurveTo(16, 156, 0, 156);
  ctx.quadraticCurveTo(-16, 156, -34, 142);
  ctx.quadraticCurveTo(-52, 116, -58, 62);
  ctx.quadraticCurveTo(-62, 6, -58, -58);
  ctx.quadraticCurveTo(-54, -104, -40, -146);
  ctx.quadraticCurveTo(-30, -176, 0, -182);
  ctx.closePath(); ctx.fill();

  // Yellow dorsal spine converging toward the nose.
  const spine = ctx.createLinearGradient(0, -182, 0, 120);
  spine.addColorStop(0, '#ffd23e'); spine.addColorStop(1, '#f0a51f');
  ctx.fillStyle = spine;
  ctx.beginPath();
  ctx.moveTo(-7, -178);
  ctx.quadraticCurveTo(-13, -110, -14, -30);
  ctx.quadraticCurveTo(-15, 52, -12, 122);
  ctx.lineTo(12, 122);
  ctx.quadraticCurveTo(15, 52, 14, -30);
  ctx.quadraticCurveTo(13, -110, 7, -178);
  ctx.quadraticCurveTo(0, -184, -7, -178);
  ctx.closePath(); ctx.fill();
  // Spine edge shading so the crown reads rounded, not a flat stripe.
  ctx.strokeStyle = 'rgba(160,96,10,0.5)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-13, -108);
  ctx.quadraticCurveTo(-14, -30, -13, 54);
  ctx.moveTo(13, -108);
  ctx.quadraticCurveTo(14, -30, 13, 54);
  ctx.stroke();

  // Red cheatlines running the length of both flanks, converging aft.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#d63a2a';
    ctx.beginPath();
    ctx.moveTo(side * 34, -138);
    ctx.quadraticCurveTo(side * 52, -60, side * 56, 8);
    ctx.quadraticCurveTo(side * 54, 70, side * 42, 118);
    ctx.lineTo(side * 34, 112);
    ctx.quadraticCurveTo(side * 44, 64, side * 46, 6);
    ctx.quadraticCurveTo(side * 42, -62, side * 27, -132);
    ctx.closePath(); ctx.fill();
  }
  // Cabin windows shrinking with distance along each flank.
  ctx.fillStyle = '#274b63';
  for (const side of [-1, 1]) {
    for (const [wy, wx, ws] of [[-118, 40, 7], [-88, 47, 8.5], [-16, 52, 10], [20, 52, 10.5], [56, 49, 10]]) {
      roundedRect(ctx, side * wx - ws / 2, wy - ws * 0.62, ws, ws * 1.24, ws * 0.36);
      ctx.fill();
    }
  }
  // Cockpit hump at the far end: glass wrapping the top, seen from
  // behind-above — a dark band, no windshield "eyes" facing us.
  ctx.fillStyle = '#17324a';
  ctx.beginPath();
  ctx.moveTo(-26, -146);
  ctx.quadraticCurveTo(-24, -164, 0, -167);
  ctx.quadraticCurveTo(24, -164, 26, -146);
  ctx.quadraticCurveTo(12, -139, 0, -139);
  ctx.quadraticCurveTo(-12, -139, -26, -146);
  ctx.closePath(); ctx.fill();
  // Centre pillar splits the glass into two panes wrapping the hump.
  ctx.fillStyle = '#f5a623';
  ctx.fillRect(-2.4, -166, 4.8, 26);
  ctx.fillStyle = 'rgba(170,220,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(-19, -155);
  ctx.quadraticCurveTo(-9, -161, -4, -160);
  ctx.quadraticCurveTo(-8, -152, -17, -149);
  ctx.closePath(); ctx.fill();
  // Nose tip cap in fire red, small with distance.
  ctx.fillStyle = '#d63a2a';
  ctx.beginPath();
  ctx.moveTo(-11, -174);
  ctx.quadraticCurveTo(0, -186, 11, -174);
  ctx.quadraticCurveTo(0, -168, -11, -174);
  ctx.closePath(); ctx.fill();

  // High wing crossing ahead of the tail, top surface toward us:
  // leading edge far (top), trailing edge near (bottom), slight dihedral.
  const wingGrad = ctx.createLinearGradient(0, -100, 0, -36);
  wingGrad.addColorStop(0, '#ffd94d'); wingGrad.addColorStop(0.55, '#f5a623'); wingGrad.addColorStop(1, '#c97a12');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-338, -82); ctx.lineTo(-64, -98); ctx.lineTo(64, -98); ctx.lineTo(338, -82);
  ctx.lineTo(330, -50); ctx.lineTo(62, -38); ctx.lineTo(-62, -38); ctx.lineTo(-330, -50);
  ctx.closePath(); ctx.fill();
  // Trailing-edge thickness in shadow.
  ctx.fillStyle = 'rgba(122,66,8,0.85)';
  ctx.beginPath();
  ctx.moveTo(-330, -50); ctx.lineTo(-62, -38); ctx.lineTo(62, -38); ctx.lineTo(330, -50);
  ctx.lineTo(328, -43); ctx.lineTo(60, -31); ctx.lineTo(-60, -31); ctx.lineTo(-328, -43);
  ctx.closePath(); ctx.fill();
  // Red wing tips.
  ctx.fillStyle = '#d63a2a';
  ctx.beginPath();
  ctx.moveTo(-338, -82); ctx.lineTo(-276, -87); ctx.lineTo(-274, -53); ctx.lineTo(-330, -50);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(338, -82); ctx.lineTo(276, -87); ctx.lineTo(274, -53); ctx.lineTo(330, -50);
  ctx.closePath(); ctx.fill();
  // Aileron / flap hinge lines and panel breaks on the top surface.
  ctx.strokeStyle = 'rgba(120,64,8,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-326, -58); ctx.lineTo(-66, -47); ctx.lineTo(66, -47); ctx.lineTo(326, -58);
  ctx.stroke();
  for (const sx of [-240, -98, 98, 240]) {
    ctx.beginPath(); ctx.moveTo(sx, -90); ctx.lineTo(sx, -44); ctx.stroke();
  }
  // Centre-section fairing where the wing rides over the fuselage.
  const fairing = ctx.createLinearGradient(-58, 0, 58, 0);
  fairing.addColorStop(0, '#c97a12'); fairing.addColorStop(0.5, '#ffd94d'); fairing.addColorStop(1, '#b96f0e');
  ctx.fillStyle = fairing;
  ctx.beginPath();
  ctx.moveTo(-56, -98); ctx.lineTo(56, -98); ctx.lineTo(50, -34);
  ctx.quadraticCurveTo(0, -24, -50, -34);
  ctx.closePath(); ctx.fill();
  // Navigation lights on the trailing tips: red left, green right.
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath(); ctx.arc(-334, -52, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2ee66b';
  ctx.beginPath(); ctx.arc(334, -52, 6, 0, Math.PI * 2); ctx.fill();

  // Engine nacelles from behind: long bodies running forward under the
  // wing, tapering to exhaust cones that point back at the camera.
  for (const side of [-1, 1]) {
    const nx = side * 152;
    const nac = ctx.createLinearGradient(nx - 28, 0, nx + 28, 0);
    nac.addColorStop(0, '#6d727c'); nac.addColorStop(0.42, '#f2f4f6'); nac.addColorStop(1, '#7d838e');
    ctx.fillStyle = nac;
    ctx.beginPath();
    ctx.moveTo(nx - 24, -108);
    ctx.quadraticCurveTo(nx - 29, -62, nx - 20, -26);
    ctx.quadraticCurveTo(nx - 12, -8, nx, -6);
    ctx.quadraticCurveTo(nx + 12, -8, nx + 20, -26);
    ctx.quadraticCurveTo(nx + 29, -62, nx + 24, -108);
    ctx.quadraticCurveTo(nx, -118, nx - 24, -108);
    ctx.closePath(); ctx.fill();
    // Yellow top blending into the wing, red band aft.
    ctx.fillStyle = 'rgba(245,166,35,0.9)';
    ctx.beginPath();
    ctx.moveTo(nx - 24, -108);
    ctx.quadraticCurveTo(nx, -118, nx + 24, -108);
    ctx.quadraticCurveTo(nx + 26, -84, nx + 24, -72);
    ctx.lineTo(nx - 24, -72);
    ctx.quadraticCurveTo(nx - 26, -84, nx - 24, -108);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d63a2a';
    ctx.fillRect(nx - 21, -38, 42, 9);
    // Exhaust cone + dark pipe mouth facing the camera, soot streak aft.
    ctx.fillStyle = 'rgba(70,64,60,0.35)';
    ctx.beginPath();
    ctx.moveTo(nx - 9, -14); ctx.lineTo(nx + 9, -14); ctx.lineTo(nx + 15, 26); ctx.lineTo(nx - 15, 26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a3f47';
    ctx.beginPath(); ctx.ellipse(nx, -16, 15, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14161a';
    ctx.beginPath(); ctx.ellipse(nx, -16, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
  }

  drawWingFloat(ctx, -252, 4, -1);
  drawWingFloat(ctx, 252, 4, 1);

  // Planing hull bottom and belly tank doors on the near tail cone.
  ctx.fillStyle = 'rgba(90,98,110,0.55)';
  ctx.beginPath();
  ctx.moveTo(-40, 96);
  ctx.quadraticCurveTo(-26, 140, 0, 150);
  ctx.quadraticCurveTo(26, 140, 40, 96);
  ctx.quadraticCurveTo(20, 112, 0, 114);
  ctx.quadraticCurveTo(-20, 112, -40, 96);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#565d68';
  roundedRect(ctx, -27, 78, 54, 30, 7); ctx.fill();
  ctx.strokeStyle = '#333842';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 79); ctx.lineTo(0, 107); ctx.stroke();

  // Tailplane: nearest flying surface, big in frame, top side toward us,
  // red tips and an elevator hinge line along its trailing edge.
  const stabGrad = ctx.createLinearGradient(0, 94, 0, 158);
  stabGrad.addColorStop(0, '#ffd94d'); stabGrad.addColorStop(0.6, '#f5a623'); stabGrad.addColorStop(1, '#c97a12');
  ctx.fillStyle = stabGrad;
  ctx.beginPath();
  ctx.moveTo(-176, 100); ctx.lineTo(-44, 110); ctx.lineTo(44, 110); ctx.lineTo(176, 100);
  ctx.lineTo(168, 138); ctx.lineTo(40, 152); ctx.lineTo(-40, 152); ctx.lineTo(-168, 138);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(122,66,8,0.9)';
  ctx.beginPath();
  ctx.moveTo(-168, 138); ctx.lineTo(-40, 152); ctx.lineTo(40, 152); ctx.lineTo(168, 138);
  ctx.lineTo(166, 145); ctx.lineTo(38, 159); ctx.lineTo(-38, 159); ctx.lineTo(-166, 145);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d63a2a';
  ctx.beginPath();
  ctx.moveTo(-176, 100); ctx.lineTo(-134, 104); ctx.lineTo(-132, 140); ctx.lineTo(-168, 138);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(176, 100); ctx.lineTo(134, 104); ctx.lineTo(132, 140); ctx.lineTo(168, 138);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(120,64,8,0.6)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-164, 128); ctx.lineTo(-42, 141); ctx.lineTo(42, 141); ctx.lineTo(164, 128);
  ctx.stroke();

  // Fin rising from the tail cone toward the camera, left face shown in
  // three-quarter so the EMBER 1 titles read. Rudder hinge near its rear
  // (camera-side) edge; red cap on top.
  const finGrad = ctx.createLinearGradient(-56, 0, 20, 0);
  finGrad.addColorStop(0, '#f5a623'); finGrad.addColorStop(0.55, '#ffd23e'); finGrad.addColorStop(1, '#c97a12');
  ctx.fillStyle = finGrad;
  ctx.beginPath();
  ctx.moveTo(16, 134);          // rudder bottom, nearest the camera
  ctx.lineTo(10, -34);          // trailing edge up to the top
  ctx.lineTo(-24, -48);         // short top edge, sweeping forward
  ctx.quadraticCurveTo(-50, 22, -54, 84);  // leading edge down to dorsal root
  ctx.quadraticCurveTo(-30, 118, 16, 134); // base along the tail cone
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d63a2a';
  ctx.beginPath();
  ctx.moveTo(10, -34); ctx.lineTo(-24, -48); ctx.lineTo(-30, -22); ctx.lineTo(11, -8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(120,64,8,0.65)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -2); ctx.lineTo(4, 128);
  ctx.stroke();
  ctx.save();
  ctx.translate(-14, 58);
  ctx.rotate(-Math.PI / 2 + 0.13);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(120,50,0,0.55)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 2;
  ctx.fillText('EMBER 1', 0, 8);
  ctx.restore();
  // White tail light + strobe at the fin top.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(14, 140, 4.5, 0, Math.PI * 2); ctx.fill();
  if ((time % 1.1) < 0.08) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(-7, -46, 7, 0, Math.PI * 2); ctx.fill();
  }

  // Scoop probes trailing below the aft hull into the water, spray
  // bursting from their tips. Drawn last so they read against the wake.
  if (plane.scooping) {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#2b2e36';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 40, 74);
      ctx.quadraticCurveTo(side * 60, 110, side * 72, 142);
      ctx.stroke();
      ctx.fillStyle = '#2b2e36';
      ctx.beginPath();
      ctx.moveTo(side * 64, 134); ctx.lineTo(side * 82, 138); ctx.lineTo(side * 76, 158); ctx.lineTo(side * 66, 154);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath(); ctx.ellipse(side * 73, 154, 19, 7.5, side * 0.3, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Warm rim light on the sun side of the near tail cone.
  ctx.strokeStyle = 'rgba(255,190,90,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(52, 70);
  ctx.quadraticCurveTo(52, 116, 34, 142);
  ctx.stroke();

  ctx.restore();
}
