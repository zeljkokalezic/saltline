// sound bank, sample-rate presets, render pipeline, createAudio and createAudioEngine
import {
  allObjectivesDoneSound,
  extractionCompleteSound,
  musicBrassLoop,
  musicDroneLoop,
  musicLoopTiming,
  musicMotifLoop,
  musicOstLoop,
  musicPercussionLoop,
  objectiveDoneSound,
  outdoorImpulseResponse,
  playerDeathSound,
  shedImpulseResponse,
} from './music.js';
import {
  attackTelegraphSound,
  audioStringHash,
  bufferPeakLevel,
  bulletWhizSound,
  containerBangSound,
  createAudioRandom,
  earRingSound,
  enemyAlertSound,
  explosionSound,
  fadeBufferEnds,
  foghornSound,
  gullCrySound,
  gullDeathSound,
  gullFireSound,
  gullRotorLoopSound,
  halyardSound,
  houndDeathSound,
  houndFireSound,
  houndServoLoopSound,
  houndStepSound,
  hurtSound,
  impactConcreteSound,
  impactEnemySound,
  impactGlassSound,
  impactMetalSound,
  impactWaterSound,
  impactWoodSound,
  jumpSound,
  landingSound,
  pistolShotSound,
  rainInteriorLoopSound,
  rainLoopSound,
  relayCutSound,
  relayHumLoopSound,
  reloadBoltSound,
  reloadMaginSound,
  reloadMagoutSound,
  ricochetSound,
  rifleDrySound,
  rifleShotSound,
  rifleTailInSound,
  rifleTailOutSound,
  scaleBuffer,
  seaLoopSound,
  shellBounceSound,
  stepConcreteSound,
  stepMetalSound,
  stepWaterSound,
  thunderSound,
  uiClickSound,
  uiHoverSound,
  windLoopSound,
} from './sound-generators.js';

var highSampleRate = 44100,
  standardSampleRate = 32e3,
  lowSampleRate = 22050,
  soundBank = {
    rifle_shot: { gen: rifleShotSound, n: 4, sr: highSampleRate, peak: 0.97, bus: 'near', max: 5, pri: 9, boot: 1 },
    pistol_shot: { gen: pistolShotSound, n: 4, sr: highSampleRate, peak: 0.95, bus: 'near', max: 4, pri: 9, boot: 1 },
    rifle_tail_out: {
      gen: rifleTailOutSound,
      n: 2,
      sr: standardSampleRate,
      peak: 0.5,
      bus: 'dry',
      max: 3,
      pri: 8,
      boot: 1,
    },
    rifle_tail_in: {
      gen: rifleTailInSound,
      n: 2,
      sr: standardSampleRate,
      peak: 0.62,
      bus: 'dry',
      max: 3,
      pri: 8,
      boot: 1,
    },
    rifle_dry: { gen: rifleDrySound, n: 1, sr: highSampleRate, peak: 0.5, bus: 'near', max: 2, pri: 6, boot: 1 },
    reload_magout: { gen: reloadMagoutSound, n: 1, sr: highSampleRate, peak: 0.6, bus: 'near', max: 2, pri: 6 },
    reload_magin: { gen: reloadMaginSound, n: 1, sr: highSampleRate, peak: 0.65, bus: 'near', max: 2, pri: 6 },
    reload_bolt: { gen: reloadBoltSound, n: 1, sr: highSampleRate, peak: 0.8, bus: 'near', max: 2, pri: 6 },
    shell_bounce: {
      gen: shellBounceSound,
      n: 3,
      sr: highSampleRate,
      peak: 0.3,
      bus: 'world',
      max: 4,
      pri: 1,
      ref: 2,
      roll: 1,
    },
    step_concrete: {
      gen: stepConcreteSound,
      n: 4,
      sr: standardSampleRate,
      peak: 0.45,
      bus: 'near',
      max: 3,
      pri: 3,
      boot: 1,
    },
    step_water: {
      gen: stepWaterSound,
      n: 3,
      sr: standardSampleRate,
      peak: 0.5,
      bus: 'near',
      max: 3,
      pri: 3,
      boot: 1,
    },
    step_metal: {
      gen: stepMetalSound,
      n: 3,
      sr: standardSampleRate,
      peak: 0.5,
      bus: 'near',
      max: 3,
      pri: 3,
      boot: 1,
    },
    land: { gen: landingSound, n: 1, sr: standardSampleRate, peak: 0.7, bus: 'near', max: 2, pri: 4 },
    jump: { gen: jumpSound, n: 1, sr: standardSampleRate, peak: 0.35, bus: 'near', max: 2, pri: 3 },
    hurt: { gen: hurtSound, n: 1, sr: standardSampleRate, peak: 0.85, bus: 'dry', max: 2, pri: 8 },
    ear_ring: { gen: earRingSound, n: 1, sr: lowSampleRate, peak: 0.2, bus: 'dry', max: 1, pri: 5 },
    impact_metal: {
      gen: impactMetalSound,
      n: 3,
      sr: highSampleRate,
      peak: 0.7,
      bus: 'world',
      max: 4,
      pri: 4,
      ref: 4,
      roll: 0.7,
    },
    impact_concrete: {
      gen: impactConcreteSound,
      n: 3,
      sr: highSampleRate,
      peak: 0.7,
      bus: 'world',
      max: 4,
      pri: 4,
      ref: 4,
      roll: 0.7,
    },
    impact_wood: {
      gen: impactWoodSound,
      n: 2,
      sr: highSampleRate,
      peak: 0.7,
      bus: 'world',
      max: 3,
      pri: 4,
      ref: 4,
      roll: 0.7,
    },
    impact_water: {
      gen: impactWaterSound,
      n: 2,
      sr: standardSampleRate,
      peak: 0.6,
      bus: 'world',
      max: 3,
      pri: 4,
      ref: 4,
      roll: 0.7,
    },
    impact_enemy: {
      gen: impactEnemySound,
      n: 3,
      sr: highSampleRate,
      peak: 0.75,
      bus: 'world',
      max: 4,
      pri: 5,
      ref: 5,
      roll: 0.6,
    },
    impact_glass: {
      gen: impactGlassSound,
      n: 1,
      sr: highSampleRate,
      peak: 0.6,
      bus: 'world',
      max: 2,
      pri: 4,
      ref: 4,
      roll: 0.7,
    },
    whiz: {
      gen: bulletWhizSound,
      n: 3,
      sr: highSampleRate,
      peak: 0.5,
      bus: 'world',
      max: 3,
      pri: 5,
      ref: 2.5,
      roll: 0.6,
    },
    ricochet: {
      gen: ricochetSound,
      n: 3,
      sr: highSampleRate,
      peak: 0.4,
      bus: 'world',
      max: 2,
      pri: 3,
      ref: 5,
      roll: 0.6,
    },
    gull_fire: {
      gen: gullFireSound,
      n: 2,
      sr: highSampleRate,
      peak: 0.85,
      bus: 'world',
      max: 5,
      pri: 7,
      ref: 7,
      roll: 0.55,
    },
    hound_fire: {
      gen: houndFireSound,
      n: 2,
      sr: highSampleRate,
      peak: 0.95,
      bus: 'world',
      max: 5,
      pri: 7,
      ref: 8,
      roll: 0.5,
    },
    hound_step: {
      gen: houndStepSound,
      n: 3,
      sr: standardSampleRate,
      peak: 0.7,
      bus: 'world',
      max: 4,
      pri: 3,
      ref: 5,
      roll: 0.8,
    },
    gull_die: {
      gen: gullDeathSound,
      n: 1,
      sr: standardSampleRate,
      peak: 0.85,
      bus: 'world',
      max: 3,
      pri: 7,
      ref: 7,
      roll: 0.5,
    },
    hound_die: {
      gen: houndDeathSound,
      n: 1,
      sr: standardSampleRate,
      peak: 0.9,
      bus: 'world',
      max: 3,
      pri: 7,
      ref: 7,
      roll: 0.5,
    },
    telegraph: {
      gen: attackTelegraphSound,
      n: 2,
      sr: standardSampleRate,
      peak: 0.42,
      bus: 'world',
      max: 4,
      pri: 6,
      ref: 6,
      roll: 0.6,
    },
    alert: {
      gen: enemyAlertSound,
      n: 2,
      sr: standardSampleRate,
      peak: 0.5,
      bus: 'world',
      max: 3,
      pri: 6,
      ref: 8,
      roll: 0.5,
    },
    explosion: {
      gen: explosionSound,
      n: 2,
      sr: highSampleRate,
      peak: 0.97,
      bus: 'world',
      max: 3,
      pri: 10,
      ref: 12,
      roll: 0.5,
    },
    relay_cut: {
      gen: relayCutSound,
      n: 1,
      sr: standardSampleRate,
      peak: 0.75,
      bus: 'world',
      max: 2,
      pri: 8,
      ref: 6,
      roll: 0.5,
    },
    thunder: { gen: thunderSound, n: 2, sr: lowSampleRate, peak: 0.8, bus: 'dry', max: 2, pri: 6 },
    foghorn: { gen: foghornSound, n: 1, sr: lowSampleRate, peak: 0.5, bus: 'world', max: 1, pri: 2 },
    gull_cry: { gen: gullCrySound, n: 2, sr: lowSampleRate, peak: 0.4, bus: 'world', max: 2, pri: 1 },
    halyard: { gen: halyardSound, n: 2, sr: standardSampleRate, peak: 0.3, bus: 'world', max: 2, pri: 1 },
    container_bang: { gen: containerBangSound, n: 1, sr: lowSampleRate, peak: 0.6, bus: 'world', max: 1, pri: 2 },
    ui_click: { gen: uiClickSound, n: 1, sr: highSampleRate, peak: 0.3, bus: 'dry', max: 2, pri: 9 },
    ui_hover: { gen: uiHoverSound, n: 1, sr: highSampleRate, peak: 0.12, bus: 'dry', max: 2, pri: 9 },
    objective: { gen: objectiveDoneSound, n: 1, sr: standardSampleRate, peak: 0.6, bus: 'music', max: 1, pri: 9 },
    objective_all: {
      gen: allObjectivesDoneSound,
      n: 1,
      sr: standardSampleRate,
      peak: 0.65,
      bus: 'music',
      max: 1,
      pri: 9,
    },
    complete: { gen: extractionCompleteSound, n: 1, sr: standardSampleRate, peak: 0.7, bus: 'music', max: 1, pri: 9 },
    death: { gen: playerDeathSound, n: 1, sr: standardSampleRate, peak: 0.75, bus: 'music', max: 1, pri: 9 },
    gull_rotor: { gen: gullRotorLoopSound, n: 1, sr: standardSampleRate, peak: 0.6, loop: 1, ref: 5, roll: 0.9 },
    hound_servo: { gen: houndServoLoopSound, n: 1, sr: standardSampleRate, peak: 0.42, loop: 1, ref: 4, roll: 1 },
    relay_hum: { gen: relayHumLoopSound, n: 1, sr: standardSampleRate, peak: 0.4, loop: 1, ref: 2.5, roll: 1.4 },
    rain: { gen: rainLoopSound, n: 1, sr: standardSampleRate, peak: 0.5, loop: 1 },
    rain_interior: { gen: rainInteriorLoopSound, n: 1, sr: standardSampleRate, peak: 0.7, loop: 1 },
    wind: { gen: windLoopSound, n: 1, sr: lowSampleRate, peak: 0.5, loop: 1 },
    sea: { gen: seaLoopSound, n: 1, sr: lowSampleRate, peak: 0.5, loop: 1, ref: 10, roll: 0.6 },
    music_drone: { gen: musicDroneLoop, n: 1, sr: musicLoopTiming.sr, peak: 0.5, loop: 1, music: 1 },
    music_ost: { gen: musicOstLoop, n: 1, sr: musicLoopTiming.sr, peak: 0.45, loop: 1, music: 1 },
    music_perc: { gen: musicPercussionLoop, n: 1, sr: musicLoopTiming.sr, peak: 0.7, loop: 1, music: 1 },
    music_brass: { gen: musicBrassLoop, n: 1, sr: musicLoopTiming.sr, peak: 0.45, loop: 1, music: 1 },
    music_motif: { gen: musicMotifLoop, n: 1, sr: musicLoopTiming.sr, peak: 0.45, loop: 1, music: 1 },
    ir_outdoor: { gen: outdoorImpulseResponse, n: 1, sr: highSampleRate, peak: 0.9, ir: 1 },
    ir_shed: { gen: shedImpulseResponse, n: 1, sr: highSampleRate, peak: 0.9, ir: 1 },
  },
  defaultSoundAliases = {
    step: 'step_concrete',
    impact: 'impact_concrete',
    hurt: 'hurt',
    objective_done: 'objective',
    extraction: 'complete',
    enemy_alert: 'alert',
  },
  isGeneratorObject = (candidate) => candidate && typeof candidate.next == 'function';
