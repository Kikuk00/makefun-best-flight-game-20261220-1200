// audio-engine.js — WebAudio oscillators + filtered noise: twin turboprops,
// scoop spray, falling water, fire crackle. No audio files, mute with M.

export function createAudio() {
  let ctx = null, master = null, engineOsc = null, engineGain = null;
  let noiseGain = null, noiseFilter = null, muted = false;

  function ensureStarted() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 82;
    const engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    engineOsc2.frequency.value = 41;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain).connect(master);
    engineOsc.start(); engineOsc2.start();
    engineOsc.detune.value = 6;

    // Shared noise loop for spray / drop / fire; filter + gain shape it.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28; // pinkish
      data[i] = last * 2.4;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 900;
    noiseFilter.Q.value = 0.6;
    noiseGain = ctx.createGain();
    noiseGain.gain.value = 0;
    noise.connect(noiseFilter).connect(noiseGain).connect(master);
    noise.start();
  }

  return {
    userGesture: ensureStarted,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
    // Called each frame with the flight state; smooths every parameter.
    update(plane, fireNearness) {
      if (!ctx) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(58 + plane.throttle * 74, t, 0.12);
      engineGain.gain.setTargetAtTime(0.05 + plane.throttle * 0.085, t, 0.15);
      let noiseLevel = 0, noiseFreq = 900;
      if (plane.scooping) { noiseLevel = 0.34; noiseFreq = 1500; }
      else if (plane.dropping > 0.1) { noiseLevel = 0.26; noiseFreq = 700; }
      else if (fireNearness > 0) { noiseLevel = 0.05 + fireNearness * 0.16; noiseFreq = 480; }
      noiseGain.gain.setTargetAtTime(noiseLevel, t, 0.1);
      noiseFilter.frequency.setTargetAtTime(noiseFreq, t, 0.1);
    },
  };
}
