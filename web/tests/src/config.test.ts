import { beforeEach, describe, expect, it } from "vitest";
import {
  FFT_BAND_CENTER_HZ,
  FREQUENCY,
  getEqualizerRanges,
  getFftBandsByEqualizerRange,
  refreshFftBands,
} from "../../src/config";

describe("config.ts", () => {
  const originalFrequency = {
    floorHz: FREQUENCY.floorHz,
    ceilingHz: FREQUENCY.ceilingHz,
    crossovers: { ...FREQUENCY.crossovers },
    equalizer: { ...FREQUENCY.equalizer },
  };

  beforeEach(() => {
    FREQUENCY.floorHz = originalFrequency.floorHz;
    FREQUENCY.ceilingHz = originalFrequency.ceilingHz;
    Object.assign(FREQUENCY.crossovers, originalFrequency.crossovers);
    Object.assign(FREQUENCY.equalizer, originalFrequency.equalizer);
    refreshFftBands();
  });

  it("getEqualizerRanges genera 8 rangos continuos entre floorHz y ceilingHz", () => {
    const ranges = getEqualizerRanges();
    expect(ranges).toHaveLength(8);
    expect(ranges[0].minHz).toBe(FREQUENCY.floorHz);
    expect(ranges[7].maxHz).toBe(FREQUENCY.ceilingHz);

    for (let i = 0; i < ranges.length - 1; i += 1) {
      expect(ranges[i].maxHz).toBe(ranges[i + 1].minHz);
    }
  });

  it("getFftBandsByEqualizerRange asigna cada banda FFT dentro de su rango y excluye fuera de límites", () => {
    FREQUENCY.floorHz = 100;
    FREQUENCY.ceilingHz = 4000;
    const ranges = getEqualizerRanges();
    const groups = getFftBandsByEqualizerRange();

    expect(groups).toHaveLength(8);
    groups.forEach((bandIndices, groupIdx) => {
      const { minHz, maxHz } = ranges[groupIdx];
      for (const bandIndex of bandIndices) {
        const hz = FFT_BAND_CENTER_HZ[bandIndex];
        expect(hz).toBeGreaterThanOrEqual(minHz);
        expect(hz).toBeLessThan(maxHz);
      }
    });
  });
});