function normalizeRenderedSound(bankEntry, rendered, sampleRate) {
  let channels = Array.isArray(rendered) ? rendered : [rendered];
  if (!bankEntry.loop)
    for (let channel of channels)
      fadeBufferEnds(channel, sampleRate, bankEntry.ir ? 0 : 3e-4, bankEntry.ir ? 0.05 : 0.012);
  let peak = 0;
  for (let channel of channels) peak = Math.max(peak, bufferPeakLevel(channel));
  let scaleFactor = peak > 0 ? bankEntry.peak / peak : 1;
  for (let channel of channels) scaleBuffer(channel, scaleFactor);
  return { sr: sampleRate, ch: channels, loop: !!bankEntry.loop };
}
function renderSoundSample(soundName, variantSeed = 0, sampleRateOverride) {
  let entry = soundBank[soundName];
  if (!entry) return null;
  let sampleRate = sampleRateOverride || entry.sr,
    variant = variantSeed % entry.n,
    rendered = entry.gen(sampleRate, createAudioRandom(audioStringHash(soundName) + variant * 7919), variant);
  if (isGeneratorObject(rendered)) {
    let stepResult;
    do stepResult = rendered.next();
    while (!stepResult.done);
    rendered = stepResult.value;
  }
  return normalizeRenderedSound(entry, rendered, sampleRate);
}
function createIncrementalSoundRenderer(soundName, variantSeed = 0, sampleRateOverride) {
  let entry = soundBank[soundName];
  if (!entry) return null;
  let sampleRate = sampleRateOverride || entry.sr,
    variant = variantSeed % entry.n,
    rendered = entry.gen(sampleRate, createAudioRandom(audioStringHash(soundName) + variant * 7919), variant),
    normalized = null;
  return {
    step() {
      if (normalized) return normalized;
      if (isGeneratorObject(rendered)) {
        let stepResult = rendered.next();
        if (!stepResult.done) return null;
        rendered = stepResult.value;
      }
      return (normalized = normalizeRenderedSound(entry, rendered, sampleRate));
    },
  };
}
var audioClamp = (value, min, max) => Math.min(max, Math.max(min, value)),
  audioSmoothstep = (edge0, edge1, x) => {
    let blendFactor = audioClamp((x - edge0) / (edge1 - edge0), 0, 1);
    return blendFactor * blendFactor * (3 - 2 * blendFactor);
  },
  impactSoundBySurface = {
    metal: 'impact_metal',
    concrete: 'impact_concrete',
    wood: 'impact_wood',
    water: 'impact_water',
    glass: 'impact_glass',
    dirt: 'impact_concrete',
    rubber: 'impact_wood',
  },
  stepSoundBySurface = {
    metal: 'step_metal',
    water: 'step_water',
    concrete: 'step_concrete',
    wood: 'step_concrete',
    dirt: 'step_concrete',
    glass: 'step_concrete',
    rubber: 'step_concrete',
  },
  deferredOneShotSounds = new Set([
    'thunder',
    'foghorn',
    'objective',
    'objective_all',
    'complete',
    'death',
    'explosion',
    'rifle_tail_in',
    'gull_die',
    'hound_die',
    'relay_cut',
    'container_bang',
    'ear_ring',
  ]),
  prioritySynthesisOrder = [
    'ir_outdoor',
    'ir_shed',
    'rain',
    'whiz',
    'reload_magout',
    'reload_magin',
    'reload_bolt',
    'shell_bounce',
    'impact_concrete',
    'impact_metal',
    'land',
    'jump',
    'hurt',
    'music_drone',
    'wind',
    'music_motif',
    'impact_enemy',
    'impact_wood',
    'impact_water',
    'impact_glass',
    'ricochet',
    'gull_rotor',
    'hound_servo',
    'alert',
    'telegraph',
    'gull_fire',
    'hound_fire',
    'hound_step',
    'ui_click',
    'ui_hover',
    'sea',
    'rain_interior',
    'relay_hum',
    'gull_die',
    'hound_die',
    'explosion',
    'ear_ring',
    'death',
    'music_ost',
    'music_perc',
    'music_brass',
    'relay_cut',
    'objective',
    'thunder',
    'objective_all',
    'complete',
    'gull_cry',
    'halyard',
    'foghorn',
    'container_bang',
  ],
  musicStemNames = ['music_drone', 'music_ost', 'music_perc', 'music_brass', 'music_motif'];
