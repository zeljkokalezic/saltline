// audio synthesis DSL and sound-bank generators
export var twoPiRadians = Math.PI * 2;
export function createAudioRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 1831565813) | 0;
    let hash = Math.imul(state ^ (state >>> 15), 1 | state);
    return (
      (hash = (hash + Math.imul(hash ^ (hash >>> 7), 61 | hash)) ^ hash), ((hash ^ (hash >>> 14)) >>> 0) / 4294967296
    );
  };
}
export function audioStringHash(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
export var allocateAudioSamples = (sampleRate, durationSeconds) =>
    new Float32Array(Math.max(1, Math.round(sampleRate * durationSeconds))),
  audioRandomBetween = (random, min, max) => min + (max - min) * random(),
  midiToFrequency = (midiNote) => 440 * Math.pow(2, (midiNote - 69) / 12);
export function createNoiseBuffer(sampleRate, durationSeconds, random) {
  let buffer = allocateAudioSamples(sampleRate, durationSeconds);
  for (let i = 0; i < buffer.length; i++) buffer[i] = random() * 2 - 1;
  return buffer;
}
export function designBiquadCoefficients(filterType, frequency, resonance, sampleRate) {
  let normalizedFrequency = (twoPiRadians * Math.max(10, Math.min(frequency, sampleRate * 0.47))) / sampleRate,
    cosine = Math.cos(normalizedFrequency),
    sine = Math.sin(normalizedFrequency),
    alpha = sine / (2 * resonance),
    coefficientB0,
    coefficientB1,
    coefficientB2,
    denominator = 1 + alpha,
    coefficientA1 = -2 * cosine,
    coefficientA2 = 1 - alpha;
  return (
    filterType === 'lp'
      ? ((coefficientB0 = (1 - cosine) / 2), (coefficientB1 = 1 - cosine), (coefficientB2 = coefficientB0))
      : filterType === 'hp'
        ? ((coefficientB0 = (1 + cosine) / 2), (coefficientB1 = -(1 + cosine)), (coefficientB2 = coefficientB0))
        : ((coefficientB0 = alpha), (coefficientB1 = 0), (coefficientB2 = -alpha)),
    [
      coefficientB0 / denominator,
      coefficientB1 / denominator,
      coefficientB2 / denominator,
      coefficientA1 / denominator,
      coefficientA2 / denominator,
    ]
  );
}
export function applyBiquadFilter(buffer, filterType, frequency, resonance, sampleRate) {
  let [coefficientB0, coefficientB1, coefficientB2, coefficientA1, coefficientA2] = designBiquadCoefficients(
      filterType,
      frequency,
      resonance,
      sampleRate,
    ),
    state1 = 0,
    state2 = 0;
  for (let i = 0; i < buffer.length; i++) {
    let sample = buffer[i],
      output = coefficientB0 * sample + state1;
    state1 = coefficientB1 * sample - coefficientA1 * output + state2;
    state2 = coefficientB2 * sample - coefficientA2 * output;
    buffer[i] = output;
  }
  return buffer;
}
export function filterWithSweep(buffer, filterType, frequencyCurve, resonance, sampleRate, passCount = 1) {
  let sampleCount = buffer.length;
  for (let pass = 0; pass < passCount; pass++) {
    let state1 = 0,
      state2 = 0,
      coefficients = null;
    if (pass > 0) {
      state1 = filterWithSweep.z1;
      state2 = filterWithSweep.z2;
    }
    let outputBuffer = pass === passCount - 1 ? buffer : null;
    for (let i = 0; i < sampleCount; i++) {
      if ((i & 31) === 0) {
        coefficients = designBiquadCoefficients(
          filterType,
          frequencyCurve(i / sampleCount),
          typeof resonance == 'function' ? resonance(i / sampleCount) : resonance,
          sampleRate,
        );
      }
      let sample = buffer[i],
        filteredSample = coefficients[0] * sample + state1;
      state1 = coefficients[1] * sample - coefficients[3] * filteredSample + state2;
      state2 = coefficients[2] * sample - coefficients[4] * filteredSample;
      if (outputBuffer) {
        outputBuffer[i] = filteredSample;
      }
    }
    filterWithSweep.z1 = state1;
    filterWithSweep.z2 = state2;
  }
  return buffer;
}
export var createExponentialSweepCurve =
  (startFrequency, endFrequency, curveShape = 1) =>
  (position) =>
    startFrequency * Math.pow(endFrequency / startFrequency, Math.pow(position, curveShape));
export function scaleBufferByEnvelope(buffer, durationSeconds, envelope) {
  for (let i = 0; i < buffer.length; i++) buffer[i] *= envelope(i / durationSeconds);
  return buffer;
}
export var createDecayEnvelope = (decaySeconds, attackSeconds = 0) =>
  attackSeconds > 0
    ? (timeSeconds) => (1 - Math.exp(-timeSeconds / attackSeconds)) * Math.exp(-timeSeconds / decaySeconds)
    : (timeSeconds) => Math.exp(-timeSeconds / decaySeconds);
export function mixBufferAt(destination, source, startSeconds, gain, sampleRate) {
  let startSample = Math.round(startSeconds * sampleRate),
    sampleCount = Math.min(source.length, destination.length - startSample);
  for (let i = Math.max(0, -startSample); i < sampleCount; i++) destination[startSample + i] += source[i] * gain;
  return destination;
}
export function mixLoopingBufferAt(destination, source, startSeconds, gain, sampleRate) {
  let destinationLength = destination.length,
    writeIndex = Math.round(startSeconds * sampleRate) % destinationLength;
  if (writeIndex < 0) {
    writeIndex += destinationLength;
  }
  for (let i = 0; i < source.length; i++) {
    destination[writeIndex] += source[i] * gain;
    if (++writeIndex >= destinationLength) {
      writeIndex = 0;
    }
  }
  return destination;
}
export function bufferPeakLevel(buffer) {
  let peak = 0;
  for (let i = 0; i < buffer.length; i++) {
    let absoluteValue = Math.abs(buffer[i]);
    if (absoluteValue > peak) {
      peak = absoluteValue;
    }
  }
  return peak;
}
export function scaleBuffer(buffer, factor) {
  for (let i = 0; i < buffer.length; i++) buffer[i] *= factor;
  return buffer;
}
export function tanhSaturateBuffer(buffer, drive) {
  let normalization = 1 / Math.tanh(drive);
  for (let i = 0; i < buffer.length; i++) buffer[i] = Math.tanh(buffer[i] * drive) * normalization;
  return buffer;
}
export function fadeBufferEnds(buffer, sampleRate, fadeInSeconds, fadeOutSeconds) {
  let fadeInSamples = Math.min(buffer.length >> 1, Math.round(fadeInSeconds * sampleRate)),
    fadeOutSamples = Math.min(buffer.length >> 1, Math.round(fadeOutSeconds * sampleRate));
  for (let i = 0; i < fadeInSamples; i++) buffer[i] *= i / fadeInSamples;
  for (let j = 0; j < fadeOutSamples; j++) {
    let fade = j / fadeOutSamples;
    buffer[buffer.length - 1 - j] *= fade * fade;
  }
  return buffer;
}
export function createFilteredNoiseBurst(sampleRate, random, durationSeconds, decaySeconds, filters = {}) {
  let buffer = createNoiseBuffer(sampleRate, durationSeconds, random);
  if (filters.hp) {
    applyBiquadFilter(buffer, 'hp', filters.hp, 0.707, sampleRate);
  }
  if (filters.lp) {
    applyBiquadFilter(buffer, 'lp', filters.lp, 0.707, sampleRate);
  }
  if (filters.bp) {
    applyBiquadFilter(buffer, 'bp', filters.bp, filters.q || 1, sampleRate);
  }
  scaleBufferByEnvelope(buffer, sampleRate, createDecayEnvelope(decaySeconds, filters.att || 0));
  let peak = bufferPeakLevel(buffer);
  return peak > 0 ? scaleBuffer(buffer, 1 / peak) : buffer;
}
export function createSineSweep(
  sampleRate,
  durationSeconds,
  startFrequency,
  endFrequency,
  decaySeconds,
  amplitudeDecaySeconds,
  attackSeconds = 6e-4,
) {
  let buffer = allocateAudioSamples(sampleRate, durationSeconds),
    phase = 0;
  for (let i = 0; i < buffer.length; i++) {
    let timeSeconds = i / sampleRate;
    phase +=
      (twoPiRadians * (endFrequency + (startFrequency - endFrequency) * Math.exp(-timeSeconds / decaySeconds))) /
      sampleRate;
    buffer[i] =
      Math.sin(phase) * Math.exp(-timeSeconds / amplitudeDecaySeconds) * (1 - Math.exp(-timeSeconds / attackSeconds));
  }
  return buffer;
}
function createChirp(sampleRate, durationSeconds, startFrequency, endFrequency, fadeInOut = true) {
  let buffer = allocateAudioSamples(sampleRate, durationSeconds),
    phase = 0,
    sampleCount = buffer.length;
  for (let i = 0; i < sampleCount; i++) {
    let progress = i / sampleCount;
    phase += (twoPiRadians * startFrequency * Math.pow(endFrequency / startFrequency, progress)) / sampleRate;
    buffer[i] = Math.sin(phase) * (fadeInOut ? Math.sin(Math.PI * progress) : 1);
  }
  return buffer;
}
export function createDecayingPartials(sampleRate, durationSeconds, partials, random) {
  let buffer = allocateAudioSamples(sampleRate, durationSeconds);
  for (let [frequency, decaySeconds, amplitude] of partials) {
    if (frequency > sampleRate * 0.46) continue;
    let angularFrequency = (twoPiRadians * frequency) / sampleRate,
      phase = random ? random() * twoPiRadians : 0,
      decayPerSample = Math.exp(-1 / (decaySeconds * sampleRate)),
      currentAmplitude = amplitude;
    for (
      let i = 0;
      i < buffer.length &&
      ((buffer[i] += Math.sin(angularFrequency * i + phase) * currentAmplitude),
      (currentAmplitude *= decayPerSample),
      !(currentAmplitude < 1e-5));
      i++
    );
  }
  let fadeInSamples = Math.min(buffer.length, Math.round(4e-4 * sampleRate));
  for (let i = 0; i < fadeInSamples; i++) buffer[i] *= i / fadeInSamples;
  return buffer;
}
function createNoiseBurst(sampleRate, random, durationSeconds, grainCount, options = {}) {
  let buffer = allocateAudioSamples(sampleRate, durationSeconds),
    fromSeconds = options.from || 0,
    fallExponent = options.fall || 1;
  for (let i = 0; i < grainCount; i++) {
    let grainTime = fromSeconds + (durationSeconds - fromSeconds - 0.02) * Math.pow(random(), fallExponent),
      grainStartSample = Math.round(grainTime * sampleRate),
      grainLength = Math.round(
        audioRandomBetween(random, options.minLen || 0.001, options.maxLen || 0.004) * sampleRate,
      ),
      amplitude = audioRandomBetween(random, 0.2, 1) * (options.ampFall ? Math.exp(-grainTime / options.ampFall) : 1);
    for (let i = 0; i < grainLength && grainStartSample + i < buffer.length; i++)
      buffer[grainStartSample + i] += (random() * 2 - 1) * amplitude * Math.exp((-4 * i) / grainLength);
  }
  return (
    options.hp && applyBiquadFilter(buffer, 'hp', options.hp, 0.707, sampleRate),
    options.lp && applyBiquadFilter(buffer, 'lp', options.lp, 0.707, sampleRate),
    options.bp && applyBiquadFilter(buffer, 'bp', options.bp, options.q || 1, sampleRate),
    buffer
  );
}
function crossfadeBuffers(buffer, overlapSamples, equalPower) {
  let outputLength = buffer.length - overlapSamples,
    result = new Float32Array(overlapSamples);
  result.set(buffer.subarray(0, overlapSamples));
  for (let i = 0; i < outputLength; i++) {
    let position = (i + 0.5) / outputLength,
      firstWeight = equalPower ? Math.sin((position * Math.PI) / 2) : position,
      secondWeight = equalPower ? Math.cos((position * Math.PI) / 2) : 1 - position;
    result[i] = buffer[i] * firstWeight + buffer[overlapSamples + i] * secondWeight;
  }
  return result;
}
function renderFadingNoiseLoop(sampleRate, durationSeconds, random, filter, tailSeconds = 0.4) {
  let buffer = createNoiseBuffer(sampleRate, durationSeconds + tailSeconds, random);
  return (filter(buffer), crossfadeBuffers(buffer, Math.round(sampleRate * durationSeconds), true));
}
export function mixBuffers(sampleCount, ...layers) {
  let result = new Float32Array(sampleCount);
  for (let [buffer, gain] of layers)
    for (let i = 0; i < Math.min(sampleCount, buffer.length); i++) result[i] += buffer[i] * gain;
  return result;
}
export function rifleShotSound(sampleRate, random, variant) {
  let pitchFactor = [1, 0.955, 1.045, 0.985][variant & 3],
    brightnessFactor = [1, 1.12, 0.9, 1.05][variant & 3],
    buffer = allocateAudioSamples(sampleRate, 0.32);
  mixBufferAt(
    buffer,
    createFilteredNoiseBurst(sampleRate, random, 0.012, 0.0011, { hp: 2600 * brightnessFactor }),
    0,
    2.6,
    sampleRate,
  );
  mixBufferAt(
    buffer,
    createFilteredNoiseBurst(sampleRate, random, 0.02, 0.003, { hp: 1200, lp: 8e3 }),
    2e-4,
    1.2,
    sampleRate,
  );
  mixBufferAt(
    buffer,
    createSineSweep(sampleRate, 0.11, 160 * pitchFactor, 45 * pitchFactor, 0.024, 0.03, 0.003),
    0,
    0.62,
    sampleRate,
  );
  mixBufferAt(
    buffer,
    createFilteredNoiseBurst(sampleRate, random, 0.22, 0.03, {
      hp: 300 * pitchFactor,
      lp: 2500 * pitchFactor * brightnessFactor,
      att: 0.0012,
    }),
    0,
    1.5,
    sampleRate,
  );
  mixBufferAt(
    buffer,
    createFilteredNoiseBurst(sampleRate, random, 0.09, 0.016, { bp: 760 * pitchFactor, q: 2.2, att: 0.001 }),
    0,
    0.9,
    sampleRate,
  );
  mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.16, 0.04, { hp: 4800 }), 0.001, 0.34, sampleRate);
  let crackDelaySeconds = 0.035 + (variant - 1.5) * 0.0015;
  return (
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.05,
        [
          [2150 * pitchFactor, 0.007, 1],
          [3420 * pitchFactor, 0.006, 0.7],
          [5230, 0.004, 0.5],
          [880 * pitchFactor, 0.012, 0.5],
        ],
        random,
      ),
      crackDelaySeconds,
      0.26,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.012, 0.002, { bp: 3100, q: 1.2 }),
      crackDelaySeconds,
      0.3,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.05,
        [
          [1780 * pitchFactor, 0.008, 1],
          [2890 * pitchFactor, 0.006, 0.6],
          [640 * pitchFactor, 0.02, 0.5],
        ],
        random,
      ),
      crackDelaySeconds + 0.027,
      0.17,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.01, 0.002, { bp: 2400, q: 1.2 }),
      crackDelaySeconds + 0.027,
      0.16,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.2,
        [
          [712 * pitchFactor, 0.05, 1],
          [1466 * pitchFactor, 0.03, 0.4],
        ],
        random,
      ),
      crackDelaySeconds + 0.03,
      0.035,
      sampleRate,
    ),
    tanhSaturateBuffer(scaleBuffer(buffer, 0.46), 1.5)
  );
}
export function pistolShotSound(sampleRate, random, variant) {
  let pitchFactor = [1, 0.96, 1.04, 0.98][variant & 3],
    brightnessFactor = [1, 1.15, 0.88, 1.06][variant & 3],
    buffer = allocateAudioSamples(sampleRate, 0.26);
  mixBufferAt(
    buffer,
    createFilteredNoiseBurst(sampleRate, random, 0.008, 0.0008, { hp: 3800 * brightnessFactor }),
    0,
    2.8,
    sampleRate,
  );
  mixBufferAt(
    buffer,
    createFilteredNoiseBurst(sampleRate, random, 0.04, 0.0035, { hp: 1e3, lp: 9500 }),
    2e-4,
    1.3,
    sampleRate,
  );
  mixBufferAt(
    buffer,
    createSineSweep(sampleRate, 0.055, 250 * pitchFactor, 95 * pitchFactor, 0.012, 0.016, 8e-4),
    0,
    0.5,
    sampleRate,
  );
  mixBufferAt(
    buffer,
    createFilteredNoiseBurst(sampleRate, random, 0.065, 0.016, {
      hp: 750 * pitchFactor,
      lp: 5400 * pitchFactor * brightnessFactor,
      att: 9e-4,
    }),
    0,
    0.8,
    sampleRate,
  );
  return (
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.035,
        [
          [3150 * pitchFactor, 0.005, 1],
          [4900 * pitchFactor, 0.004, 0.6],
          [1250 * pitchFactor, 0.009, 0.45],
        ],
        random,
      ),
      0.003,
      0.32,
      sampleRate,
    ),
    tanhSaturateBuffer(scaleBuffer(buffer, 0.5), 1.4)
  );
}
export function rifleTailOutSound(sampleRate, random, isRight) {
  let buildChannel = (channelRandom) => {
      let random = createAudioRandom(channelRandom),
        buffer = allocateAudioSamples(sampleRate, 1.55),
        echoes = isRight
          ? [
              [0.058, 0.5, 4200],
              [0.097, 0.4, 3300],
              [0.139, 0.28, 2500],
              [0.176, 0.2, 1900],
              [0.262, 0.1, 1300],
            ]
          : [
              [0.066, 0.52, 4600],
              [0.088, 0.34, 3600],
              [0.124, 0.3, 2700],
              [0.169, 0.22, 2e3],
              [0.231, 0.12, 1400],
            ];
      for (let [echoTime, echoGain, lowPassFrequency] of echoes)
        mixBufferAt(
          buffer,
          createFilteredNoiseBurst(sampleRate, random, 0.09, 0.016, { hp: 420, lp: lowPassFrequency }),
          echoTime + audioRandomBetween(random, -0.004, 0.004),
          echoGain * audioRandomBetween(random, 0.8, 1.1),
          sampleRate,
        );
      let tailNoise = createNoiseBuffer(sampleRate, 1.5, random);
      filterWithSweep(tailNoise, 'lp', createExponentialSweepCurve(3400, 380, 0.6), 0.6, sampleRate);
      applyBiquadFilter(tailNoise, 'hp', 130, 0.7, sampleRate);
      mixBufferAt(
        buffer,
        scaleBufferByEnvelope(tailNoise, sampleRate, createDecayEnvelope(0.3, 0.05)),
        0.03,
        0.55,
        sampleRate,
      );
      let deepTailNoise = createNoiseBuffer(sampleRate, 1.2, random);
      return (
        applyBiquadFilter(deepTailNoise, 'lp', 150, 0.7, sampleRate),
        mixBufferAt(
          buffer,
          scaleBufferByEnvelope(deepTailNoise, sampleRate, createDecayEnvelope(0.26, 0.03)),
          0.02,
          0.9,
          sampleRate,
        ),
        buffer
      );
    },
    seed = Math.floor(random() * 1e9);
  return [buildChannel(seed), buildChannel(seed + 77)];
}
export function* rifleTailInSound(sampleRate, random, isRight) {
  let buildChannel = function* (channelRandom) {
      let random = createAudioRandom(channelRandom),
        buffer = allocateAudioSamples(sampleRate, 2.3),
        tailNoise = createNoiseBuffer(sampleRate, 2.25, random);
      filterWithSweep(tailNoise, 'lp', createExponentialSweepCurve(2400, 260, 0.5), 0.7, sampleRate);
      mixBufferAt(
        buffer,
        scaleBufferByEnvelope(tailNoise, sampleRate, createDecayEnvelope(0.42, 0.012)),
        0.008,
        0.6,
        sampleRate,
      );
      for (let [frequency, gain] of [
        [54, 1],
        [81, 0.8],
        [117, 0.6],
        [163, 0.45],
        [228, 0.3],
      ]) {
        let resonanceNoise = createNoiseBuffer(sampleRate, 2.2, random);
        applyBiquadFilter(resonanceNoise, 'bp', frequency * (isRight ? 1.06 : 1), 9, sampleRate);
        mixBufferAt(
          buffer,
          scaleBufferByEnvelope(resonanceNoise, sampleRate, createDecayEnvelope(0.5, 0.02)),
          0.01,
          gain * 2.4,
          sampleRate,
        );
        yield;
      }
      let crackDelaySeconds = isRight ? 0.051 : 0.044;
      for (let i = 1; i < 9; i++)
        mixBufferAt(
          buffer,
          createFilteredNoiseBurst(sampleRate, random, 0.05, 0.009, { hp: 500, lp: 3800 / (1 + i * 0.35) }),
          crackDelaySeconds * i + audioRandomBetween(random, -0.003, 0.003),
          0.42 * Math.pow(0.74, i),
          sampleRate,
        );
      return buffer;
    },
    seed = Math.floor(random() * 1e9);
  return [yield* buildChannel(seed), yield* buildChannel(seed + 131)];
}
export function rifleDrySound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 0.13);
  return (
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.05,
        [
          [2840, 0.004, 1],
          [4130, 0.004, 0.7],
          [6320, 0.003, 0.5],
          [1210, 0.008, 0.4],
        ],
        random,
      ),
      0,
      0.7,
      sampleRate,
    ),
    mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.006, 0.0012, { hp: 2e3 }), 0, 0.6, sampleRate),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.08,
        [
          [930, 0.018, 1],
          [1870, 0.012, 0.5],
        ],
        random,
      ),
      0.016,
      0.16,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.004, 0.001, { hp: 3e3 }),
      0.018,
      0.2,
      sampleRate,
    ),
    buffer
  );
}
function createDecoyNoiseBurst(sampleRate, random, durationSeconds, startFrequency, endFrequency, stutterRateHz) {
  let buffer = createNoiseBuffer(sampleRate, durationSeconds, random);
  filterWithSweep(buffer, 'bp', createExponentialSweepCurve(startFrequency, endFrequency), 1.6, sampleRate);
  let amplitude = 0.5,
    targetAmplitude = 0.5;
  for (let i = 0; i < buffer.length; i++) {
    if (i % Math.round(sampleRate / stutterRateHz) === 0) {
      targetAmplitude = 0.25 + random() * 0.75;
    }
    amplitude += (targetAmplitude - amplitude) * 0.02;
    let progress = i / buffer.length;
    buffer[i] *= amplitude * Math.sin(Math.PI * Math.pow(progress, 0.7));
  }
  return buffer;
}
export function reloadMagoutSound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 0.46);
  return (
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.03,
        [
          [3300, 0.004, 1],
          [5100, 0.003, 0.6],
        ],
        random,
      ),
      0.004,
      0.45,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.005, 0.001, { hp: 2500 }),
      0.004,
      0.35,
      sampleRate,
    ),
    mixBufferAt(buffer, createDecoyNoiseBurst(sampleRate, random, 0.17, 1700, 3400, 190), 0.03, 0.5, sampleRate),
    mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.06, 0.012, { lp: 950 }), 0.2, 0.8, sampleRate),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.12,
        [
          [415, 0.03, 1],
          [1140, 0.018, 0.6],
          [2290, 0.01, 0.4],
          [3470, 0.006, 0.25],
        ],
        random,
      ),
      0.2,
      0.42,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.08, 0.02, { bp: 2600, q: 0.8 }),
      0.215,
      0.14,
      sampleRate,
    ),
    buffer
  );
}
export function reloadMaginSound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 0.5);
  return (
    mixBufferAt(buffer, createDecoyNoiseBurst(sampleRate, random, 0.14, 1250, 2900, 240), 0, 0.55, sampleRate),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.03,
        [
          [2600, 0.004, 1],
          [4300, 0.003, 0.5],
        ],
        random,
      ),
      0.05,
      0.2,
      sampleRate,
    ),
    mixBufferAt(buffer, createSineSweep(sampleRate, 0.07, 190, 88, 0.02, 0.022), 0.15, 0.8, sampleRate),
    mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.05, 0.008, { lp: 1600 }), 0.15, 0.8, sampleRate),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.1,
        [
          [655, 0.024, 1],
          [1710, 0.014, 0.6],
          [3120, 0.008, 0.4],
        ],
        random,
      ),
      0.15,
      0.4,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.04,
        [
          [3650, 0.005, 1],
          [5600, 0.004, 0.6],
          [2100, 0.007, 0.5],
        ],
        random,
      ),
      0.187,
      0.42,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.005, 0.001, { hp: 3e3 }),
      0.187,
      0.36,
      sampleRate,
    ),
    buffer
  );
}
export function reloadBoltSound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 0.38);
  mixBufferAt(
    buffer,
    createDecayingPartials(
      sampleRate,
      0.03,
      [
        [2900, 0.005, 1],
        [4600, 0.004, 0.6],
      ],
      random,
    ),
    0,
    0.3,
    sampleRate,
  );
  mixBufferAt(
    buffer,
    createFilteredNoiseBurst(sampleRate, random, 0.03, 0.01, { bp: 2200, q: 0.8 }),
    0.004,
    0.25,
    sampleRate,
  );
  let boltDelaySeconds = 0.03;
  return (
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.02, 0.004, { hp: 1200 }),
      boltDelaySeconds,
      1,
      sampleRate,
    ),
    mixBufferAt(buffer, createSineSweep(sampleRate, 0.06, 230, 105, 0.012, 0.018), boltDelaySeconds, 0.8, sampleRate),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.15,
        [
          [1310, 0.03, 1],
          [2460, 0.024, 0.8],
          [3920, 0.016, 0.6],
          [5640, 0.01, 0.45],
          [7900, 0.006, 0.3],
        ],
        random,
      ),
      boltDelaySeconds,
      0.36,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.3,
        [
          [722, 0.075, 1],
          [1451, 0.05, 0.35],
        ],
        random,
      ),
      boltDelaySeconds + 0.002,
      0.1,
      sampleRate,
    ),
    tanhSaturateBuffer(buffer, 1.3)
  );
}
export function shellBounceSound(sampleRate, random, variant) {
  let buffer = allocateAudioSamples(sampleRate, 0.55),
    pitchFactor = [1, 1.09, 0.93][variant % 3],
    bounceTime = 0,
    bounceGain = 1,
    bounceCount = 2 + (variant !== 1 ? 1 : 0);
  for (let i = 0; i < bounceCount; i++) {
    let partialPitchFactor = pitchFactor * audioRandomBetween(random, 0.96, 1.05);
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.22,
        [
          [4180 * partialPitchFactor, audioRandomBetween(random, 0.03, 0.055), 1],
          [6830 * partialPitchFactor, 0.03, 0.7],
          [9760 * partialPitchFactor, 0.02, 0.5],
          [11900 * partialPitchFactor, 0.012, 0.3],
          [2470 * partialPitchFactor, 0.012, 0.3],
        ],
        random,
      ),
      bounceTime,
      bounceGain * 0.5,
      sampleRate,
    );
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.004, 8e-4, { hp: 3500 }),
      bounceTime,
      bounceGain * 0.5,
      sampleRate,
    );
    bounceTime += audioRandomBetween(random, 0.085, 0.15) * (i ? 0.75 : 1);
    bounceGain *= audioRandomBetween(random, 0.45, 0.62);
  }
  return buffer;
}
export function stepConcreteSound(sampleRate, random, variant) {
  let buffer = allocateAudioSamples(sampleRate, 0.3),
    pitchFactor = [1, 1.07, 0.94, 1.03][variant & 3];
  mixBufferAt(
    buffer,
    createSineSweep(sampleRate, 0.06, 112 * pitchFactor, 58 * pitchFactor, 0.018, 0.02, 0.002),
    0,
    0.75,
    sampleRate,
  );
  mixBufferAt(
    buffer,
    createFilteredNoiseBurst(sampleRate, random, 0.06, 0.016, { lp: 720 * pitchFactor }),
    0,
    0.9,
    sampleRate,
  );
  mixBufferAt(
    buffer,
    createFilteredNoiseBurst(sampleRate, random, 0.1, 0.028, { bp: 2500 * pitchFactor, q: 0.7, att: 0.004 }),
    0.012,
    0.22,
    sampleRate,
  );
  let gravelNoise = createFilteredNoiseBurst(sampleRate, random, 0.2, 0.05, { hp: 3800, att: 0.01 }),
    amplitude = 1;
  for (let i = 0; i < gravelNoise.length; i++) {
    if (i % 70 === 0) {
      amplitude = 0.3 + random() * 0.7;
    }
    gravelNoise[i] *= amplitude;
  }
  return (mixBufferAt(buffer, gravelNoise, 0.02, 0.16, sampleRate), buffer);
}
function createSplashStep(sampleRate, random, durationSeconds, intensity) {
  let buffer = allocateAudioSamples(sampleRate, durationSeconds),
    noise = createNoiseBuffer(sampleRate, durationSeconds * 0.9, random);
  filterWithSweep(noise, 'bp', createExponentialSweepCurve(1500, 520), 0.8, sampleRate);
  mixBufferAt(
    buffer,
    scaleBufferByEnvelope(noise, sampleRate, createDecayEnvelope(0.085 * intensity, 0.007)),
    0,
    0.9,
    sampleRate,
  );
  mixBufferAt(
    buffer,
    createFilteredNoiseBurst(sampleRate, random, durationSeconds * 0.8, 0.07 * intensity, { hp: 3e3, att: 0.012 }),
    0.01,
    0.25,
    sampleRate,
  );
  let dropletCount = Math.round(5 * intensity);
  for (let i = 0; i < dropletCount; i++) {
    let frequency = audioRandomBetween(random, 500, 1700);
    mixBufferAt(
      buffer,
      createChirp(
        sampleRate,
        audioRandomBetween(random, 0.008, 0.02),
        frequency,
        frequency * audioRandomBetween(random, 1.3, 1.9),
      ),
      audioRandomBetween(random, 0.03, durationSeconds * 0.6),
      audioRandomBetween(random, 0.1, 0.3),
      sampleRate,
    );
  }
  return buffer;
}
export function stepWaterSound(sampleRate, random, intensity) {
  let buffer = createSplashStep(sampleRate, random, 0.46, 1 + intensity * 0.08);
  return (
    mixBufferAt(buffer, createSineSweep(sampleRate, 0.06, 100, 55, 0.02, 0.02, 0.002), 0, 0.5, sampleRate), buffer
  );
}
export function stepMetalSound(sampleRate, random, variant) {
  let buffer = allocateAudioSamples(sampleRate, 0.38),
    pitchFactor = [1, 1.08, 0.92][variant % 3];
  return (
    mixBufferAt(buffer, createSineSweep(sampleRate, 0.06, 120, 62, 0.018, 0.02, 0.002), 0, 0.6, sampleRate),
    mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.04, 0.008, { lp: 2400 }), 0, 0.6, sampleRate),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.36,
        [
          [178 * pitchFactor, 0.09, 1],
          [412 * pitchFactor, 0.075, 0.8],
          [733 * pitchFactor, 0.06, 0.55],
          [1214 * pitchFactor, 0.045, 0.4],
          [1958 * pitchFactor, 0.03, 0.3],
          [3130 * pitchFactor, 0.016, 0.18],
        ],
        random,
      ),
      0.001,
      0.3,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.08, 0.02, { bp: 3e3, q: 0.8, att: 0.003 }),
      0.01,
      0.1,
      sampleRate,
    ),
    buffer
  );
}
export function landingSound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 0.45);
  mixBufferAt(buffer, createSineSweep(sampleRate, 0.14, 124, 44, 0.03, 0.045, 0.002), 0, 1, sampleRate);
  mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.14, 0.035, { lp: 520 }), 0, 1, sampleRate);
  mixBufferAt(
    buffer,
    createFilteredNoiseBurst(sampleRate, random, 0.2, 0.06, { bp: 1500, q: 0.7, att: 0.01 }),
    0.01,
    0.16,
    sampleRate,
  );
  for (let debrisDelaySeconds of [0.022, 0.05, 0.088])
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.012, 0.003, { bp: audioRandomBetween(random, 2200, 4200), q: 2 }),
      debrisDelaySeconds,
      audioRandomBetween(random, 0.1, 0.22),
      sampleRate,
    );
  return (
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.2, 0.05, { hp: 3500, att: 0.01 }),
      0.015,
      0.1,
      sampleRate,
    ),
    tanhSaturateBuffer(buffer, 1.2)
  );
}
export function jumpSound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 0.26);
  return (
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.2, 0.05, { bp: 900, q: 0.7, att: 0.02 }),
      0,
      0.6,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.1, 0.025, { bp: 2600, q: 0.8, att: 0.004 }),
      0.005,
      0.35,
      sampleRate,
    ),
    mixBufferAt(buffer, createSineSweep(sampleRate, 0.05, 95, 60, 0.02, 0.018, 0.003), 0, 0.4, sampleRate),
    buffer
  );
}
export function hurtSound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 0.5);
  return (
    mixBufferAt(buffer, createSineSweep(sampleRate, 0.25, 92, 38, 0.04, 0.06, 0.0015), 0, 1.1, sampleRate),
    mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.2, 0.04, { lp: 320 }), 0, 1.2, sampleRate),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.06, 0.01, { bp: 820, q: 1 }),
      0,
      0.55,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.03, 0.004, { hp: 1800, lp: 5e3 }),
      0,
      0.2,
      sampleRate,
    ),
    tanhSaturateBuffer(buffer, 1.6)
  );
}
export function earRingSound(sampleRate) {
  let buffer = allocateAudioSamples(sampleRate, 2.4);
  for (let i = 0; i < buffer.length; i++) {
    let timeSeconds = i / sampleRate;
    buffer[i] =
      (Math.sin(twoPiRadians * 3150 * timeSeconds) +
        0.7 * Math.sin(twoPiRadians * 4013 * timeSeconds + 1) +
        0.35 * Math.sin(twoPiRadians * 5310 * timeSeconds + 2)) *
      (1 - Math.exp(-timeSeconds / 0.12)) *
      Math.exp(-timeSeconds / 0.55);
  }
  return buffer;
}
export function impactMetalSound(sampleRate, random, variant) {
  let buffer = allocateAudioSamples(sampleRate, 0.5),
    baseFrequency = [640, 880, 745][variant % 3] * audioRandomBetween(random, 0.97, 1.03);
  return (
    mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.015, 0.003, { hp: 1500 }), 0, 1, sampleRate),
    mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.04, 0.008, { lp: 1800 }), 0, 0.6, sampleRate),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.48,
        [1, 1.58, 2.24, 2.92, 3.71, 4.93, 6.31, 8.1].map((ratio, index) => [
          baseFrequency * ratio,
          0.13 / (1 + index * 0.55),
          1 / (1 + index * 0.5),
        ]),
        random,
      ),
      5e-4,
      0.42,
      sampleRate,
    ),
    buffer
  );
}
export function impactConcreteSound(sampleRate, random, variant) {
  let buffer = allocateAudioSamples(sampleRate, 0.36),
    pitchFactor = [1, 1.1, 0.9][variant % 3];
  return (
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.06, 0.013, { lp: 950 * pitchFactor }),
      0,
      1.1,
      sampleRate,
    ),
    mixBufferAt(buffer, createSineSweep(sampleRate, 0.05, 150 * pitchFactor, 70, 0.012, 0.016), 0, 0.6, sampleRate),
    mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.012, 0.002, { hp: 2e3 }), 0, 0.6, sampleRate),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.12, 0.024, { bp: 3500 * pitchFactor, q: 0.7 }),
      0.003,
      0.3,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createNoiseBurst(sampleRate, random, 0.34, 16, { from: 0.03, fall: 1.8, hp: 1800, ampFall: 0.1 }),
      0,
      0.35,
      sampleRate,
    ),
    buffer
  );
}
export function impactWoodSound(sampleRate, random, isHeavy) {
  let buffer = allocateAudioSamples(sampleRate, 0.26),
    pitchFactor = isHeavy ? 1.14 : 1;
  return (
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.2,
        [
          [238 * pitchFactor, 0.03, 1],
          [512 * pitchFactor, 0.022, 0.8],
          [893 * pitchFactor, 0.016, 0.6],
          [1410 * pitchFactor, 0.01, 0.4],
        ],
        random,
      ),
      0,
      0.6,
      sampleRate,
    ),
    mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.03, 0.006, { lp: 2100 }), 0, 0.8, sampleRate),
    mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.01, 0.002, { hp: 3e3 }), 0, 0.5, sampleRate),
    mixBufferAt(
      buffer,
      createNoiseBurst(sampleRate, random, 0.2, 6, { from: 0.01, fall: 2, bp: 2600, q: 1.5 }),
      0,
      0.3,
      sampleRate,
    ),
    buffer
  );
}
export function impactWaterSound(sampleRate, random, intensity) {
  let buffer = createSplashStep(sampleRate, random, 0.5, 0.8 + intensity * 0.2);
  return (mixBufferAt(buffer, createChirp(sampleRate, 0.035, 420, 1150), 0, 0.5, sampleRate), buffer);
}
export function impactEnemySound(sampleRate, random, variant) {
  let buffer = allocateAudioSamples(sampleRate, 0.3),
    pitchFactor = [1, 1.12, 0.9][variant % 3];
  mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.03, 0.007, { hp: 4e3 }), 0, 0.9, sampleRate);
  mixBufferAt(
    buffer,
    createDecayingPartials(
      sampleRate,
      0.12,
      [
        [2920 * pitchFactor, 0.022, 1],
        [4730 * pitchFactor, 0.018, 0.8],
        [7310 * pitchFactor, 0.012, 0.6],
        [1180 * pitchFactor, 0.03, 0.5],
      ],
      random,
    ),
    0,
    0.4,
    sampleRate,
  );
  mixBufferAt(
    buffer,
    createFilteredNoiseBurst(sampleRate, random, 0.05, 0.012, { bp: 320 * pitchFactor, q: 1.5 }),
    0,
    0.9,
    sampleRate,
  );
  let gatedNoise = createNoiseBuffer(sampleRate, 0.06, random);
  applyBiquadFilter(gatedNoise, 'bp', 2400, 1, sampleRate);
  for (let i = 0; i < gatedNoise.length; i++) {
    let timeSeconds = i / sampleRate;
    gatedNoise[i] *= (Math.sin(twoPiRadians * 118 * timeSeconds) > 0.2 ? 1 : 0.1) * Math.exp(-timeSeconds / 0.02);
  }
  return (
    mixBufferAt(buffer, gatedNoise, 0.004, 0.5, sampleRate),
    mixBufferAt(
      buffer,
      createNoiseBurst(sampleRate, random, 0.28, 10, { from: 0.02, fall: 1.6, hp: 5e3, ampFall: 0.08 }),
      0,
      0.3,
      sampleRate,
    ),
    buffer
  );
}
export function impactGlassSound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 0.45);
  mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.01, 0.002, { hp: 2500 }), 0, 1, sampleRate);
  for (let i = 0; i < 9; i++) {
    let frequency = audioRandomBetween(random, 3200, 9500);
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.1,
        [
          [frequency, audioRandomBetween(random, 0.01, 0.03), 1],
          [frequency * 1.47, 0.01, 0.5],
        ],
        random,
      ),
      Math.pow(random(), 2) * 0.3,
      audioRandomBetween(random, 0.1, 0.35),
      sampleRate,
    );
  }
  return buffer;
}
export function ricochetSound(sampleRate, random, variant) {
  let buffer = allocateAudioSamples(sampleRate, 0.75),
    endFrequency = [3300, 2700, 3900][variant % 3],
    startFrequency = [820, 1100, 700][variant % 3],
    phase = 0,
    noise = createNoiseBuffer(sampleRate, 0.75, random);
  for (let i = 0; i < buffer.length; i++) {
    let timeSeconds = i / sampleRate,
      frequency = startFrequency + (endFrequency - startFrequency) * Math.exp(-timeSeconds / 0.16),
      wobble = 1 + 0.035 * Math.sin(twoPiRadians * (18 + 30 * timeSeconds) * timeSeconds);
    phase += (twoPiRadians * frequency * wobble) / sampleRate;
    buffer[i] =
      (Math.sin(phase) + 0.3 * Math.sin(2 * phase)) *
      (1 - Math.exp(-timeSeconds / 0.004)) *
      Math.exp(-timeSeconds / 0.19);
  }
  return (
    filterWithSweep(
      noise,
      'bp',
      (position) => startFrequency + (endFrequency - startFrequency) * Math.exp((-position * 0.75) / 0.16),
      6,
      sampleRate,
    ),
    mixBufferAt(buffer, scaleBufferByEnvelope(noise, sampleRate, createDecayEnvelope(0.15, 0.003)), 0, 1.6, sampleRate),
    mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.01, 0.002, { hp: 2500 }), 0, 0.7, sampleRate),
    buffer
  );
}
export function bulletWhizSound(sampleRate, random, variant) {
  let buffer = allocateAudioSamples(sampleRate, 0.3),
    noise = createNoiseBuffer(sampleRate, 0.28, random),
    startFrequency = [5200, 4300, 6100][variant % 3],
    endFrequency = [1300, 1e3, 1700][variant % 3];
  filterWithSweep(noise, 'bp', createExponentialSweepCurve(startFrequency, endFrequency, 0.8), 3.5, sampleRate);
  for (let i = 0; i < noise.length; i++) {
    let envelopePosition = (i / sampleRate - 0.05) / (i / sampleRate < 0.05 ? 0.018 : 0.05);
    noise[i] *= Math.exp(-envelopePosition * envelopePosition);
  }
  mixBufferAt(buffer, noise, 0, 1, sampleRate);
  mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.006, 8e-4, { hp: 3e3 }), 0.048, 0.25, sampleRate);
  let whistle = createChirp(sampleRate, 0.2, startFrequency * 0.5, endFrequency * 0.6);
  return (mixBufferAt(buffer, whistle, 0, 0.03, sampleRate), buffer);
}
var quantizeToGrid = (value, gridSize) => Math.round(value * gridSize) / gridSize;
export function* gullRotorLoopSound(sampleRate, random) {
  let sampleCount = sampleRate * 2,
    buffer = new Float32Array(sampleCount),
    rotorPairs = [
      [184, 2.5],
      [207.5, 3.5],
      [233, 2],
      [258.5, 4.5],
    ];
  for (let [frequency, beatRate] of rotorPairs) {
    let quantizedFrequency = quantizeToGrid(frequency, 2),
      quantizedBeatRate = quantizeToGrid(beatRate, 2),
      phase = random() * twoPiRadians,
      beatPhase = random() * twoPiRadians;
    for (let i = 0; i < sampleCount; i++) {
      let timeSeconds = i / sampleRate,
        angle = twoPiRadians * quantizedFrequency * timeSeconds + phase;
      buffer[i] +=
        (Math.sin(angle) +
          0.5 * Math.sin(2 * angle + 1) +
          0.3 * Math.sin(3 * angle + 2) +
          0.16 * Math.sin(4 * angle) +
          0.08 * Math.sin(6 * angle)) *
        (0.72 + 0.28 * Math.sin(twoPiRadians * quantizedBeatRate * timeSeconds + beatPhase)) *
        0.25;
    }
    yield;
  }
  let noiseLoop = renderFadingNoiseLoop(
      sampleRate,
      2,
      random,
      (loopBuffer) => {
        applyBiquadFilter(loopBuffer, 'hp', 1100, 0.7, sampleRate);
        applyBiquadFilter(loopBuffer, 'lp', 5200, 0.7, sampleRate);
      },
      0.25,
    ),
    tremoloRate = quantizeToGrid(46, 2);
  for (let i = 0; i < sampleCount; i++)
    buffer[i] += noiseLoop[i] * (0.55 + 0.45 * Math.sin((twoPiRadians * tremoloRate * i) / sampleRate)) * 0.5;
  return buffer;
}
export function houndServoLoopSound(sampleRate, random) {
  let sampleCount = sampleRate * 2,
    buffer = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    let timeSeconds = i / sampleRate,
      wobble = 1.1 * Math.sin(twoPiRadians * 0.5 * timeSeconds) + 0.5 * Math.sin(twoPiRadians * 1.5 * timeSeconds + 1),
      phase = twoPiRadians * 310 * timeSeconds + wobble,
      amplitude = 0.7 + 0.3 * Math.sin(twoPiRadians * 1.5 * timeSeconds),
      output =
        (Math.sin(phase) + 0.45 * Math.sin(2 * phase + wobble) + 0.2 * Math.sin(4 * phase + 0.5)) * 0.3 * amplitude,
      lowPhase = twoPiRadians * 62 * timeSeconds;
    output +=
      (Math.sin(lowPhase) +
        0.5 * Math.sin(2 * lowPhase) +
        0.33 * Math.sin(3 * lowPhase) +
        0.2 * Math.sin(5 * lowPhase)) *
      0.28;
    buffer[i] = output;
  }
  let noiseLoop = renderFadingNoiseLoop(
    sampleRate,
    2,
    random,
    (loopBuffer) => {
      applyBiquadFilter(loopBuffer, 'hp', 2800, 0.7, sampleRate);
      applyBiquadFilter(loopBuffer, 'lp', 7e3, 0.7, sampleRate);
    },
    0.25,
  );
  for (let i = 0; i < sampleCount; i++)
    buffer[i] += noiseLoop[i] * 0.12 * (0.6 + 0.4 * Math.sin((twoPiRadians * 1.5 * i) / sampleRate + 2));
  return buffer;
}
export function relayHumLoopSound(sampleRate, random) {
  let sampleCount = sampleRate * 2,
    buffer = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    let timeSeconds = i / sampleRate,
      phase = twoPiRadians * 50 * timeSeconds;
    buffer[i] =
      (Math.sin(phase) * 0.5 +
        Math.sin(2 * phase + 0.4) +
        0.5 * Math.sin(3 * phase + 1) +
        0.3 * Math.sin(4 * phase) +
        0.22 * Math.sin(6 * phase + 2) +
        0.12 * Math.sin(10 * phase)) *
        0.3 *
        (0.9 + 0.1 * Math.sin(twoPiRadians * 0.5 * timeSeconds)) +
      Math.sin(twoPiRadians * 4100 * timeSeconds) * 0.012 * (0.6 + 0.4 * Math.sin(twoPiRadians * 1 * timeSeconds)) +
      Math.sin(twoPiRadians * 1250 * timeSeconds + 0.6 * Math.sin(twoPiRadians * 2 * timeSeconds)) * 0.02;
  }
  let noiseLoop = renderFadingNoiseLoop(
    sampleRate,
    2,
    random,
    (loopBuffer) => applyBiquadFilter(loopBuffer, 'bp', 2100, 1.2, sampleRate),
    0.25,
  );
  for (let i = 0; i < sampleCount; i++)
    buffer[i] += noiseLoop[i] * 0.16 * Math.pow(0.5 + 0.5 * Math.sin((twoPiRadians * 100 * i) / sampleRate), 3);
  return buffer;
}
export function gullFireSound(sampleRate, random, variant) {
  let buffer = allocateAudioSamples(sampleRate, 0.3),
    pitchFactor = variant ? 1.07 : 1,
    sawPhase = 0;
  mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.008, 0.0012, { hp: 3200 }), 0, 1.1, sampleRate);
  let buzzBuffer = allocateAudioSamples(sampleRate, 0.12);
  for (let i = 0; i < buzzBuffer.length; i++) {
    let timeSeconds = i / sampleRate,
      frequency = (380 + 620 * Math.exp(-timeSeconds / 0.018)) * pitchFactor;
    sawPhase += frequency / sampleRate;
    let output = 2 * (sawPhase - Math.floor(sawPhase)) - 1;
    buzzBuffer[i] =
      (output + 0.5 * Math.sign(Math.sin(twoPiRadians * sawPhase * 2.02))) * Math.exp(-timeSeconds / 0.024);
  }
  return (
    applyBiquadFilter(buzzBuffer, 'bp', 1500 * pitchFactor, 0.9, sampleRate),
    mixBufferAt(buffer, buzzBuffer, 0, 1.5, sampleRate),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.08, 0.014, { bp: 2400 * pitchFactor, q: 1.4 }),
      0,
      0.7,
      sampleRate,
    ),
    mixBufferAt(buffer, createSineSweep(sampleRate, 0.05, 240, 120, 0.012, 0.014), 0, 0.5, sampleRate),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.05,
        [
          [3400 * pitchFactor, 0.006, 1],
          [5200, 0.005, 0.6],
          [1900, 0.008, 0.5],
        ],
        random,
      ),
      0.021,
      0.2,
      sampleRate,
    ),
    mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.15, 0.04, { hp: 6e3 }), 0.002, 0.1, sampleRate),
    tanhSaturateBuffer(scaleBuffer(buffer, 0.6), 1.6)
  );
}
export function houndFireSound(sampleRate, random, variant) {
  let buffer = allocateAudioSamples(sampleRate, 0.48),
    pitchFactor = variant ? 0.94 : 1;
  return (
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.012, 0.002, { hp: 1500, lp: 6e3 }),
      0,
      0.7,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createSineSweep(sampleRate, 0.3, 112 * pitchFactor, 37 * pitchFactor, 0.035, 0.07),
      0,
      1.4,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.3, 0.045, { hp: 90, lp: 900 * pitchFactor }),
      0,
      1.2,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.12, 0.024, { bp: 420 * pitchFactor, q: 1.6 }),
      0,
      1.2,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.12,
        [
          [310 * pitchFactor, 0.03, 1],
          [642 * pitchFactor, 0.022, 0.7],
          [985 * pitchFactor, 0.016, 0.5],
          [2200, 0.006, 0.3],
        ],
        random,
      ),
      0.055,
      0.3,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.02, 0.004, { bp: 1800, q: 1 }),
      0.055,
      0.25,
      sampleRate,
    ),
    tanhSaturateBuffer(scaleBuffer(buffer, 0.42), 1.8)
  );
}
export function houndStepSound(sampleRate, random, variant) {
  let buffer = allocateAudioSamples(sampleRate, 0.42),
    pitchFactor = [1, 1.07, 0.93][variant % 3];
  mixBufferAt(buffer, createChirp(sampleRate, 0.035, 920 * pitchFactor, 610 * pitchFactor), 0, 0.06, sampleRate);
  let clickDelaySeconds = 0.03;
  return (
    mixBufferAt(
      buffer,
      createSineSweep(sampleRate, 0.2, 84 * pitchFactor, 41, 0.03, 0.05, 0.002),
      clickDelaySeconds,
      1.1,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.12, 0.03, { lp: 360 }),
      clickDelaySeconds,
      1.1,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.03, 0.006, { lp: 2600, hp: 500 }),
      clickDelaySeconds,
      0.4,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.12,
        [
          [522 * pitchFactor, 0.026, 1],
          [1133 * pitchFactor, 0.02, 0.7],
          [1871 * pitchFactor, 0.014, 0.5],
          [3040 * pitchFactor, 0.008, 0.3],
        ],
        random,
      ),
      clickDelaySeconds,
      0.2,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.14, 0.04, { hp: 3e3, att: 0.006 }),
      clickDelaySeconds + 0.01,
      0.06,
      sampleRate,
    ),
    tanhSaturateBuffer(buffer, 1.5)
  );
}
export function gullDeathSound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 1.5),
    rotorPhases = [0, 0, 0, 0];
  mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.02, 0.004, { hp: 2500 }), 0, 0.9, sampleRate);
  let rotorFrequencies = [184, 207, 233, 258];
  for (let i = 0; i < Math.round(1.1 * sampleRate); i++) {
    let timeSeconds = i / sampleRate,
      pitchFactor =
        Math.pow(0.16, timeSeconds / 1) * (1 + 0.06 * Math.sin(twoPiRadians * (9 - 5 * timeSeconds) * timeSeconds)),
      output = 0;
    for (let j = 0; j < 4; j++) {
      rotorPhases[j] += (twoPiRadians * rotorFrequencies[j] * pitchFactor) / sampleRate;
      output += Math.sin(rotorPhases[j]) + 0.5 * Math.sin(2 * rotorPhases[j]) + 0.3 * Math.sin(3 * rotorPhases[j]);
    }
    let tremolo = 0.6 + 0.4 * Math.sign(Math.sin(twoPiRadians * (26 - 16 * timeSeconds) * timeSeconds));
    buffer[i] += output * 0.16 * tremolo * Math.exp(-timeSeconds / 0.55) * (1 - Math.exp(-timeSeconds / 0.01));
  }
  let screechNoise = createNoiseBuffer(sampleRate, 1, random);
  filterWithSweep(screechNoise, 'bp', createExponentialSweepCurve(3200, 500), 1, sampleRate);
  mixBufferAt(
    buffer,
    scaleBufferByEnvelope(screechNoise, sampleRate, createDecayEnvelope(0.35, 0.01)),
    0,
    0.3,
    sampleRate,
  );
  let cryDelaySeconds = 0.72;
  return (
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.2, 0.035, { lp: 3e3 }),
      cryDelaySeconds,
      1,
      sampleRate,
    ),
    mixBufferAt(buffer, createSineSweep(sampleRate, 0.12, 130, 55, 0.02, 0.035), cryDelaySeconds, 0.8, sampleRate),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.4,
        [
          [705, 0.07, 1],
          [1490, 0.05, 0.7],
          [2610, 0.035, 0.5],
          [4020, 0.02, 0.3],
        ],
        random,
      ),
      cryDelaySeconds,
      0.28,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createNoiseBurst(sampleRate, random, 0.7, 26, { from: 0.02, fall: 1.7, hp: 1500, ampFall: 0.2, maxLen: 0.008 }),
      cryDelaySeconds,
      0.5,
      sampleRate,
    ),
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.2,
        [
          [1900, 0.03, 1],
          [3350, 0.02, 0.6],
        ],
        random,
      ),
      cryDelaySeconds + 0.19,
      0.14,
      sampleRate,
    ),
    tanhSaturateBuffer(buffer, 1.4)
  );
}
export function houndDeathSound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 1.9),
    sawPhase = 0,
    sinePhase = 0,
    swoopBuffer = allocateAudioSamples(sampleRate, 1.3);
  for (let i = 0; i < swoopBuffer.length; i++) {
    let timeSeconds = i / sampleRate,
      swoopFrequency = 30 + 112 * Math.pow(1 - timeSeconds / 1.3, 1.6);
    sawPhase += swoopFrequency / sampleRate;
    sinePhase += (180 + 1050 * Math.exp(-timeSeconds / 0.3)) / sampleRate;
    swoopBuffer[i] =
      (2 * (sawPhase - Math.floor(sawPhase)) - 1) *
        (1 - Math.exp(-timeSeconds / 0.02)) *
        Math.pow(1 - timeSeconds / 1.3, 0.7) +
      Math.sin(twoPiRadians * sinePhase) * 0.25 * Math.exp(-timeSeconds / 0.4);
  }
  filterWithSweep(swoopBuffer, 'lp', createExponentialSweepCurve(1100, 160), 2.5, sampleRate);
  mixBufferAt(buffer, swoopBuffer, 0, 0.55, sampleRate);
  mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.03, 0.006, { hp: 2e3 }), 0, 0.5, sampleRate);
  for (let [thumpDelaySeconds, thumpGain, pitchFactor] of [
    [0.62, 1, 1],
    [0.84, 0.75, 1.22],
    [0.98, 0.5, 0.86],
    [1.17, 0.42, 1.4],
    [1.33, 0.22, 1.1],
  ]) {
    mixBufferAt(
      buffer,
      createSineSweep(sampleRate, 0.1, 105 * pitchFactor, 48, 0.02, 0.035),
      thumpDelaySeconds,
      thumpGain * 0.9,
      sampleRate,
    );
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.08, 0.016, { lp: 2400 }),
      thumpDelaySeconds,
      thumpGain * 0.8,
      sampleRate,
    );
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.3,
        [
          [388 * pitchFactor, 0.07, 1],
          [861 * pitchFactor, 0.05, 0.7],
          [1540 * pitchFactor, 0.035, 0.5],
          [2750 * pitchFactor, 0.02, 0.35],
        ],
        random,
      ),
      thumpDelaySeconds,
      thumpGain * 0.3,
      sampleRate,
    );
  }
  return (
    mixBufferAt(
      buffer,
      createNoiseBurst(sampleRate, random, 1, 22, { from: 0, fall: 1.2, hp: 1800, ampFall: 0.4, maxLen: 0.007 }),
      0.62,
      0.3,
      sampleRate,
    ),
    tanhSaturateBuffer(scaleBuffer(buffer, 0.55), 1.5)
  );
}
export function enemyAlertSound(sampleRate, random, isAlert) {
  let buffer = allocateAudioSamples(sampleRate, 0.52),
    firstFrequency = isAlert ? 622 : 1320,
    secondFrequency = firstFrequency * 1.4142,
    phase = 0,
    addBeep = (startSeconds, durationSeconds, frequency, glide) => {
      let durationSamples = Math.round(durationSeconds * sampleRate),
        startSample = Math.round(startSeconds * sampleRate);
      for (let i = 0; i < durationSamples; i++) {
        let progress = i / durationSamples,
          timeSeconds = i / sampleRate;
        phase += (twoPiRadians * frequency * (1 + glide * progress)) / sampleRate;
        let output = Math.sin(phase + 1.6 * Math.sin(phase * 0.25) + 0.4 * Math.sin(twoPiRadians * 71 * timeSeconds));
        buffer[startSample + i] +=
          Math.tanh(output * 2.2) * Math.min(1, i / (0.004 * sampleRate), (durationSamples - i) / (0.012 * sampleRate));
      }
    };
  return (
    addBeep(0, 0.09, firstFrequency, 0),
    addBeep(0.12, 0.17, secondFrequency, -0.05),
    isAlert && addBeep(0.3, 0.2, firstFrequency * 0.5, 0.5),
    applyBiquadFilter(buffer, 'bp', isAlert ? 1100 : 2100, 0.6, sampleRate),
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.4, 0.2, { hp: 4e3, att: 0.02 }),
      0,
      0.03,
      sampleRate,
    ),
    buffer
  );
}
export function attackTelegraphSound(sampleRate, random, variant) {
  let buffer = allocateAudioSamples(sampleRate, 0.6),
    sampleCount = buffer.length,
    riseSeconds = 0.55,
    sawPhase = 0,
    sinePhase = 0;
  for (let i = 0; i < sampleCount; i++) {
    let timeSeconds = i / sampleRate,
      rise = Math.min(1, timeSeconds / riseSeconds),
      envelope = Math.pow(rise, 1.4) * (timeSeconds < riseSeconds ? 1 : Math.exp(-(timeSeconds - riseSeconds) / 0.008));
    if (variant) {
      sawPhase += (170 + 380 * rise * rise) / sampleRate;
      sinePhase += (680 + 900 * rise) / sampleRate;
      let sawOutput = 2 * (sawPhase - Math.floor(sawPhase)) - 1;
      buffer[i] =
        (sawOutput * (0.7 + 0.3 * Math.sin(twoPiRadians * 38 * timeSeconds)) +
          0.35 * Math.sin(twoPiRadians * sinePhase)) *
        envelope;
    } else {
      sawPhase += (620 + 1900 * rise * rise * rise) / sampleRate;
      sinePhase += ((1240 + 3800 * rise * rise * rise) * 1.003) / sampleRate;
      buffer[i] =
        (Math.sin(twoPiRadians * sawPhase) +
          0.4 * Math.sin(twoPiRadians * sinePhase) +
          0.25 * Math.sign(Math.sin(twoPiRadians * sawPhase * 0.5))) *
        envelope *
        (0.8 + 0.2 * Math.sin(twoPiRadians * (20 + 60 * rise) * timeSeconds));
    }
  }
  applyBiquadFilter(buffer, 'lp', variant ? 2600 : 7e3, 0.7, sampleRate);
  applyBiquadFilter(buffer, 'hp', variant ? 120 : 400, 0.7, sampleRate);
  let tickCount = variant ? 7 : 5;
  for (let i = 0; i < tickCount; i++) {
    let tickTimeSeconds = riseSeconds * Math.sqrt(i / tickCount);
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.03,
        [
          [variant ? 1500 : 3800, 0.004, 1],
          [variant ? 2600 : 6100, 0.003, 0.6],
        ],
        random,
      ),
      tickTimeSeconds,
      0.12 + (0.2 * i) / tickCount,
      sampleRate,
    );
  }
  return buffer;
}
export function explosionSound(sampleRate, random, variant) {
  let buffer = allocateAudioSamples(sampleRate, 3),
    pitchFactor = variant ? 0.9 : 1;
  mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.03, 0.006, { hp: 1500 }), 0, 1.8, sampleRate);
  mixBufferAt(buffer, createSineSweep(sampleRate, 1.6, 96 * pitchFactor, 27, 0.16, 0.36, 0.001), 0, 0.85, sampleRate);
  let bodyNoise = createNoiseBuffer(sampleRate, 1.6, random);
  filterWithSweep(bodyNoise, 'lp', createExponentialSweepCurve(2800, 260, 0.5), 0.7, sampleRate);
  mixBufferAt(
    buffer,
    scaleBufferByEnvelope(bodyNoise, sampleRate, createDecayEnvelope(0.26, 0.002)),
    0,
    3.2,
    sampleRate,
  );
  let rumbleNoise = createNoiseBuffer(sampleRate, 2.6, random);
  applyBiquadFilter(rumbleNoise, 'lp', 120, 0.7, sampleRate);
  mixBufferAt(
    buffer,
    scaleBufferByEnvelope(rumbleNoise, sampleRate, createDecayEnvelope(0.7, 0.03)),
    0,
    2.2,
    sampleRate,
  );
  mixBufferAt(
    buffer,
    createFilteredNoiseBurst(sampleRate, random, 0.5, 0.09, { bp: 520 * pitchFactor, q: 1.2 }),
    0,
    1.3,
    sampleRate,
  );
  mixBufferAt(
    buffer,
    createNoiseBurst(sampleRate, random, 2.5, 120, {
      from: 0.25,
      fall: 1.5,
      hp: 1500,
      lp: 9e3,
      ampFall: 0.8,
      maxLen: 0.01,
    }),
    0,
    0.5,
    sampleRate,
  );
  for (let i = 0; i < 7; i++) {
    let frequency = audioRandomBetween(random, 900, 3600);
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.2,
        [
          [frequency, audioRandomBetween(random, 0.02, 0.06), 1],
          [frequency * 1.61, 0.02, 0.5],
        ],
        random,
      ),
      audioRandomBetween(random, 0.4, 1.9),
      audioRandomBetween(random, 0.03, 0.09),
      sampleRate,
    );
  }
  return tanhSaturateBuffer(scaleBuffer(buffer, 0.36), 1.7);
}
export function relayCutSound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 1.7);
  mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.01, 0.002, { hp: 2500 }), 0, 1, sampleRate);
  let sparkNoise = createNoiseBuffer(sampleRate, 0.5, random);
  applyBiquadFilter(sparkNoise, 'bp', 3e3, 0.8, sampleRate);
  let stutterGate = 1;
  for (let i = 0; i < sparkNoise.length; i++) {
    let timeSeconds = i / sampleRate;
    if (i % 220 === 0) {
      stutterGate = random() < 0.55 + 0.4 * (1 - timeSeconds / 0.5) ? 1 : 0;
    }
    sparkNoise[i] =
      (sparkNoise[i] * (Math.sin(twoPiRadians * 100 * timeSeconds) > -0.2 ? 1 : 0.15) +
        0.35 * Math.sign(Math.sin(twoPiRadians * 100 * timeSeconds)) * (random() - 0.3)) *
      stutterGate *
      Math.exp(-timeSeconds / 0.3);
  }
  mixBufferAt(buffer, sparkNoise, 0.005, 0.8, sampleRate);
  let debrisBuffer = allocateAudioSamples(sampleRate, 1.25),
    sparkPhase = 0,
    sweepPhase = 0;
  for (let i = 0; i < debrisBuffer.length; i++) {
    let timeSeconds = i / sampleRate,
      decay = Math.pow(0.22, timeSeconds / 1.2);
    sparkPhase += (twoPiRadians * 100 * decay) / sampleRate;
    sweepPhase += (twoPiRadians * (150 + 1900 * Math.pow(1 - timeSeconds / 1.25, 2.2))) / sampleRate;
    debrisBuffer[i] =
      ((Math.sin(sparkPhase) +
        0.6 * Math.sin(2 * sparkPhase) +
        0.4 * Math.sin(3 * sparkPhase) +
        0.25 * Math.sin(5 * sparkPhase)) *
        0.5 +
        Math.sin(sweepPhase) * 0.22) *
      Math.pow(1 - timeSeconds / 1.25, 1.2) *
      (1 - Math.exp(-timeSeconds / 0.03));
  }
  return (
    mixBufferAt(buffer, debrisBuffer, 0.4, 0.8, sampleRate),
    mixBufferAt(buffer, createSineSweep(sampleRate, 0.12, 140, 60, 0.03, 0.04), 0.4, 0.5, sampleRate),
    tanhSaturateBuffer(buffer, 1.3)
  );
}
export function* thunderSound(sampleRate, random, isClose) {
  let buffer = allocateAudioSamples(sampleRate, 6.5),
    noise = createNoiseBuffer(sampleRate, 6.4, random);
  yield;
  filterWithSweep(noise, 'lp', createExponentialSweepCurve(isClose ? 520 : 380, 70, 0.6), 0.7, sampleRate);
  yield;
  let crackEvents = [];
  for (let i = 0; i < 9; i++)
    crackEvents.push([
      audioRandomBetween(random, 0.05, 3.6),
      audioRandomBetween(random, 0.12, 0.5),
      audioRandomBetween(random, 0.4, 1),
    ]);
  for (let i = 0; i < noise.length; i++) {
    let timeSeconds = i / sampleRate,
      envelopeSum = 0;
    for (let [crackTime, crackWidth, crackAmplitude] of crackEvents) {
      let distance = (timeSeconds - crackTime) / crackWidth;
      envelopeSum += crackAmplitude * Math.exp(-distance * distance);
    }
    noise[i] *= (0.25 + envelopeSum) * Math.exp(-timeSeconds / 1.9) * (1 - Math.exp(-timeSeconds / 0.05));
  }
  mixBufferAt(buffer, noise, 0, 1, sampleRate);
  yield;
  let subNoise = createNoiseBuffer(sampleRate, 6, random);
  return (
    applyBiquadFilter(subNoise, 'bp', 48, 1.2, sampleRate),
    mixBufferAt(buffer, scaleBufferByEnvelope(subNoise, sampleRate, createDecayEnvelope(2, 0.2)), 0.05, 3, sampleRate),
    isClose &&
      mixBufferAt(
        buffer,
        createFilteredNoiseBurst(sampleRate, random, 0.3, 0.06, { hp: 300, lp: 2500 }),
        0.02,
        0.25,
        sampleRate,
      ),
    buffer
  );
}
var foghornHarmonicAmplitudes = [0, 1, 0.435, 0.268, 0.19, 0.145, 0.116, 0.097];
export function foghornSound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 5),
    sampleCount = buffer.length;
  for (let i = 0; i < sampleCount; i++) {
    let timeSeconds = i / sampleRate,
      vibrato = 0.0025 * Math.sin(twoPiRadians * 4.3 * timeSeconds),
      envelope =
        Math.min(1, timeSeconds / 0.45) *
        Math.min(1, (5 - timeSeconds) / 1.5) *
        (timeSeconds < 3.2 ? 1 : Math.exp(-(timeSeconds - 3.2) / 0.7)),
      output = 0;
    for (let j = 1; j <= 7; j++)
      output += Math.sin(twoPiRadians * 92.5 * j * timeSeconds * (1 + vibrato) + j) * foghornHarmonicAmplitudes[j];
    for (let j = 1; j <= 4; j++)
      output += 0.45 * Math.sin(twoPiRadians * 138.6 * j * timeSeconds + j * 2) * foghornHarmonicAmplitudes[j];
    buffer[i] = output * envelope;
  }
  return (applyBiquadFilter(buffer, 'lp', 520, 0.7, sampleRate), buffer);
}
export function gullCrySound(sampleRate, random, isVariant) {
  let buffer = allocateAudioSamples(sampleRate, 1.4),
    cryCount = isVariant ? 3 : 4,
    cryStartTime = 0.02;
  for (let i = 0; i < cryCount; i++) {
    let cryDurationSeconds = audioRandomBetween(random, 0.17, 0.26) * (isVariant ? 1.4 : 1),
      cryLengthSamples = Math.round(cryDurationSeconds * sampleRate),
      gapSamples = Math.round(cryStartTime * sampleRate),
      baseFrequency = (isVariant ? 1250 : 1550) * (1 - i * 0.04),
      phase = 0;
    for (let j = 0; j < cryLengthSamples && gapSamples + j < buffer.length; j++) {
      let progress = j / cryLengthSamples,
        frequency = baseFrequency * (1 + 0.55 * Math.sin(Math.PI * Math.pow(progress, 0.6)) - 0.25 * progress);
      phase += (twoPiRadians * frequency) / sampleRate;
      let vibrato = 1 + 0.3 * Math.sin((twoPiRadians * 63 * j) / sampleRate);
      buffer[gapSamples + j] +=
        (Math.sin(phase) + 0.6 * Math.sin(2 * phase + 0.5) + 0.35 * Math.sin(3 * phase) + 0.15 * Math.sin(4 * phase)) *
        vibrato *
        Math.pow(Math.sin(Math.PI * progress), 0.7) *
        (1 - i * 0.14);
    }
    cryStartTime += cryDurationSeconds + audioRandomBetween(random, 0.05, 0.12);
  }
  return (applyBiquadFilter(buffer, 'lp', 4200, 0.7, sampleRate), buffer);
}
export function halyardSound(sampleRate, random, variant) {
  let buffer = allocateAudioSamples(sampleRate, 1.1),
    pitchFactor = variant ? 1.19 : 1,
    creakTime = 0.01,
    creakCount = variant ? 3 : 4;
  for (let i = 0; i < creakCount; i++) {
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.5,
        [
          [2310 * pitchFactor, audioRandomBetween(random, 0.06, 0.13), 1],
          [3740 * pitchFactor, 0.07, 0.7],
          [5910 * pitchFactor, 0.04, 0.5],
          [8130 * pitchFactor, 0.025, 0.3],
          [1012 * pitchFactor, 0.03, 0.3],
        ],
        random,
      ),
      creakTime,
      audioRandomBetween(random, 0.35, 1),
      sampleRate,
    );
    mixBufferAt(
      buffer,
      createFilteredNoiseBurst(sampleRate, random, 0.004, 0.001, { hp: 3e3 }),
      creakTime,
      0.3,
      sampleRate,
    );
    creakTime += audioRandomBetween(random, 0.09, 0.26);
  }
  return buffer;
}
export function containerBangSound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 2.8),
    bangBuffer = allocateAudioSamples(sampleRate, 2.2);
  return (
    mixBufferAt(
      bangBuffer,
      createDecayingPartials(
        sampleRate,
        2.2,
        [
          [47, 0.7, 1],
          [77, 0.55, 0.9],
          [121, 0.4, 0.7],
          [163, 0.3, 0.5],
          [214, 0.22, 0.4],
          [330, 0.12, 0.25],
        ],
        random,
      ),
      0,
      0.5,
      sampleRate,
    ),
    mixBufferAt(bangBuffer, createFilteredNoiseBurst(sampleRate, random, 0.5, 0.11, { lp: 420 }), 0, 1, sampleRate),
    mixBufferAt(buffer, bangBuffer, 0, 1, sampleRate),
    mixBufferAt(buffer, bangBuffer, 0.36, 0.3, sampleRate),
    mixBufferAt(buffer, bangBuffer, 0.61, 0.12, sampleRate),
    buffer
  );
}
export function uiClickSound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 0.09);
  return (
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.08,
        [
          [1820, 0.009, 1],
          [2730, 0.007, 0.6],
          [640, 0.012, 0.5],
        ],
        random,
      ),
      0,
      1,
      sampleRate,
    ),
    mixBufferAt(buffer, createFilteredNoiseBurst(sampleRate, random, 0.004, 0.001, { hp: 2500 }), 0, 0.5, sampleRate),
    buffer
  );
}
export function uiHoverSound(sampleRate, random) {
  let buffer = allocateAudioSamples(sampleRate, 0.06);
  return (
    mixBufferAt(
      buffer,
      createDecayingPartials(
        sampleRate,
        0.05,
        [
          [3200, 0.008, 1],
          [4800, 0.005, 0.3],
        ],
        random,
      ),
      0,
      1,
      sampleRate,
    ),
    buffer
  );
}
export function* rainLoopSound(sampleRate, random) {
  let buildChannel = function* (channelRandom) {
    let hiss = renderFadingNoiseLoop(sampleRate, 6, channelRandom, (loopBuffer) => {
      applyBiquadFilter(loopBuffer, 'hp', 900, 0.6, sampleRate);
      applyBiquadFilter(loopBuffer, 'lp', 8500, 0.6, sampleRate);
    });
    yield;
    let midNoise = renderFadingNoiseLoop(sampleRate, 6, channelRandom, (loopBuffer) => {
        applyBiquadFilter(loopBuffer, 'bp', 420, 0.5, sampleRate);
      }),
      sampleCount = hiss.length,
      mixed = mixBuffers(sampleCount, [hiss, 0.5], [midNoise, 0.75]),
      droplets = new Float32Array(sampleCount);
    for (let i = 0; i < 1020; i++) {
      let dropIndex = Math.floor(channelRandom() * sampleCount),
        dropLength = Math.round(audioRandomBetween(channelRandom, 6e-4, 0.003) * sampleRate),
        dropAmplitude = Math.pow(channelRandom(), 3) * 1.6 + 0.15;
      for (let j = 0; j < dropLength; j++) {
        droplets[dropIndex] += (channelRandom() * 2 - 1) * dropAmplitude * Math.exp((-5 * j) / dropLength);
        if (++dropIndex >= sampleCount) {
          dropIndex = 0;
        }
      }
    }
    yield;
    filterWithSweep(droplets, 'hp', () => 2200, 0.7, sampleRate, 2);
    yield;
    for (let i = 0; i < 30; i++) {
      let frequency = audioRandomBetween(channelRandom, 700, 2100);
      mixLoopingBufferAt(
        droplets,
        createChirp(sampleRate, audioRandomBetween(channelRandom, 0.008, 0.02), frequency, frequency * 1.7),
        channelRandom() * 6,
        audioRandomBetween(channelRandom, 0.08, 0.3),
        sampleRate,
      );
    }
    for (let i = 0; i < sampleCount; i++) mixed[i] += droplets[i] * 0.55;
    return mixed;
  };
  return [
    yield* buildChannel(createAudioRandom(Math.floor(random() * 1e9))),
    yield* buildChannel(createAudioRandom(Math.floor(random() * 1e9))),
  ];
}
export function* rainInteriorLoopSound(sampleRate, random) {
  let buildChannel = function* (channelRandom) {
    let hiss = renderFadingNoiseLoop(sampleRate, 6, channelRandom, (loopBuffer) => {
        applyBiquadFilter(loopBuffer, 'lp', 1300, 0.6, sampleRate);
        applyBiquadFilter(loopBuffer, 'hp', 110, 0.7, sampleRate);
      }),
      sampleCount = hiss.length,
      droplets = new Float32Array(sampleCount);
    for (let i = 0; i < 1560; i++)
      droplets[Math.floor(channelRandom() * sampleCount)] +=
        (channelRandom() * 2 - 1) * (0.2 + Math.pow(channelRandom(), 4) * 3);
    let mixed = mixBuffers(sampleCount, [hiss, 0.8]);
    for (let [frequency, resonance, gain] of [
      [1820, 14, 1],
      [2740, 16, 0.8],
      [4150, 18, 0.6],
      [6200, 14, 0.35],
      [940, 8, 0.7],
    ]) {
      let filtered = Float32Array.from(droplets);
      filterWithSweep(filtered, 'bp', () => frequency, resonance, sampleRate, 2);
      for (let i = 0; i < sampleCount; i++) mixed[i] += filtered[i] * gain * 5;
      yield;
    }
    for (let i = 0; i < 4; i++) {
      let frequency = audioRandomBetween(channelRandom, 900, 1600);
      mixLoopingBufferAt(
        mixed,
        createChirp(sampleRate, 0.014, frequency, frequency * 1.8),
        channelRandom() * 6,
        0.25,
        sampleRate,
      );
    }
    return mixed;
  };
  return [
    yield* buildChannel(createAudioRandom(Math.floor(random() * 1e9))),
    yield* buildChannel(createAudioRandom(Math.floor(random() * 1e9))),
  ];
}
export function windLoopSound(sampleRate, random) {
  let lowNoise = createNoiseBuffer(sampleRate, 8.5, random),
    highNoise = Float32Array.from(lowNoise);
  filterWithSweep(
    lowNoise,
    'bp',
    (position) => {
      let timeSeconds = position * 8.5;
      return (
        380 + 190 * Math.sin((twoPiRadians * timeSeconds) / 8) + 90 * Math.sin((twoPiRadians * timeSeconds) / 2.667 + 1)
      );
    },
    1.3,
    sampleRate,
  );
  filterWithSweep(
    highNoise,
    'bp',
    (position) => {
      let timeSeconds = position * 8.5;
      return 1350 + 260 * Math.sin((twoPiRadians * timeSeconds) / 4 + 2);
    },
    9,
    sampleRate,
  );
  for (let i = 0; i < lowNoise.length; i++) {
    let timeSeconds = i / sampleRate;
    lowNoise[i] =
      lowNoise[i] * (0.7 + 0.3 * Math.sin((twoPiRadians * timeSeconds) / 8 + 0.5)) +
      highNoise[i] * 0.22 * Math.pow(0.5 + 0.5 * Math.sin((twoPiRadians * timeSeconds) / 4 + 1), 2);
  }
  return crossfadeBuffers(lowNoise, sampleRate * 8, true);
}
export function* seaLoopSound(sampleRate, random) {
  let surfNoise = createNoiseBuffer(sampleRate, 8.5, random),
    foamNoise = createNoiseBuffer(sampleRate, 8 + 0.5, random),
    sprayNoise = createNoiseBuffer(sampleRate, 8 + 0.5, random);
  yield;
  applyBiquadFilter(surfNoise, 'lp', 1100, 0.6, sampleRate);
  applyBiquadFilter(surfNoise, 'hp', 70, 0.7, sampleRate);
  applyBiquadFilter(foamNoise, 'hp', 2400, 0.7, sampleRate);
  applyBiquadFilter(sprayNoise, 'bp', 520, 1.2, sampleRate);
  yield;
  for (let i = 0; i < surfNoise.length; i++) {
    let timeSeconds = i / sampleRate,
      wavePhase = (timeSeconds % 4) / 4,
      swell = Math.pow(0.5 - 0.5 * Math.cos(twoPiRadians * wavePhase), 1.5),
      foamBurst = Math.exp(-Math.pow((wavePhase - 0.5) / 0.05, 2)),
      sprayBurst = Math.exp(-Math.pow((wavePhase - 0.68) / 0.16, 2)),
      chop = 0.5 - 0.5 * Math.cos((twoPiRadians * ((timeSeconds + 1.3) % 2.667)) / 2.667);
    surfNoise[i] =
      surfNoise[i] * (0.3 + 0.7 * swell + 0.25 * chop) +
      sprayNoise[i] * foamBurst * 1.8 +
      foamNoise[i] * sprayBurst * 0.35;
  }
  return crossfadeBuffers(surfNoise, sampleRate * 8, true);
}
