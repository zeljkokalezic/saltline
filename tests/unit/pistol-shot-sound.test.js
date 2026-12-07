// Pistol shot sound (FR-019, NFR-002, C-002): the pistol needs its own generated report, audibly different
// from the rifle's. Both generators are pure functions of (sampleRate, random, variant), so Vitest imports
// them in Node with no DOM and no audio context. The distinctness measure is the normalised correlation of
// the first 20 ms of each buffer: the crack is what the ear fixes on first, and the pistol's brighter,
// shorter crack makes the two waveforms nearly uncorrelated there (measured 0.05–0.12 for variants 0–3),
// while a pistol that simply returned the rifle's buffer would correlate at exactly 1. The 20 ms window is
// long enough to average out noise but short enough to exclude the rifle's separate tail layers.

import { describe, expect, it } from 'vitest';
import { pistolShotSound, rifleShotSound } from '../../src/game/audio/sound-generators.js';

const SAMPLE_RATE = 44100;
const CRACK_WINDOW_SAMPLES = Math.round(0.02 * SAMPLE_RATE);

// Small seeded PRNG (mulberry32) written here so the test does not depend on the module's own generator.
const createSeededRandom = (seed) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const normalizedCorrelation = (first, second, sampleCount) => {
  const count = Math.min(first.length, second.length, sampleCount);
  let dot = 0,
    firstEnergy = 0,
    secondEnergy = 0;
  for (let i = 0; i < count; i++) {
    dot += first[i] * second[i];
    firstEnergy += first[i] * first[i];
    secondEnergy += second[i] * second[i];
  }
  return dot / Math.sqrt(firstEnergy * secondEnergy);
};

const peakLevel = (buffer) => {
  let peak = 0;
  for (let i = 0; i < buffer.length; i++) peak = Math.max(peak, Math.abs(buffer[i]));
  return peak;
};

describe('pistolShotSound', () => {
  for (let variant = 0; variant < 4; variant++) {
    it(`variant ${variant} generates a valid, shorter, distinct report`, () => {
      const pistol = pistolShotSound(SAMPLE_RATE, createSeededRandom(1000 + variant), variant);
      const rifle = rifleShotSound(SAMPLE_RATE, createSeededRandom(1000 + variant), variant);

      expect(pistol).toBeInstanceOf(Float32Array);
      expect(pistol.length).toBeGreaterThan(0);
      for (let i = 0; i < pistol.length; i++) expect(Number.isFinite(pistol[i])).toBe(true);
      expect(peakLevel(pistol)).toBeGreaterThan(0);

      expect(pistol.length).toBeLessThan(rifle.length);

      expect(normalizedCorrelation(pistol, rifle, CRACK_WINDOW_SAMPLES)).toBeLessThan(0.5);
    });
  }
});