function createSilentAudio() {
  let noop = () => {},
    silentVoice = { setPos: noop, setGain: noop, setPitch: noop, stop: noop };
  return {
    silent: true,
    update: noop,
    resume: noop,
    play: noop,
    loop: () => silentVoice,
    setIntensity: noop,
    setInterior: noop,
    setVolume: noop,
    setPaused: noop,
    debug: () => ({ state: 'none' }),
    names: Object.keys(soundBank),
    ready: Promise.resolve(),
  };
}
export async function createAudio(game) {
  let audioContextConstructor = typeof window < 'u' && (window.AudioContext || window.webkitAudioContext),
    audioContext = null;
  try {
    if (audioContextConstructor) {
      audioContext = new audioContextConstructor({ latencyHint: 'interactive' });
    }
  } catch {
    audioContext = null;
  }
  return audioContext
    ? createAudioEngine(game, audioContext, null)
    : (console.warn('[audio] WebAudio unavailable \u2014 running silent'), createSilentAudio());
}
function createAudioEngine(game, context, presetBuffers) {
  let events = game.events,
    random = Math.random,
    isRunning = () => (presetBuffers ? true : context.state === 'running'),
    buffers = presetBuffers ? presetBuffers.bufs : new Map(),
    readyCallbacks = new Map(),
    synthesisMs = 0,
    bufferCount = 0,
    bootMs = 0;
  function registerBuffer(bufferKey, normalized) {
    let audioBuffer = context.createBuffer(normalized.ch.length, normalized.ch[0].length, normalized.sr);
    for (let i = 0; i < normalized.ch.length; i++) audioBuffer.getChannelData(i).set(normalized.ch[i]);
    buffers.set(bufferKey, audioBuffer);
    bufferCount++;
    let callbacks = readyCallbacks.get(bufferKey);
    if (callbacks) {
      readyCallbacks.delete(bufferKey);
      for (let callback of callbacks)
        try {
          callback(audioBuffer);
        } catch (error) {
          console.error('[audio] ready callback', error);
        }
    }
    return audioBuffer;
  }
  let sampleRateFor = (soundName) => (soundBank[soundName].ir ? context.sampleRate : undefined);
  function renderAndRegister(soundName, variant) {
    let startTime = performance.now(),
      normalized = registerBuffer(
        soundName + '#' + variant,
        renderSoundSample(soundName, variant, sampleRateFor(soundName)),
      );
    return ((synthesisMs += performance.now() - startTime), normalized);
  }
  let synthesisQueue = [],
    seenNames = new Set();
  for (let soundName of [...prioritySynthesisOrder, ...Object.keys(soundBank)]) {
    let entry = soundBank[soundName];
    if (!(!entry || seenNames.has(soundName))) {
      seenNames.add(soundName);
      for (let i = 0; i < entry.n; i++)
        buffers.has(soundName + '#' + i) ||
          (entry.boot
            ? renderAndRegister(soundName, i)
            : synthesisQueue.push({ name: soundName, v: i, k: soundName + '#' + i, steps: null }));
    }
  }
  bootMs = synthesisMs;
  let resolveReady,
    readyPromise = new Promise((resolve) => {
      resolveReady = resolve;
    });
  function synthesizePending() {
    let startTime = performance.now();
    for (; synthesisQueue.length; ) {
      let queued = synthesisQueue[0];
      if (buffers.has(queued.k)) {
        synthesisQueue.shift();
        continue;
      }
      queued.steps ||
        (queued.steps = createIncrementalSoundRenderer(queued.name, queued.v, sampleRateFor(queued.name)));
      let normalized = null;
      try {
        normalized = queued.steps.step();
      } catch (error) {
        console.error('[audio] synthesis failed for ' + queued.k, error);
        synthesisQueue.shift();
        continue;
      }
      if (
        (normalized && (registerBuffer(queued.k, normalized), synthesisQueue.shift(), maybeStartMusic(queued.name)),
        performance.now() - startTime > 6)
      )
        break;
    }
    synthesisMs += performance.now() - startTime;
    if (synthesisQueue.length) {
      setTimeout(synthesizePending, 12);
    } else {
      resolveReady();
    }
  }
  if (presetBuffers) {
    resolveReady();
  } else {
    setTimeout(synthesizePending, 120);
  }
  function whenBufferReady(soundName, variant, callback) {
    let bufferKey = soundName + '#' + variant,
      existing = buffers.get(bufferKey);
    if (existing) {
      callback(existing);
      return;
    }
    readyCallbacks.has(bufferKey) || readyCallbacks.set(bufferKey, []);
    readyCallbacks.get(bufferKey).push(callback);
    let queueIndex = synthesisQueue.findIndex((queued) => queued.k === bufferKey);
    if (queueIndex > 0 && !synthesisQueue[queueIndex].steps) {
      let [queued] = synthesisQueue.splice(queueIndex, 1);
      synthesisQueue.splice(synthesisQueue[0] && synthesisQueue[0].steps ? 1 : 0, 0, queued);
    }
  }
  let createGainNode = (level) => {
      let gainNode = context.createGain();
      return ((gainNode.gain.value = level), gainNode);
    },
    masterGain = createGainNode(1),
    compressor = context.createDynamicsCompressor(),
    compressorTrim = createGainNode(0.45),
    waveshaper = context.createWaveShaper(),
    outputGain = createGainNode(0.9);
  compressor.threshold.value = -10;
  compressor.knee.value = 6;
  compressor.ratio.value = 6;
  compressor.attack.value = 0.002;
  compressor.release.value = 0.14;
  {
    let shaperCurve = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) {
      let inputSample = ((i / 2048) * 2 - 1) * 2,
        absValue = Math.abs(inputSample);
      shaperCurve[i] =
        Math.sign(inputSample) * (absValue <= 0.6 ? absValue : 0.6 + 0.4 * Math.tanh((absValue - 0.6) / 0.4));
    }
    waveshaper.curve = shaperCurve;
    try {
      waveshaper.oversample = '2x';
    } catch {}
  }
  masterGain.connect(compressor);
  compressor.connect(compressorTrim);
  compressorTrim.connect(waveshaper);
  waveshaper.connect(outputGain);
  outputGain.connect(context.destination);
  let lowpassFilter = context.createBiquadFilter();
  lowpassFilter.type = 'lowpass';
  lowpassFilter.frequency.value = 2e4;
  lowpassFilter.Q.value = 0.5;
  let lowpassGain = createGainNode(1);
  lowpassFilter.connect(lowpassGain);
  lowpassGain.connect(masterGain);
  let busGains = {
    world: createGainNode(1),
    near: createGainNode(0.95),
    amb: createGainNode(0.55),
    dry: createGainNode(1),
    music: createGainNode(0.62),
  };
  busGains.world.connect(lowpassFilter);
  busGains.near.connect(lowpassFilter);
  busGains.amb.connect(lowpassFilter);
  busGains.dry.connect(masterGain);
  let musicDuckGain = createGainNode(1);
  busGains.music.connect(musicDuckGain);
  musicDuckGain.connect(masterGain);
  let reverbSend = createGainNode(1),
    outdoorReverbSend = createGainNode(1),
    shedReverbSend = createGainNode(0),
    outdoorConvolver = context.createConvolver(),
    shedConvolver = context.createConvolver(),
    outdoorReturn = createGainNode(0.75),
    shedReturn = createGainNode(0.95),
    worldReverbSend = createGainNode(0.9),
    nearReverbSend = createGainNode(0.32),
    musicReverbSend = createGainNode(0.2);
  busGains.world.connect(worldReverbSend);
  worldReverbSend.connect(reverbSend);
  busGains.near.connect(nearReverbSend);
  nearReverbSend.connect(reverbSend);
  reverbSend.connect(outdoorReverbSend);
  reverbSend.connect(shedReverbSend);
  outdoorReverbSend.connect(outdoorConvolver);
  shedReverbSend.connect(shedConvolver);
  outdoorConvolver.connect(outdoorReturn);
  shedConvolver.connect(shedReturn);
  outdoorReturn.connect(lowpassFilter);
  shedReturn.connect(lowpassFilter);
  busGains.music.connect(musicReverbSend);
  musicReverbSend.connect(shedConvolver);
  whenBufferReady('ir_outdoor', 0, (buffer) => {
    outdoorConvolver.buffer = buffer;
  });
  whenBufferReady('ir_shed', 0, (buffer) => {
    shedConvolver.buffer = buffer;
  });
  function setPannerPosition(panner, x, y, z) {
    if (panner.positionX) {
      panner.positionX.value = x;
      panner.positionY.value = y;
      panner.positionZ.value = z;
    } else {
      panner.setPosition(x, y, z);
    }
  }
  function createPanner(useHrtf) {
    let panner = context.createPanner();
    return (
      (panner.panningModel = useHrtf ? 'HRTF' : 'equalpower'),
      (panner.distanceModel = 'inverse'),
      (panner.refDistance = 3),
      (panner.rolloffFactor = 0.6),
      (panner.maxDistance = 400),
      (panner.coneInnerAngle = 360),
      panner
    );
  }
  let voicePools = { world: [], near: [], dry: [], music: [] };
  function createVoice(busName, withPanner) {
    let voice = { g: createGainNode(0), pan: null, src: null, end: 0, start: 0, name: '', pri: 0 };
    if (withPanner) {
      voice.pan = createPanner(false);
      voice.g.connect(voice.pan);
      voice.pan.connect(busGains[busName]);
    } else {
      voice.g.connect(busGains[busName]);
    }
    voicePools[busName].push(voice);
  }
  for (let i = 0; i < 22; i++) createVoice('world', true);
  for (let i = 0; i < 12; i++) createVoice('near', false);
  for (let i = 0; i < 8; i++) createVoice('dry', false);
  for (let i = 0; i < 3; i++) createVoice('music', false);
  let listenerPosition = { x: 0, y: 1.7, z: 0 },
    resumed = false,
    isPaused = false,
    masterVolume = 0.9,
    gameState = (game.game && game.game.state) || 'title',
    interiorTarget = 0,
    interiorAmount = 0,
    manualIntensity = 0,
    combatIntensity = 0,
    smoothedIntensity = 0,
    muffleAmount = 0,
    musicDuck = 1,
    lowpassFade = 1,
    ambienceFade = 0,
    lastShotTime = -9,
    lastTailTime = -9,
    shotVariant = 0,
    pistolShotVariant = 0,
    lastImpactTime = -9,
    lastRicochetTime = -9,
    lastEarRingTime = -9,
    lastShellBounceTime = -9,
    lastAlertTime = -9,
    lastStingerTime = -9,
    lastWhizTime = -9,
    variantCounters = {},
    engineApi = { autoIntensity: true };
  function findReusableVoice(voices, soundName, entry, now) {
    let finishedVoice = null,
      sameNameCount = 0,
      oldestSameName = null,
      lowestPriorityVoice = null;
    for (let i = 0; i < voices.length; i++) {
      let voice = voices[i];
      if (voice.end <= now) {
        finishedVoice || (finishedVoice = voice);
        continue;
      }
      if (voice.name === soundName) {
        sameNameCount++;
        if (!oldestSameName || voice.start < oldestSameName.start) {
          oldestSameName = voice;
        }
      }
      if (
        !lowestPriorityVoice ||
        voice.pri < lowestPriorityVoice.pri ||
        (voice.pri === lowestPriorityVoice.pri && voice.start < lowestPriorityVoice.start)
      ) {
        lowestPriorityVoice = voice;
      }
    }
    return sameNameCount >= (entry.max || 4)
      ? oldestSameName
      : finishedVoice || (lowestPriorityVoice && lowestPriorityVoice.pri <= entry.pri ? lowestPriorityVoice : null);
  }
  function playSound(soundName, options) {
    options = options || {};
    soundName = defaultSoundAliases[soundName] || soundName;
    if (options.surface) {
      if (soundName === 'impact_concrete') {
        soundName = impactSoundBySurface[options.surface] || soundName;
      } else if (soundName === 'step_concrete') {
        soundName = stepSoundBySurface[options.surface] || soundName;
      }
    }
    let entry = soundBank[soundName];
    if (!entry || entry.loop || entry.ir || !isRunning()) return false;
    let variant = options.variant;
    if (variant == null) {
      variant = variantCounters[soundName] =
        ((variantCounters[soundName] || 0) + 1 + (entry.n > 2 && random() < 0.3 ? 1 : 0)) % entry.n;
    } else {
      variant %= entry.n;
    }
    let buffer = buffers.get(soundName + '#' + variant);
    if (!buffer) {
      if (deferredOneShotSounds.has(soundName)) {
        let waitStartedAt = context.currentTime;
        return (
          whenBufferReady(soundName, variant, () => {
            if (context.currentTime - waitStartedAt < 2.5) {
              playSound(soundName, Object.assign({}, options, { variant: variant }));
            }
          }),
          false
        );
      }
      buffer = renderAndRegister(soundName, variant);
    }
    let now = context.currentTime,
      position = options.pos,
      isWorld = !!position && entry.bus === 'world',
      voicePool = isWorld ? voicePools.world : voicePools[entry.bus === 'world' ? 'near' : entry.bus],
      voice = findReusableVoice(voicePool, soundName, entry, now);
    if (!voice) return false;
    let startTime = now + (options.delay || 0),
      voiceGain = voice.g.gain;
    if ((voiceGain.cancelScheduledValues(now), voice.end > now && voice.src)) {
      voiceGain.setTargetAtTime(0, now, 0.004);
      try {
        voice.src.stop(now + 0.025);
      } catch {}
      startTime = Math.max(startTime, now + 0.025);
    }
    let jitter = options.jitter != null ? options.jitter : 0.035,
      playbackRate = audioClamp((options.pitch || 1) * (1 + (random() * 2 - 1) * jitter), 0.25, 4);
    if (
      (voiceGain.setValueAtTime((options.gain != null ? options.gain : 1) * (1 - random() * 0.08), startTime), isWorld)
    ) {
      let sourcePosition = Array.isArray(position) ? { x: position[0], y: position[1], z: position[2] } : position;
      setPannerPosition(voice.pan, sourcePosition.x || 0, sourcePosition.y || 0, sourcePosition.z || 0);
      voice.pan.refDistance = options.ref || entry.ref || 3;
      voice.pan.rolloffFactor = options.roll != null ? options.roll : entry.roll != null ? entry.roll : 0.6;
    }
    let source = context.createBufferSource();
    return (
      (source.buffer = buffer),
      (source.playbackRate.value = playbackRate),
      source.connect(voice.g),
      (source.onended = () => {
        try {
          source.disconnect();
        } catch {}
      }),
      source.start(startTime),
      (voice.src = source),
      (voice.start = startTime),
      (voice.end = startTime + buffer.duration / playbackRate + 0.03),
      (voice.name = soundName),
      (voice.pri = entry.pri || 0),
      true
    );
  }
  let activeLoops = new Set(),
    spatialLoops = new Set(),
    noop = () => {},
    trackingStarted = false,
    silentLoop = { setPos: noop, setGain: noop, setPitch: noop, stop: noop, alive: false };
  function createLoop(soundName, options) {
    options = options || {};
    let entry = soundBank[soundName];
    if (!entry || !entry.loop) return silentLoop;
    let isMech = (soundName === 'gull_rotor' || soundName === 'hound_servo') && !options._auto;
    if (isMech && !options.hrtf) {
      options = Object.assign({ hrtf: true }, options);
    }
    let voice = {
        name: soundName,
        alive: true,
        vT: 1,
        vC: 1,
        px: 0,
        py: 0,
        pz: 0,
        gT: options.gain != null ? options.gain : 1,
        gC: 0,
        pT: options.pitch || 1,
        pC: options.pitch || 1,
        src: null,
        g: createGainNode(0),
        pan: null,
        rate: options.fade || 6,
      },
      outputNode = voice.g;
    if (
      (options.pos &&
        ((voice.pan = createPanner(!!options.hrtf)),
        (voice.pan.refDistance = options.ref || entry.ref || 3),
        (voice.pan.rolloffFactor = options.roll != null ? options.roll : entry.roll != null ? entry.roll : 0.6),
        voice.g.connect(voice.pan),
        (outputNode = voice.pan)),
      outputNode.connect(busGains[options.bus || (options.pos ? 'world' : entry.music ? 'music' : 'amb')]),
      (voice.setPos = (position) => {
        if (voice.pan && position) {
          if (Array.isArray(position)) {
            voice.px = position[0];
            voice.py = position[1];
            voice.pz = position[2];
          } else {
            voice.px = position.x || 0;
            voice.py = position.y || 0;
            voice.pz = position.z || 0;
          }
          if (Number.isFinite(voice.px + voice.py + voice.pz)) {
            setPannerPosition(voice.pan, voice.px, voice.py, voice.pz);
          }
        }
      }),
      (voice.setGain = (gain) => {
        voice.gT = Math.max(0, +gain || 0);
      }),
      (voice.setPitch = (pitch) => {
        voice.pT = audioClamp(+pitch || 1, 0.25, 4);
      }),
      (voice.stop = (requestedFade) => {
        if (!voice.alive) return;
        voice.alive = false;
        activeLoops.delete(voice);
        spatialLoops.delete(voice);
        let fadeDuration = requestedFade ?? 0.18,
          now = context.currentTime;
        try {
          voice.g.gain.setValueAtTime(voice.gC, now);
          voice.g.gain.linearRampToValueAtTime(0, now + fadeDuration);
          if (voice.src) {
            voice.src.stop(now + fadeDuration + 0.03);
          }
        } catch {}
        setTimeout(
          () => {
            try {
              if (voice.src) {
                voice.src.disconnect();
              }
              voice.g.disconnect();
              if (voice.pan) {
                voice.pan.disconnect();
              }
            } catch {}
          },
          (fadeDuration + 0.3) * 1e3,
        );
      }),
      options.pos && voice.setPos(options.pos),
      whenBufferReady(soundName, 0, (buffer) => {
        if (!voice.alive) return;
        let source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.playbackRate.value = voice.pC;
        source.connect(voice.g);
        source.start(0, options.offset != null ? options.offset : random() * buffer.duration);
        voice.src = source;
      }),
      activeLoops.add(voice),
      isMech && (spatialLoops.add(voice), !trackingStarted))
    ) {
      trackingStarted = true;
      for (let enemy of [...trackedEnemies.keys()]) untrackEnemy(enemy);
    }
    return voice;
  }
  let musicState = { on: false, layers: {} };
  function startMusic() {
    if (musicState.on || !isRunning()) return;
    for (let stemName of musicStemNames) if (!buffers.has(stemName + '#0')) return;
    let startTime = context.currentTime + 0.08;
    for (let stemName of musicStemNames) {
      let stemGain = createGainNode(0),
        source = context.createBufferSource();
      source.buffer = buffers.get(stemName + '#0');
      source.loop = true;
      source.connect(stemGain);
      stemGain.connect(busGains.music);
      source.start(startTime);
      musicState.layers[stemName] = { g: stemGain, s: source, c: 0 };
    }
    musicState.on = true;
    musicState.t0 = startTime;
  }
  function musicLevels(intensity) {
    return gameState === 'title'
      ? [0.85, 0, 0, 0, 0.9]
      : gameState === 'intro'
        ? [0.8, 0, 0, 0, 0.6]
        : gameState === 'dead'
          ? [0.75, 0, 0, 0, 0]
          : gameState === 'complete'
            ? [0.6, 0, 0, 0, 0.7]
            : [
                0.6 + 0.3 * intensity,
                audioSmoothstep(0.05, 0.5, intensity) * 0.85,
                audioSmoothstep(0.4, 0.8, intensity) * 0.95,
                audioSmoothstep(0.62, 1, intensity) * 0.8,
                0,
              ];
  }
  function maybeStartMusic(soundName) {
    if (soundBank[soundName].music) {
      startMusic();
    }
  }
  let ambienceLoops = {
      rain: createLoop('rain', { gain: 0, fade: 2 }),
      rainIn: createLoop('rain_interior', { gain: 0, fade: 2 }),
      wind: createLoop('wind', { gain: 0, fade: 2 }),
      sea: createLoop('sea', { gain: 0, pos: [33, -1, 0], fade: 2, bus: 'amb' }),
    },
    windLevel = 0.4,
    windTarget = 0.4,
    gustTimer = 2,
    ambientTimers = {
      fog: 14 + random() * 14,
      gull: 5 + random() * 8,
      hal: 4 + random() * 6,
      bang: 20 + random() * 25,
    };
  function updateAmbientSounds(dt, volumeScale) {
    let interiorAttenuation = 1 - 0.7 * interiorAmount;
    if ((ambientTimers.fog -= dt) <= 0) {
      ambientTimers.fog = 40 + random() * 30;
      let positionZ = listenerPosition.z + (random() * 2 - 1) * 250;
      playSound('foghorn', {
        pos: [listenerPosition.x + 320, 8, positionZ],
        ref: 400,
        gain: 0.34 * volumeScale * interiorAttenuation,
        pitch: random() < 0.3 ? 0.89 : 1,
        jitter: 0.01,
      });
    }
    if ((ambientTimers.gull -= dt) <= 0) {
      ambientTimers.gull = 9 + random() * 16;
      let angle = random() * 6.283,
        distance = 35 + random() * 50;
      playSound('gull_cry', {
        pos: [
          listenerPosition.x + Math.cos(angle) * distance,
          14 + random() * 18,
          listenerPosition.z + Math.sin(angle) * distance,
        ],
        ref: distance,
        roll: 1,
        gain: (0.16 + random() * 0.16) * volumeScale * interiorAttenuation,
        jitter: 0.1,
      });
    }
    if (
      ((ambientTimers.hal -= dt) <= 0 &&
        ((ambientTimers.hal = 6 + random() * 11),
        playSound('halyard', {
          pos: [29 + random() * 8, 3 + random() * 6, -8 + random() * 32],
          ref: 16,
          roll: 0.5,
          gain: (0.3 + random() * 0.3) * volumeScale * interiorAttenuation,
          jitter: 0.08,
        })),
      (ambientTimers.bang -= dt) <= 0)
    ) {
      ambientTimers.bang = 28 + random() * 34;
      let angle = 1.6 + random() * 3.2;
      playSound('container_bang', {
        pos: [listenerPosition.x + Math.cos(angle) * 150, 4, listenerPosition.z + Math.sin(angle) * 150],
        ref: 150,
        gain: (0.2 + random() * 0.16) * volumeScale * interiorAttenuation,
        jitter: 0.12,
      });
    }
  }
  let trackedEnemies = new Map(),
    enemyScanTimer = 0;
  function trackEnemy(enemy) {
    !enemy ||
      trackingStarted ||
      trackedEnemies.has(enemy) ||
      enemy.alive === false ||
      trackedEnemies.set(enemy, {
        h: null,
        type: enemy.type === 'hound' ? 'hound' : 'gull',
        lx: enemy.pos ? enemy.pos.x : 0,
        ly: enemy.pos ? enemy.pos.y : 0,
        lz: enemy.pos ? enemy.pos.z : 0,
        sp: 0,
        d: 1e9,
        tune: 0.96 + random() * 0.1,
      });
  }
  function untrackEnemy(enemy) {
    let tracking = trackedEnemies.get(enemy);
    if (tracking) {
      if (tracking.h) {
        tracking.h.stop(0.12);
      }
      trackedEnemies.delete(enemy);
    }
  }
  let nearbyTracked = [];
  function updateMechSounds(dt) {
    if (((enemyScanTimer -= dt), enemyScanTimer <= 0 && trackingStarted)) {
      enemyScanTimer = 0.25;
      nearbyTracked.length = 0;
      for (let loop of spatialLoops) {
        loop.d = Math.hypot(loop.px - listenerPosition.x, loop.py - listenerPosition.y, loop.pz - listenerPosition.z);
        nearbyTracked.push(loop);
      }
      nearbyTracked.sort((left, right) => left.d - right.d);
      for (let i = 0; i < nearbyTracked.length; i++) nearbyTracked[i].vT = i < 6 && nearbyTracked[i].d < 90 ? 1 : 0;
    }
    if (enemyScanTimer <= 0) {
      enemyScanTimer = 0.25;
      let enemyList = game.enemies && game.enemies.list;
      if (Array.isArray(enemyList))
        for (let i = 0; i < enemyList.length; i++) {
          let enemy = enemyList[i];
          if (enemy && enemy.alive !== false && !trackedEnemies.has(enemy)) {
            trackEnemy(enemy);
          }
        }
      nearbyTracked.length = 0;
      for (let [enemy, tracking] of trackedEnemies) {
        if (enemy.alive === false || (Array.isArray(enemyList) && enemyList.indexOf(enemy) < 0)) {
          untrackEnemy(enemy);
          continue;
        }
        let position = enemy.pos;
        if (position) {
          tracking.d = Math.hypot(
            position.x - listenerPosition.x,
            position.y - listenerPosition.y,
            position.z - listenerPosition.z,
          );
          nearbyTracked.push(tracking);
        }
      }
      nearbyTracked.sort((left, right) => left.d - right.d);
      for (let i = 0; i < nearbyTracked.length; i++) {
        let tracking = nearbyTracked[i],
          isNearby = i < 6 && tracking.d < 90;
        if (isNearby && !tracking.h) {
          tracking.h = createLoop(tracking.type === 'gull' ? 'gull_rotor' : 'hound_servo', {
            pos: [tracking.lx, tracking.ly, tracking.lz],
            gain: 0,
            hrtf: true,
            fade: 5,
            _auto: true,
          });
        } else if (!isNearby && tracking.h) {
          tracking.h.stop(0.25);
          tracking.h = null;
        }
      }
    }
    for (let [enemy, tracking] of trackedEnemies) {
      let position = enemy.pos;
      if (position) {
        if (dt > 0) {
          let measuredSpeed =
            Math.hypot(position.x - tracking.lx, position.y - tracking.ly, position.z - tracking.lz) / dt;
          tracking.sp += (Math.min(measuredSpeed, 30) - tracking.sp) * Math.min(1, dt * 5);
        }
        if (((tracking.lx = position.x), (tracking.ly = position.y), (tracking.lz = position.z), !!tracking.h))
          if ((tracking.h.setPos(position), tracking.type === 'gull')) {
            tracking.h.setGain(1);
            tracking.h.setPitch(tracking.tune * (0.94 + 0.3 * audioClamp(tracking.sp / 10, 0, 1)));
          } else {
            let speedFactor = audioClamp(tracking.sp / 3, 0, 1);
            tracking.h.setGain(0.3 + 0.5 * speedFactor);
            tracking.h.setPitch(tracking.tune * (0.88 + 0.3 * speedFactor));
          }
      }
    }
  }
  let relayLoops = [];
  function spawnRelayHums() {
    for (let relay of relayLoops) relay.h.stop(0.2);
    relayLoops = [];
    let objectives = game.level && game.level.objectives;
    if (Array.isArray(objectives)) {
      objectives.forEach((objective, index) => {
        if (objective && objective.pos) {
          relayLoops.push({
            id: objective.id,
            index: index,
            pos: { x: objective.pos.x, y: (objective.pos.y || 0) + 1.2, z: objective.pos.z },
            h: createLoop('relay_hum', {
              pos: [objective.pos.x, (objective.pos.y || 0) + 1.2, objective.pos.z],
              gain: 0.9,
            }),
          });
        }
      });
    }
  }
  function handleRelayCut(payload) {
    payload = payload || {};
    let relayIndex = relayLoops.findIndex((relay) => payload.id != null && relay.id === payload.id);
    if (
      (relayIndex < 0 &&
        payload.index != null &&
        (relayIndex = relayLoops.findIndex((relay) => relay.index === payload.index)),
      relayIndex >= 0)
    ) {
      let relay = relayLoops[relayIndex];
      relay.h.stop(0.08);
      relayLoops.splice(relayIndex, 1);
      playSound('relay_cut', { pos: relay.pos, gain: 1 });
    } else playSound('relay_cut', { gain: 0.8 });
  }
  let asPosition = (candidate) => (candidate && typeof candidate.x == 'number' ? candidate : null);
  function playRifleTails(gain) {
    let interior = interiorAmount;
    if (interior < 0.95) {
      playSound('rifle_tail_out', { gain: gain * (1 - interior), jitter: 0.03 });
    }
    if (interior > 0.05) {
      playSound('rifle_tail_in', { gain: gain * interior, jitter: 0.03 });
    }
    lastTailTime = context.currentTime;
  }
  let onGameEvent = (eventName, handler) => {
    if (events && events.on) {
      events.on(eventName, (payload) => {
        try {
          handler(payload || {});
        } catch (error) {
          console.error('[audio] ' + eventName, error);
        }
      });
    }
  };
  onGameEvent('weapon:fire', (payload) => {
    if (payload.weapon === 'pistol') {
      pistolShotVariant = (pistolShotVariant + 1) & 3;
      playSound('pistol_shot', { variant: pistolShotVariant, gain: 0.95, jitter: 0.015 });
      lastShotTime = context.currentTime;
      musicDuck = Math.min(musicDuck, 0.65);
      if (combatIntensity > 0.3) combatIntensity = Math.min(1, combatIntensity + 0.012);
      return;
    }
    shotVariant = (shotVariant + 1) & 3;
    playSound('rifle_shot', { variant: shotVariant, gain: 1, jitter: 0.012 });
    let now = context.currentTime;
    lastShotTime = now;
    if (now - lastTailTime > 0.28) {
      playRifleTails(1);
    }
    musicDuck = Math.min(musicDuck, 0.55);
    if (combatIntensity > 0.3) {
      combatIntensity = Math.min(1, combatIntensity + 0.015);
    }
  });
  onGameEvent('weapon:dry', () => playSound('rifle_dry', { gain: 0.9 }));
  onGameEvent('weapon:reload', (payload) => {
    if (payload.phase === 'magout') {
      playSound('reload_magout');
    } else if (payload.phase === 'magin') {
      playSound('reload_magin');
    } else if (payload.phase === 'bolt') {
      playSound('reload_bolt');
    } else if (payload.phase === 'start') {
      playSound('jump', { gain: 0.5, pitch: 1.3 });
    }
  });
  onGameEvent('weapon:melee', () => playSound('jump', { gain: 0.9, pitch: 1.2 }));
  onGameEvent('shell:bounce', (payload) => {
    let now = context.currentTime;
    now - lastShellBounceTime < 0.04 ||
      ((lastShellBounceTime = now),
      payload.surface === 'water'
        ? playSound('impact_water', { pos: asPosition(payload.pos), gain: 0.25, pitch: 1.7 })
        : playSound('shell_bounce', {
            pos: asPosition(payload.pos),
            gain: payload.surface === 'metal' ? 1 : 0.8,
            pitch: payload.surface === 'metal' ? 1.12 : 1,
          }));
  });
  onGameEvent('impact', (payload) => {
    let now = context.currentTime;
    if (now - lastImpactTime < 0.022) return;
    lastImpactTime = now;
    let position = asPosition(payload.point),
      surface = payload.surface;
    if (payload.enemy) {
      playSound('impact_enemy', {
        pos: position,
        gain: payload.part === 'weak' ? 1 : 0.85,
        pitch: payload.part === 'weak' ? 1.25 : 1,
      });
      return;
    }
    if (
      payload.from === 'enemy' &&
      position &&
      payload.dir &&
      typeof payload.dir.x == 'number' &&
      now - lastWhizTime > 0.09
    ) {
      let direction = payload.dir,
        lengthSquared = direction.x * direction.x + direction.y * direction.y + direction.z * direction.z || 1,
        projection =
          ((listenerPosition.x - position.x) * direction.x +
            (listenerPosition.y - position.y) * direction.y +
            (listenerPosition.z - position.z) * direction.z) /
          lengthSquared;
      if (projection < -1.5) {
        let closestX = position.x + direction.x * projection,
          closestY = position.y + direction.y * projection,
          closestZ = position.z + direction.z * projection,
          distance = Math.hypot(
            listenerPosition.x - closestX,
            listenerPosition.y - closestY,
            listenerPosition.z - closestZ,
          );
        if (distance < 3.2) {
          lastWhizTime = now;
          playSound('whiz', {
            pos: { x: closestX, y: closestY, z: closestZ },
            gain: audioClamp(1.15 - distance / 3.5, 0.3, 1),
            jitter: 0.1,
          });
        }
      }
    }
    playSound(impactSoundBySurface[surface] || 'impact_concrete', {
      pos: position,
      gain: payload.from === 'enemy' ? 0.8 : 0.9,
      pitch: surface === 'dirt' ? 0.8 : surface === 'rubber' ? 0.7 : 1,
      jitter: 0.07,
    });
    if (
      now - lastRicochetTime > 0.22 &&
      ((surface === 'metal' && random() < 0.24) || (surface === 'concrete' && random() < 0.07))
    ) {
      lastRicochetTime = now;
      playSound('ricochet', { pos: position, gain: 0.75, delay: 0.012, jitter: 0.12 });
    }
  });
  onGameEvent('player:step', (payload) => {
    let surface = payload.surface || 'concrete';
    try {
      if (payload.pos && game.ground && game.ground.isPuddle && game.ground.isPuddle(payload.pos.x, payload.pos.z)) {
        surface = 'water';
      }
    } catch {}
    playSound(stepSoundBySurface[surface] || 'step_concrete', {
      gain: (payload.sprint ? 0.8 : 0.55) * (surface === 'water' ? 0.9 : 1),
      pitch: (payload.sprint ? 1.05 : 1) * (surface === 'wood' ? 1.18 : 1),
      jitter: 0.06,
    });
  });
  onGameEvent('player:jump', () => playSound('jump', { gain: 0.8 }));
  onGameEvent('player:land', (payload) => {
    let gain = audioClamp(0.35 + (Math.abs(payload.speed) || 4) / 10, 0.35, 1);
    playSound('land', { gain: gain });
    if (payload.surface === 'water' || payload.surface === 'metal') {
      playSound(stepSoundBySurface[payload.surface], { gain: gain * 0.8, pitch: 0.9 });
    }
  });
  onGameEvent('player:hit', (payload) => {
    let damage = +payload.amount || 10,
      now = context.currentTime;
    playSound('hurt', { gain: audioClamp(0.5 + damage / 40, 0.5, 1), jitter: 0.08 });
    if (damage >= 6 && now - lastEarRingTime > 1.8) {
      lastEarRingTime = now;
      playSound('ear_ring', { gain: audioClamp(damage / 28, 0.3, 1), jitter: 0.02 });
    }
    muffleAmount = Math.max(muffleAmount, audioClamp(damage / 40, 0.2, 0.7));
    combatIntensity = Math.min(1, Math.max(combatIntensity, 0.6) + 0.15);
  });
  onGameEvent('player:dead', () => {
    if (context.currentTime - lastStingerTime > 1) {
      lastStingerTime = context.currentTime;
      playSound('death', { gain: 1, jitter: 0 });
    }
    muffleAmount = 1;
  });
  onGameEvent('enemy:spawn', (payload) => trackEnemy(payload.enemy));
  onGameEvent('enemy:alert', (payload) => {
    combatIntensity = Math.max(combatIntensity, 0.6);
    let now = context.currentTime;
    if (now - lastAlertTime < 0.12) return;
    lastAlertTime = now;
    let enemy = payload.enemy || {};
    playSound('alert', {
      pos: asPosition(enemy.pos) || asPosition(payload.pos),
      variant: enemy.type === 'hound' ? 1 : 0,
      gain: 0.9,
    });
  });
  onGameEvent('enemy:fire', (payload) => {
    let enemyType = payload.type || (payload.enemy && payload.enemy.type),
      position = asPosition(payload.pos) || (payload.enemy && asPosition(payload.enemy.pos));
    playSound(enemyType === 'hound' ? 'hound_fire' : 'gull_fire', { pos: position, gain: 1, jitter: 0.04 });
    combatIntensity = Math.min(1, Math.max(combatIntensity, 0.6) + 0.05);
  });
  onGameEvent('enemy:step', (payload) => {
    if (payload.crash) {
      playSound('hound_step', { pos: asPosition(payload.pos), gain: 1, pitch: 0.72 });
      playSound('impact_metal', { pos: asPosition(payload.pos), gain: 0.8, pitch: 0.55 });
      return;
    }
    if (payload.type !== 'gull') {
      playSound('hound_step', {
        pos: asPosition(payload.pos),
        gain: audioClamp(0.6 + (+payload.speed || 2) * 0.1, 0.6, 1),
        jitter: 0.06,
      });
    }
  });
  onGameEvent('enemy:telegraph', (payload) => {
    let enemy = payload.enemy || {},
      enemyType = payload.type || enemy.type,
      telegraphSeconds = audioClamp(+payload.time || 0.55, 0.15, 1.5);
    playSound('telegraph', {
      pos: asPosition(payload.pos) || asPosition(enemy.pos),
      variant: enemyType === 'hound' ? 1 : 0,
      pitch: 0.55 / telegraphSeconds,
      gain: payload.melee ? 0.7 : 1,
      jitter: 0,
    });
    combatIntensity = Math.max(combatIntensity, 0.6);
  });
  onGameEvent('enemy:melee', (payload) => {
    let position = asPosition(payload.pos) || (payload.enemy && asPosition(payload.enemy.pos));
    playSound('hound_step', { pos: position, gain: 1, pitch: 0.8 });
    playSound('impact_metal', { pos: position, gain: 0.9, pitch: 0.7 });
    playSound('hurt', { gain: 0.6 });
  });
  onGameEvent('enemy:killed', (payload) => {
    let enemy = payload.enemy,
      enemyType = payload.type || (enemy && enemy.type),
      position = asPosition(payload.pos) || (enemy && asPosition(enemy.pos));
    if (enemy) {
      untrackEnemy(enemy);
    }
    playSound(enemyType === 'hound' ? 'hound_die' : 'gull_die', { pos: position, gain: 1, jitter: 0.05 });
  });
  onGameEvent('explosion', (payload) => {
    let size = audioClamp(+payload.size || 1, 0.3, 3),
      position = asPosition(payload.pos);
    if (
      (playSound('explosion', {
        pos: position,
        gain: audioClamp(0.6 + 0.25 * size, 0.5, 1.1),
        pitch: audioClamp(1.12 - 0.1 * size, 0.8, 1.15),
        jitter: 0.04,
      }),
      position)
    ) {
      let distance = Math.hypot(
        position.x - listenerPosition.x,
        position.y - listenerPosition.y,
        position.z - listenerPosition.z,
      );
      muffleAmount = Math.max(muffleAmount, audioClamp(1 - (distance - 5) / 10, 0, 0.8));
    }
    combatIntensity = Math.max(combatIntensity, 0.6);
    musicDuck = Math.min(musicDuck, 0.4);
  });
  onGameEvent('objective:done', (payload) => {
    handleRelayCut(payload);
    playSound('objective', { delay: 0.35, gain: 1, jitter: 0 });
  });
  onGameEvent('objective:all', () => playSound('objective_all', { delay: 2.2, gain: 1, jitter: 0 }));
  let playCompleteSound = () => {
    let now = context.currentTime;
    if (now - lastStingerTime > 6) {
      lastStingerTime = now;
      playSound('complete', { gain: 1, jitter: 0 });
    }
  };
  onGameEvent('extraction:reached', playCompleteSound);
  onGameEvent('thunder', (payload) => {
    let intensity = audioClamp(payload.intensity != null ? +payload.intensity : 0.6, 0.1, 1);
    playSound('thunder', {
      variant: intensity > 0.6 ? 1 : 0,
      delay: 0.5 + (1 - intensity) * 2 + random() * 0.6,
      gain: 0.35 + 0.65 * intensity,
      jitter: 0.1,
    });
  });
  onGameEvent('ui:click', () => playSound('ui_click'));
  onGameEvent('ui:hover', () => playSound('ui_hover'));
  onGameEvent('game:state', (payload) => {
    let previousState = gameState;
    if (((gameState = payload.state || gameState), gameState === 'playing' && previousState !== 'paused')) {
      combatIntensity = 0;
      muffleAmount = 0;
      spawnRelayHums();
      for (let enemy of [...trackedEnemies.keys()]) {
        if (enemy.alive === false) {
          untrackEnemy(enemy);
        }
      }
    }
    if (gameState === 'complete') {
      playCompleteSound();
    }
    if (gameState === 'paused') {
      isPaused = true;
    } else if (previousState === 'paused') {
      isPaused = false;
    }
  });
  function resumeAudio() {
    if (((resumed = true), context.state !== 'running' && context.state !== 'closed'))
      try {
        let resumePromise = context.resume();
        if (resumePromise && resumePromise.catch) {
          resumePromise.catch(() => {});
        }
      } catch {}
  }
  if (typeof window < 'u' && !presetBuffers) {
    let resumeHandler = () => {
      if ((resumeAudio(), isRunning()))
        for (let eventName of ['pointerdown', 'keydown', 'touchend', 'mousedown'])
          window.removeEventListener(eventName, resumeHandler, true);
    };
    for (let eventName of ['pointerdown', 'keydown', 'touchend', 'mousedown'])
      window.addEventListener(eventName, resumeHandler, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      try {
        if (document.hidden) {
          context.suspend();
        } else if (resumed) {
          context.resume();
        }
      } catch {}
    });
  }
  function updateAudio(dt) {
    dt = Math.min(Math.max(+dt || 0, 0), 0.25);
    let camera = game.camera,
      listener = context.listener;
    if (camera && camera.matrixWorld) {
      let matrixElements = camera.matrixWorld.elements;
      listenerPosition.x = matrixElements[12];
      listenerPosition.y = matrixElements[13];
      listenerPosition.z = matrixElements[14];
      if (
        Number.isFinite(
          listenerPosition.x + listenerPosition.y + listenerPosition.z + matrixElements[8] + matrixElements[4],
        )
      ) {
        if (listener.positionX) {
          listener.positionX.value = listenerPosition.x;
          listener.positionY.value = listenerPosition.y;
          listener.positionZ.value = listenerPosition.z;
          listener.forwardX.value = -matrixElements[8];
          listener.forwardY.value = -matrixElements[9];
          listener.forwardZ.value = -matrixElements[10];
          listener.upX.value = matrixElements[4];
          listener.upY.value = matrixElements[5];
          listener.upZ.value = matrixElements[6];
        } else {
          listener.setPosition(listenerPosition.x, listenerPosition.y, listenerPosition.z);
          listener.setOrientation(
            -matrixElements[8],
            -matrixElements[9],
            -matrixElements[10],
            matrixElements[4],
            matrixElements[5],
            matrixElements[6],
          );
        }
      }
    }
    let interiorBoxes = game.level && game.level.interiorBoxes;
    if (Array.isArray(interiorBoxes) && interiorBoxes.length) {
      let isInside = 0;
      for (let i = 0; i < interiorBoxes.length; i++) {
        let box = interiorBoxes[i];
        if (
          box &&
          box.min &&
          box.max &&
          listenerPosition.x > box.min.x &&
          listenerPosition.x < box.max.x &&
          listenerPosition.y > box.min.y - 0.5 &&
          listenerPosition.y < box.max.y &&
          listenerPosition.z > box.min.z &&
          listenerPosition.z < box.max.z
        ) {
          isInside = 1;
          break;
        }
      }
      interiorTarget = isInside;
    }
    let smoothingFor = (rate) => 1 - Math.exp(-dt * rate);
    if (
      ((interiorAmount += (interiorTarget - interiorAmount) * smoothingFor(3)),
      (outdoorReverbSend.gain.value = 1 - 0.9 * interiorAmount),
      (shedReverbSend.gain.value = interiorAmount),
      !isRunning())
    )
      return;
    startMusic();
    let now = context.currentTime;
    if (lastShotTime > lastTailTime + 0.02 && now - lastShotTime > 0.1) {
      playRifleTails(0.9);
    }
    let isGameplay = gameState === 'playing' || gameState === 'intro';
    ambienceFade +=
      ((isPaused ? 0 : gameState === 'title' ? 0.6 : gameState === 'dead' ? 0.7 : 1) - ambienceFade) *
      smoothingFor(1.2);
    lowpassFade += ((isPaused ? 0 : 1) - lowpassFade) * smoothingFor(12);
    lowpassGain.gain.value = lowpassFade;
    muffleAmount += ((gameState === 'dead' ? 0.85 : 0) - muffleAmount) * smoothingFor(gameState === 'dead' ? 3 : 0.9);
    lowpassFilter.frequency.value = 2e4 * Math.pow(0.03, audioClamp(muffleAmount, 0, 1));
    outputGain.gain.value = masterVolume;
    if ((gustTimer -= dt) <= 0) {
      gustTimer = 3 + random() * 6;
      windTarget = 0.12 + random() * 0.88;
    }
    windLevel += (windTarget - windLevel) * smoothingFor(0.5);
    ambienceLoops.rain.setGain(ambienceFade * (1 - 0.93 * interiorAmount) * 0.95);
    ambienceLoops.rainIn.setGain(ambienceFade * interiorAmount * 0.95);
    ambienceLoops.wind.setGain(ambienceFade * (0.3 + 0.7 * windLevel) * (1 - 0.65 * interiorAmount) * 0.75);
    ambienceLoops.wind.setPitch(0.9 + 0.25 * windLevel);
    ambienceLoops.sea.setGain(ambienceFade * (1 - 0.5 * interiorAmount) * 1);
    ambienceLoops.sea.setPos([33, -1, audioClamp(listenerPosition.z, -28, 26)]);
    if (!isPaused && (isGameplay || gameState === 'title' || gameState === 'complete')) {
      updateAmbientSounds(dt, gameState === 'title' ? 0.7 : 1);
    }
    isPaused || updateMechSounds(dt);
    combatIntensity = Math.max(0, combatIntensity - dt * (trackedEnemies.size ? 0.045 : 0.14));
    let targetIntensity =
      isGameplay || isPaused
        ? Math.max(manualIntensity, engineApi.autoIntensity ? Math.max(0.15, combatIntensity) : 0)
        : 0;
    if (
      ((smoothedIntensity += (targetIntensity - smoothedIntensity) * smoothingFor(2)),
      (musicDuck += (1 - musicDuck) * smoothingFor(3.5)),
      (musicDuckGain.gain.value = musicDuck * (isPaused ? 0.45 : 1)),
      musicState.on)
    ) {
      let stemLevels = musicLevels(smoothedIntensity),
        stemSmoothing = smoothingFor(1 / 0.5);
      for (let i = 0; i < musicStemNames.length; i++) {
        let layer = musicState.layers[musicStemNames[i]];
        layer.c += (stemLevels[i] - layer.c) * stemSmoothing;
        layer.g.gain.value = layer.c;
      }
    }
    for (let loop of activeLoops) {
      loop.vC += (loop.vT - loop.vC) * smoothingFor(4);
      loop.gC += (loop.gT * loop.vC - loop.gC) * smoothingFor(loop.rate);
      loop.g.gain.value = loop.gC;
      if (loop.src && Math.abs(loop.pT - loop.pC) > 1e-4) {
        loop.pC += (loop.pT - loop.pC) * smoothingFor(8);
        loop.src.playbackRate.value = loop.pC;
      }
    }
  }
  async function runSelfTest(options) {
    options = options || {};
    await readyPromise;
    let sampleRate = context.sampleRate,
      durationSeconds = options.seconds || 10,
      offlineContext = new OfflineAudioContext(2, sampleRate * durationSeconds, sampleRate),
      listeners = new Map(),
      events = {
        on(eventName, handler) {
          listeners.has(eventName) || listeners.set(eventName, []);
          listeners.get(eventName).push(handler);
        },
        emit(eventName, payload) {
          for (let listener of listeners.get(eventName) || []) listener(payload);
        },
      },
      cameraMatrix = new Float32Array(16);
    cameraMatrix[0] = cameraMatrix[5] = cameraMatrix[10] = cameraMatrix[15] = 1;
    cameraMatrix[13] = 1.7;
    let mockEnemies = [
        { type: 'gull', alive: true, pos: { x: 6, y: 4, z: -9 } },
        { type: 'hound', alive: true, pos: { x: -8, y: 0, z: -14 } },
        { type: 'gull', alive: true, pos: { x: 0, y: 5, z: -30 } },
      ],
      interiorBounds = { min: { x: -99, y: -9, z: -99 }, max: { x: 99, y: 99, z: 99 } },
      mockGame = {
        events: events,
        params: {},
        camera: { matrixWorld: { elements: cameraMatrix } },
        enemies: { list: [] },
        level: {
          interiorBoxes: options.interior
            ? [interiorBounds]
            : [{ min: { x: 500, y: 0, z: 500 }, max: { x: 501, y: 1, z: 501 } }],
          objectives: [{ id: 'A', pos: { x: 4, y: 0, z: 3 } }],
        },
      },
      testEngine = createAudioEngine(mockGame, offlineContext, { bufs: buffers }),
      stepSeconds = 0.02,
      stepCount = 0,
      emitStepEvents = (stepIndex) => {
        let timeSeconds = stepIndex * stepSeconds;
        if (
          (stepIndex === 0 && events.emit('game:state', { state: 'playing' }),
          timeSeconds < 3 && stepIndex % 23 === 0 && events.emit('player:step', { surface: 'concrete', sprint: false }),
          stepIndex === 150)
        ) {
          for (let enemy of mockEnemies) {
            mockGame.enemies.list.push(enemy);
            events.emit('enemy:spawn', { enemy: enemy });
          }
          events.emit('enemy:alert', { enemy: mockEnemies[0] });
          testEngine.setIntensity(1);
        }
        if (timeSeconds >= 3 && timeSeconds < 6) {
          if (stepIndex % 4 === 0 && (timeSeconds < 4.2 || timeSeconds > 4.8)) {
            events.emit('weapon:fire', {});
            events.emit('impact', {
              point: { x: 4, y: 1, z: -12 },
              surface: stepIndex % 8 ? 'metal' : 'concrete',
              from: 'player',
            });
            events.emit('shell:bounce', { pos: { x: 0.6, y: 0, z: 0.2 }, surface: 'concrete' });
          }
          if (stepIndex % 13 === 0) {
            events.emit('enemy:fire', { enemy: mockEnemies[0], pos: mockEnemies[0].pos, type: 'gull' });
          }
          if (stepIndex % 17 === 0) {
            events.emit('enemy:fire', { enemy: mockEnemies[1], pos: mockEnemies[1].pos, type: 'hound' });
          }
          if (stepIndex % 25 === 0) {
            events.emit('enemy:step', { pos: mockEnemies[1].pos, type: 'hound' });
          }
        }
        if (stepIndex === 300) {
          events.emit('explosion', { pos: { x: 3, y: 0, z: -5 }, size: 1.5 });
        }
        if (stepIndex === 350) {
          events.emit('player:hit', { amount: 20 });
        }
        if (stepIndex === 360) {
          mockEnemies[0].alive = false;
          events.emit('enemy:killed', { enemy: mockEnemies[0], pos: mockEnemies[0].pos, type: 'gull' });
        }
        if (stepIndex === 400) {
          events.emit('objective:done', { id: 'A', index: 0, total: 3 });
          testEngine.setIntensity(0.15);
        }
      };
    for (let i = 1; i * stepSeconds < durationSeconds - 0.01; i++)
      offlineContext.suspend(i * stepSeconds).then(() => {
        emitStepEvents(i);
        testEngine.update(stepSeconds);
        stepCount++;
        offlineContext.resume();
      });
    emitStepEvents(0);
    testEngine.update(stepSeconds);
    let renderStartMs = performance.now(),
      renderedBuffer = await offlineContext.startRendering(),
      renderMs = performance.now() - renderStartMs,
      report = {
        interior: !!options.interior,
        renderMs: Math.round(renderMs),
        steps: stepCount,
        peak: 0,
        over: 0,
        nan: 0,
        rmsDb: [],
        inst: testEngine.debug(),
      },
      leftChannel = renderedBuffer.getChannelData(0),
      rightChannel = renderedBuffer.getChannelData(1),
      blockSize = Math.round(sampleRate / 2);
    for (let i = 0; i * blockSize < leftChannel.length; i++) {
      let sumSquares = 0;
      for (let j = i * blockSize; j < (i + 1) * blockSize && j < leftChannel.length; j++) {
        let leftSample = leftChannel[j],
          rightSample = rightChannel[j];
        if (!(Math.abs(leftSample) < 1e9) || !(Math.abs(rightSample) < 1e9)) {
          report.nan++;
        }
        let peak = Math.max(Math.abs(leftSample), Math.abs(rightSample));
        if (peak > report.peak) {
          report.peak = peak;
        }
        if (peak >= 0.999) {
          report.over++;
        }
        sumSquares += leftSample * leftSample + rightSample * rightSample;
      }
      report.rmsDb.push(+(10 * Math.log10(sumSquares / (2 * blockSize) + 1e-12)).toFixed(1));
    }
    return ((report.peak = +report.peak.toFixed(3)), report);
  }
  return (
    Object.assign(engineApi, {
      ctx: context,
      resume: resumeAudio,
      play: playSound,
      loop: createLoop,
      update: updateAudio,
      ready: readyPromise,
      selfTest: runSelfTest,
      setIntensity(intensity) {
        manualIntensity = audioClamp(+intensity || 0, 0, 1);
      },
      setInterior(interior) {
        interiorTarget = audioClamp(+interior || 0, 0, 1);
      },
      setVolume(volume) {
        masterVolume = audioClamp(+volume, 0, 1);
        Number.isFinite(masterVolume) || (masterVolume = 0.9);
        outputGain.gain.value = masterVolume;
      },
      setPaused(paused) {
        isPaused = !!paused;
      },
      names: Object.keys(soundBank).filter((soundName) => !soundBank[soundName].ir),
      get intensity() {
        return smoothedIntensity;
      },
      get interior() {
        return interiorAmount;
      },
      debug() {
        let voiceCount = 0,
          now = context.currentTime;
        for (let busName in voicePools)
          for (let voice of voicePools[busName]) {
            if (voice.end > now) {
              voiceCount++;
            }
          }
        return {
          state: context.state,
          sampleRate: context.sampleRate,
          buffers: bufferCount,
          queued: synthesisQueue.length,
          genMs: Math.round(synthesisMs),
          bootMs: Math.round(bootMs),
          voices: voiceCount,
          loops: activeLoops.size,
          tracked: trackedEnemies.size,
          music: musicState.on,
          intensity: +smoothedIntensity.toFixed(2),
          interior: +interiorAmount.toFixed(2),
          gameState: gameState,
          reverb: [!!outdoorConvolver.buffer, !!shedConvolver.buffer],
        };
      },
    }),
    engineApi
  );
}
