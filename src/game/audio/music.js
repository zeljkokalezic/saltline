// music voices and loops, objective sounds and impulse responses
import {
  allocateAudioSamples,
  applyBiquadFilter,
  audioRandomBetween,
  createAudioRandom,
  createDecayEnvelope,
  createDecayingPartials,
  createExponentialSweepCurve,
  createFilteredNoiseBurst,
  createNoiseBuffer,
  createSineSweep,
  designBiquadCoefficients,
  fadeBufferEnds,
  filterWithSweep,
  midiToFrequency,
  mixBufferAt,
  mixBuffers,
  mixLoopingBufferAt,
  scaleBufferByEnvelope,
  tanhSaturateBuffer,
  twoPiRadians,
} from './sound-generators.js';

export var musicLoopTiming = { bpm: 100, bar: 2.4, loopBars: 8, sr: 32e3 },
  musicChordProgression = [
    { root: 38, tones: [0, 3, 7, 12, 10], base: 50 },
    { root: 34, tones: [0, 4, 7, 12, 11], base: 46 },
    { root: 31, tones: [0, 3, 7, 12, 10], base: 43 },
    { root: 33, tones: [0, 5, 7, 12, 10], base: 45 },
  ];
function createDetunedSawVoice(sampleRate, frequency, attackSeconds, decaySeconds, releaseSeconds, detune, random) {
  let sampleCount = Math.round((attackSeconds + releaseSeconds) * sampleRate),
    buffer = new Float32Array(sampleCount),
    oscillatorPhases = [random(), random(), random()],
    detuneFactors = [1 - detune, 1, 1 + detune * 1.1];
  for (let i = 0; i < sampleCount; i++) {
    let timeSeconds = i / sampleRate,
      rawWave = 0;
    for (let j = 0; j < 3; j++) {
      oscillatorPhases[j] += (frequency * detuneFactors[j]) / sampleRate;
      oscillatorPhases[j] -= Math.floor(oscillatorPhases[j]);
      rawWave += 2 * oscillatorPhases[j] - 1;
    }
    let envelope =
      timeSeconds < attackSeconds
        ? 1 - Math.exp(-timeSeconds / decaySeconds)
        : (1 - Math.exp(-attackSeconds / decaySeconds)) *
          Math.exp(-(timeSeconds - attackSeconds) / (releaseSeconds * 0.3));
    buffer[i] = rawWave * envelope * 0.33;
  }
  return (fadeBufferEnds(buffer, sampleRate, 0, 0.1), buffer);
}
export function* musicDroneLoop(sampleRate, random) {
  let loopDuration = musicLoopTiming.bar * 8,
    sampleCount = Math.round(loopDuration * sampleRate),
    buildLayer = function* (layerRandom) {
      let buffer = new Float32Array(sampleCount);
      for (let i = 0; i < 4; i++) {
        let chord = musicChordProgression[i],
          chordStartTime = i * 4.8;
        for (let [interval, gain] of [
          [0, 1],
          [7, 0.6],
          [12, 0.5],
          [chord.tones[1] + 12, 0.28],
        ]) {
          mixLoopingBufferAt(
            buffer,
            createDetunedSawVoice(
              sampleRate,
              midiToFrequency(chord.root + interval),
              4.6,
              1.3,
              1.8,
              0.0035,
              layerRandom,
            ),
            chordStartTime - 0.5,
            gain * 0.3,
            sampleRate,
          );
          yield;
        }
      }
      return (
        mixLoopingBufferAt(
          buffer,
          createDetunedSawVoice(sampleRate, midiToFrequency(26), loopDuration - 0.2, 2.5, 0.2, 0.002, layerRandom),
          0.1,
          0.16,
          sampleRate,
        ),
        yield,
        filterWithSweep(
          buffer,
          'lp',
          (timeSeconds) =>
            560 + 300 * Math.sin(twoPiRadians * timeSeconds * 2) + 120 * Math.sin(twoPiRadians * timeSeconds * 5 + 1),
          0.9,
          sampleRate,
          2,
        ),
        yield,
        buffer
      );
    };
  return [
    yield* buildLayer(createAudioRandom(Math.floor(random() * 1e9))),
    yield* buildLayer(createAudioRandom(Math.floor(random() * 1e9))),
  ];
}
function createPluckVoice(sampleRate, frequency, brightness) {
  let sampleCount = Math.round(0.42 * sampleRate),
    buffer = new Float32Array(sampleCount),
    sawPhase = 0,
    squarePhase = 0,
    filterState1 = 0,
    filterState2 = 0,
    filterCoefficient = 0;
  for (let i = 0; i < sampleCount; i++) {
    let timeSeconds = i / sampleRate;
    sawPhase += frequency / sampleRate;
    sawPhase -= Math.floor(sawPhase);
    squarePhase += (frequency * 0.5) / sampleRate;
    squarePhase -= Math.floor(squarePhase);
    let rawWave = 2 * sawPhase - 1 + 0.4 * (squarePhase < 0.5 ? 1 : -1);
    if ((i & 15) === 0) {
      filterCoefficient =
        1 - Math.exp((-twoPiRadians * (300 + 2600 * brightness * Math.exp(-timeSeconds / 0.06))) / sampleRate);
    }
    filterState1 += (rawWave - filterState1) * filterCoefficient;
    filterState2 += (filterState1 - filterState2) * filterCoefficient;
    buffer[i] = filterState2 * Math.exp(-timeSeconds / 0.1) * Math.min(1, i / 40);
  }
  return fadeBufferEnds(buffer, sampleRate, 0, 0.03);
}
export function* musicOstLoop(sampleRate) {
  let loopDuration = musicLoopTiming.bar * 8,
    buffer = new Float32Array(Math.round(loopDuration * sampleRate)),
    toneIndices = [0, 0, 2, 0, 1, 0, 2, 0, 3, 0, 2, 0, 1, 0, 4, 2],
    noteGains = [1, 0.45, 0.7, 0.45, 0.85, 0.45, 0.7, 0.5, 1, 0.45, 0.7, 0.45, 0.85, 0.5, 0.8, 0.6];
  for (let i = 0; i < 128; i++) {
    let chord = musicChordProgression[(i >> 5) & 3],
      stepInBar = i & 15,
      note = createPluckVoice(
        sampleRate,
        midiToFrequency(chord.base + chord.tones[toneIndices[stepInBar]]),
        noteGains[stepInBar],
      );
    mixLoopingBufferAt(buffer, note, i * 0.15, 0.5 * (0.5 + 0.5 * noteGains[stepInBar]), sampleRate);
    mixLoopingBufferAt(buffer, note, i * 0.15 + 0.45, 0.14, sampleRate);
    if ((i & 7) === 7) {
      yield;
    }
  }
  return buffer;
}
export function* musicPercussionLoop(sampleRate, random) {
  let loopDuration = musicLoopTiming.bar * 4,
    buffer = new Float32Array(Math.round(loopDuration * sampleRate)),
    createKick = () =>
      mixBuffers(
        Math.round(0.9 * sampleRate),
        [createSineSweep(sampleRate, 0.9, 74, 34, 0.07, 0.24, 0.002), 1],
        [createFilteredNoiseBurst(sampleRate, random, 0.4, 0.07, { lp: 240 }), 1.2],
        [createFilteredNoiseBurst(sampleRate, random, 0.05, 0.008, { bp: 1400, q: 0.8 }), 0.25],
      ),
    createTom = (frequency) =>
      mixBuffers(
        Math.round(0.5 * sampleRate),
        [createSineSweep(sampleRate, 0.5, frequency, frequency * 0.55, 0.05, 0.12, 0.002), 1],
        [createFilteredNoiseBurst(sampleRate, random, 0.1, 0.02, { lp: 600 }), 0.5],
      ),
    createHiHat = (accent) => createFilteredNoiseBurst(sampleRate, random, 0.06, 0.008 + accent * 0.01, { hp: 6500 });
  for (let i = 0; i < 4; i++) {
    let barStartTime = i * 2.4;
    mixLoopingBufferAt(buffer, createKick(), barStartTime, 1, sampleRate);
    mixLoopingBufferAt(buffer, createTom(104), barStartTime + 1.5, 0.55, sampleRate);
    if (i % 2 === 1) {
      mixLoopingBufferAt(buffer, createKick(), barStartTime + 2.1, 0.6, sampleRate);
    }
    for (let j = 0; j < 16; j++)
      mixLoopingBufferAt(
        buffer,
        createHiHat(j % 4 === 2 ? 1 : 0),
        barStartTime + j * 0.15,
        j % 4 === 2 ? 0.34 : j % 2 ? 0.11 : 0.2,
        sampleRate,
      );
    yield;
  }
  for (let [step, frequency] of [
    [12, 120],
    [13, 104],
    [14, 88],
    [15, 74],
  ])
    mixLoopingBufferAt(buffer, createTom(frequency), 7.2 + step * 0.15, 0.6, sampleRate);
  return tanhSaturateBuffer(buffer, 1.3);
}
function createBrassVoice(sampleRate, frequency, durationSeconds) {
  let sampleCount = Math.round(durationSeconds * sampleRate),
    buffer = new Float32Array(sampleCount),
    sawPhase = 0,
    detunedSawPhase = 0,
    filterState1 = 0,
    filterState2 = 0,
    filterCoefficients = null;
  for (let i = 0; i < sampleCount; i++) {
    let timeSeconds = i / sampleRate,
      progress = i / sampleCount,
      envelope = Math.pow(Math.sin(Math.PI * Math.pow(progress, 0.8)), 1.5),
      vibrato = 1 + 0.004 * Math.sin(twoPiRadians * 5.1 * timeSeconds) * Math.min(1, timeSeconds);
    sawPhase += (frequency * vibrato) / sampleRate;
    sawPhase -= Math.floor(sawPhase);
    detunedSawPhase += (frequency * 1.004 * vibrato) / sampleRate;
    detunedSawPhase -= Math.floor(detunedSawPhase);
    if ((i & 31) === 0) {
      filterCoefficients = designBiquadCoefficients('lp', 240 + 1700 * envelope * envelope, 1.1, sampleRate);
    }
    let rawWave = 2 * sawPhase - 1 + (2 * detunedSawPhase - 1),
      filterOutput = filterCoefficients[0] * rawWave + filterState1;
    filterState1 = filterCoefficients[1] * rawWave - filterCoefficients[3] * filterOutput + filterState2;
    filterState2 = filterCoefficients[2] * rawWave - filterCoefficients[4] * filterOutput;
    buffer[i] = filterOutput * envelope * 0.5;
  }
  return buffer;
}
export function* musicBrassLoop(sampleRate) {
  let loopDuration = musicLoopTiming.bar * 8,
    buffer = new Float32Array(Math.round(loopDuration * sampleRate));
  for (let i = 0; i < 4; i++) {
    let chord = musicChordProgression[i];
    for (let [interval, gain] of [
      [12, 1],
      [19, 0.7],
      [24 + chord.tones[1], 0.5],
      [24, 0.4],
    ]) {
      mixLoopingBufferAt(
        buffer,
        createBrassVoice(sampleRate, midiToFrequency(chord.root + interval), 4.7),
        i * 4.8 + 0.05,
        gain * 0.3,
        sampleRate,
      );
      yield;
    }
  }
  return buffer;
}
function createBellVoice(sampleRate, frequency, durationSeconds) {
  let buffer = createDecayingPartials(sampleRate, durationSeconds, [
      [frequency, durationSeconds * 0.3, 1],
      [frequency * 2.003, durationSeconds * 0.18, 0.4],
      [frequency * 3.01, durationSeconds * 0.1, 0.18],
      [frequency * 4.2, durationSeconds * 0.05, 0.1],
      [frequency * 0.5, durationSeconds * 0.3, 0.25],
    ]),
    fadeInSamples = Math.round(0.006 * sampleRate);
  for (let i = 0; i < fadeInSamples; i++) buffer[i] *= i / fadeInSamples;
  return fadeBufferEnds(buffer, sampleRate, 0, 0.2);
}
export function* musicMotifLoop(sampleRate) {
  let loopDuration = musicLoopTiming.bar * 8,
    buffer = new Float32Array(Math.round(loopDuration * sampleRate)),
    addNote = (startSeconds, midiNote, gain) => {
      let note = createBellVoice(sampleRate, midiToFrequency(midiNote), 3.2);
      mixLoopingBufferAt(buffer, note, startSeconds, gain, sampleRate);
      mixLoopingBufferAt(buffer, note, startSeconds + 0.45, gain * 0.28, sampleRate);
      mixLoopingBufferAt(buffer, note, startSeconds + 0.9, gain * 0.1, sampleRate);
    };
  for (let [startSeconds, midiNote] of [
    [0, 62],
    [0.9, 69],
    [1.8, 70],
    [3, 65],
  ]) {
    addNote(startSeconds, midiNote, 0.5);
    yield;
  }
  for (let [startSeconds, midiNote] of [
    [0, 62],
    [0.9, 69],
    [1.8, 72],
    [3, 67],
  ]) {
    addNote(9.6 + startSeconds, midiNote, 0.42);
    yield;
  }
  return buffer;
}
export function* objectiveDoneSound(sampleRate) {
  let buffer = allocateAudioSamples(sampleRate, 2.8);
  [57, 62, 65, 69].forEach((midiNote, index) => {
    mixBufferAt(
      buffer,
      createBellVoice(sampleRate, midiToFrequency(midiNote), 1.6),
      index * 0.15,
      0.45 + index * 0.08,
      sampleRate,
    );
    mixBufferAt(buffer, createPluckVoice(sampleRate, midiToFrequency(midiNote), 1), index * 0.15, 0.3, sampleRate);
  });
  mixBufferAt(buffer, createSineSweep(sampleRate, 0.8, 73.4, 36.7, 0.1, 0.25, 0.002), 0.45, 0.7, sampleRate);
  for (let midiNote of [50, 57, 62, 64]) {
    mixBufferAt(buffer, createBrassVoice(sampleRate, midiToFrequency(midiNote), 2.2), 0.45, 0.14, sampleRate);
    yield;
  }
  return buffer;
}
export function* allObjectivesDoneSound(sampleRate) {
  let buffer = allocateAudioSamples(sampleRate, 4.2);
  mixBufferAt(buffer, createSineSweep(sampleRate, 1, 73.4, 36.7, 0.1, 0.3, 0.002), 0, 0.9, sampleRate);
  mixBufferAt(buffer, createSineSweep(sampleRate, 1, 73.4, 36.7, 0.1, 0.3, 0.002), 0.6, 0.7, sampleRate);
  for (let midiNote of [50, 57, 62, 65]) {
    mixBufferAt(buffer, createBrassVoice(sampleRate, midiToFrequency(midiNote), 1.5), 0, 0.16, sampleRate);
    yield;
  }
  for (let midiNote of [48, 55, 60, 64]) {
    mixBufferAt(buffer, createBrassVoice(sampleRate, midiToFrequency(midiNote), 1.4), 0.6, 0.16, sampleRate);
    yield;
  }
  for (let midiNote of [50, 57, 62, 65, 69]) {
    mixBufferAt(buffer, createBrassVoice(sampleRate, midiToFrequency(midiNote), 2.9), 1.2, 0.17, sampleRate);
    yield;
  }
  return (
    [62, 65, 69, 74].forEach((midiNote, index) =>
      mixBufferAt(
        buffer,
        createBellVoice(sampleRate, midiToFrequency(midiNote), 2),
        1.2 + index * 0.15,
        0.4,
        sampleRate,
      ),
    ),
    buffer
  );
}
export function* extractionCompleteSound(sampleRate) {
  let buffer = allocateAudioSamples(sampleRate, 6);
  mixBufferAt(buffer, createSineSweep(sampleRate, 1.4, 73.4, 36.7, 0.15, 0.4, 0.003), 0, 0.9, sampleRate);
  for (let [midiNote, gain] of [
    [38, 1],
    [50, 0.8],
    [57, 0.7],
    [62, 0.7],
    [66, 0.7],
    [69, 0.5],
  ]) {
    mixBufferAt(buffer, createBrassVoice(sampleRate, midiToFrequency(midiNote), 5.6), 0, 0.14 * gain, sampleRate);
    yield;
  }
  return (
    [62, 66, 69, 74, 78, 81].forEach((midiNote, index) => {
      mixBufferAt(
        buffer,
        createBellVoice(sampleRate, midiToFrequency(midiNote), 3),
        0.3 + index * 0.3,
        0.42,
        sampleRate,
      );
      mixBufferAt(
        buffer,
        createBellVoice(sampleRate, midiToFrequency(midiNote), 3),
        0.75 + index * 0.3,
        0.12,
        sampleRate,
      );
    }),
    buffer
  );
}
export function playerDeathSound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 3.8),
    sampleCount = buffer.length,
    sawPhases = [0, 0, 0];
  for (let i = 0; i < sampleCount; i++) {
    let timeSeconds = i / sampleRate,
      pitchFactor = Math.pow(2, -1.1 * Math.pow(timeSeconds / 3.8, 0.7)),
      rawWave = 0;
    [73.42, 110, 146.83].forEach((frequency, index) => {
      sawPhases[index] += (frequency * pitchFactor * (1 + index * 0.002)) / sampleRate;
      sawPhases[index] -= Math.floor(sawPhases[index]);
      rawWave += (2 * sawPhases[index] - 1) * (index === 1 ? 0.6 : 1);
    });
    buffer[i] = rawWave * 0.3 * Math.pow(1 - timeSeconds / 3.8, 1.3) * (1 - Math.exp(-timeSeconds / 0.01));
  }
  return (
    filterWithSweep(buffer, 'lp', createExponentialSweepCurve(1500, 110, 0.7), 1.2, sampleRate),
    mixBufferAt(buffer, createSineSweep(sampleRate, 1.2, 82, 30, 0.12, 0.35, 0.002), 0, 1, sampleRate),
    mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.3, 0.06, { lp: 300 }), 0, 0.8, sampleRate),
    buffer
  );
}
export function outdoorImpulseResponse(sampleRate, random) {
  let buildChannel = (channelRandom, isRight) => {
    let buffer = allocateAudioSamples(sampleRate, 1.4),
      echoes = [
        [0.062, 0.55],
        [0.089, 0.42],
        [0.118, 0.36],
        [0.151, 0.26],
        [0.178, 0.2],
        [0.243, 0.1],
      ];
    for (let [echoTime, echoGain] of echoes)
      mixBufferAt(
        buffer,
        createFilteredNoiseBurst(sampleRate, channelRandom, 0.01, 0.0018, { hp: 700, lp: 5500 }),
        echoTime * (isRight ? 1.07 : 0.96) + audioRandomBetween(channelRandom, 0, 0.006),
        echoGain * audioRandomBetween(channelRandom, 0.6, 1.15),
        sampleRate,
      );
    let tailNoise = createNoiseBuffer(sampleRate, 1.3, channelRandom);
    return (
      applyBiquadFilter(tailNoise, 'hp', 300, 0.7, sampleRate),
      filterWithSweep(tailNoise, 'lp', createExponentialSweepCurve(6e3, 900, 0.6), 0.7, sampleRate),
      mixBufferAt(
        buffer,
        scaleBufferByEnvelope(tailNoise, sampleRate, createDecayEnvelope(0.27, 0.04)),
        0.04,
        0.045,
        sampleRate,
      ),
      buffer
    );
  };
  return [
    buildChannel(createAudioRandom(Math.floor(random() * 1e9)), 0),
    buildChannel(createAudioRandom(Math.floor(random() * 1e9)), 1),
  ];
}
export function shedImpulseResponse(sampleRate, random) {
  let buildChannel = (channelRandom, isRight) => {
    let buffer = allocateAudioSamples(sampleRate, 2.2),
      bodyNoise = createNoiseBuffer(sampleRate, 2.18, channelRandom);
    filterWithSweep(bodyNoise, 'lp', createExponentialSweepCurve(5200, 650, 0.5), 0.7, sampleRate);
    mixBufferAt(
      buffer,
      scaleBufferByEnvelope(bodyNoise, sampleRate, createDecayEnvelope(0.33, 0.006)),
      0.012,
      0.3,
      sampleRate,
    );
    let tailNoise = createNoiseBuffer(sampleRate, 2.1, channelRandom);
    applyBiquadFilter(tailNoise, 'lp', 260, 0.7, sampleRate);
    mixBufferAt(
      buffer,
      scaleBufferByEnvelope(tailNoise, sampleRate, createDecayEnvelope(0.4, 0.01)),
      0.012,
      0.5,
      sampleRate,
    );
    for (let [echoTime, echoGain] of [
      [0.018, 0.7],
      [0.031, 0.55],
      [0.047, 0.45],
      [0.093, 0.3],
      [0.139, 0.2],
    ])
      mixBufferAt(
        buffer,
        createFilteredNoiseBurst(sampleRate, channelRandom, 0.008, 0.0015, { lp: 4500 }),
        echoTime * (isRight ? 1.09 : 0.95),
        echoGain,
        sampleRate,
      );
    return buffer;
  };
  return [
    buildChannel(createAudioRandom(Math.floor(random() * 1e9)), 0),
    buildChannel(createAudioRandom(Math.floor(random() * 1e9)), 1),
  ];
}
