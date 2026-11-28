import { beforeEach, describe, expect, it, vi } from "vitest";
import { FFT_BANDS, FREQUENCY, VISUAL } from "../../../src/config";

const mockBands = new Float32Array(FFT_BANDS);

vi.mock("../../../src/audioSources/wsAudioSource", () => ({
  get bands() {
    return mockBands;
  },
}));

import { processAudioFrame } from "../../../src/visualizer/audio";

describe("audio.ts (processAudioFrame)", () => {
  beforeEach(() => {
    mockBands.fill(0);
    VISUAL.attackSpeed = 24;
    VISUAL.releaseSpeed = 12;
    for (const key of Object.keys(FREQUENCY.equalizer) as Array<keyof typeof FREQUENCY.equalizer>) {
      FREQUENCY.equalizer[key] = 1;
    }
    // Estabilizar buffers internos en 0
    for (let i = 0; i < 60; i += 1) {
      processAudioFrame(1);
    }
  });

  it("con silencio devuelve amplitud global 0 y todas las bandas en 0", () => {
    const { smoothedBands, globalAmplitude, smoothedSpectrumBands } = processAudioFrame(0.016);
    expect(globalAmplitude).toBe(0);
    expect(Array.from(smoothedBands).every((v) => v === 0)).toBe(true);
    expect(Array.from(smoothedSpectrumBands).every((v) => v === 0)).toBe(true);
  });

  it("clamplea valores de entrada fuera de [0, 1] y ganancia del ecualizador a máximo 1", () => {
    mockBands.fill(2.5);
    FREQUENCY.equalizer.subBass = 8;
    FREQUENCY.equalizer.air = 0;

    let result = processAudioFrame(1);
    for (let i = 0; i < 10; i += 1) {
      result = processAudioFrame(1);
    }

    expect(result.smoothedBands[0]).toBeLessThanOrEqual(1);
    expect(result.smoothedBands[0]).toBeGreaterThan(0.99);
    // Air con ganancia 0 queda silenciado
    expect(result.smoothedBands[7]).toBe(0);
    expect(result.globalAmplitude).toBeGreaterThan(0);
    expect(result.globalAmplitude).toBeLessThanOrEqual(1);
  });

  it("sube más rápido con attackSpeed que lo que cae con releaseSpeed", () => {
    VISUAL.attackSpeed = 30;
    VISUAL.releaseSpeed = 2;

    mockBands.fill(1);
    const afterAttack = processAudioFrame(0.05).globalAmplitude;

    // Llevar cerca del máximo
    for (let i = 0; i < 20; i += 1) {
      processAudioFrame(0.2);
    }
    const peak = processAudioFrame(0.2).globalAmplitude;

    mockBands.fill(0);
    const afterRelease = processAudioFrame(0.05).globalAmplitude;
    const drop = peak - afterRelease;

    expect(afterAttack).toBeGreaterThan(drop);
  });
});
