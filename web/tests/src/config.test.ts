import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FFT_BAND_CENTER_HZ,
  FREQUENCY,
  getEqualizerRanges,
  getFftBandsByEqualizerRange,
  loadConfig,
  loadEqualizerPreset,
  loadSpherePreset,
  refreshFftBands,
  VISUAL,
} from "../../src/config";

describe("config.ts", () => {
  const originalVisual = { ...VISUAL };
  const originalFrequency = {
    floorHz: FREQUENCY.floorHz,
    ceilingHz: FREQUENCY.ceilingHz,
    crossovers: { ...FREQUENCY.crossovers },
    equalizer: { ...FREQUENCY.equalizer },
  };

  beforeEach(() => {
    Object.assign(VISUAL, originalVisual);
    FREQUENCY.floorHz = originalFrequency.floorHz;
    FREQUENCY.ceilingHz = originalFrequency.ceilingHz;
    Object.assign(FREQUENCY.crossovers, originalFrequency.crossovers);
    Object.assign(FREQUENCY.equalizer, originalFrequency.equalizer);
    refreshFftBands();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("loadSpherePreset aplica los valores cuando fetch responde ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ colorHueStart: 0.12, bloomStrength: 2.5 }),
      }),
    );

    await loadSpherePreset("bachata");
    expect(VISUAL.colorHueStart).toBe(0.12);
    expect(VISUAL.bloomStrength).toBe(2.5);
  });

  it("loadSpherePreset maneja respuestas !ok y errores de red sin lanzar excepción", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    await loadSpherePreset("default");
    expect(VISUAL.colorHueStart).toBe(originalVisual.colorHueStart);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    await loadSpherePreset("default");
    expect(errorSpy).toHaveBeenCalled();
  });

  it("loadEqualizerPreset aplica floorHz, ceilingHz, crossovers y equalizer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          floorHz: 50,
          ceilingHz: 8000,
          crossovers: { subBass: 100 },
          equalizer: { air: 2.5 },
        }),
      }),
    );

    await loadEqualizerPreset("guitar");
    expect(FREQUENCY.floorHz).toBe(50);
    expect(FREQUENCY.ceilingHz).toBe(8000);
    expect(FREQUENCY.crossovers.subBass).toBe(100);
    expect(FREQUENCY.equalizer.air).toBe(2.5);
  });

  it("loadConfig carga esfera y ecualizador en paralelo", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/sphere/")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ sphereSize: 4.2 }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({ floorHz: 40 }),
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    await loadConfig("bachata", "guitar");
    expect(fetchMock).toHaveBeenCalledWith("/sphere/bachata.json");
    expect(fetchMock).toHaveBeenCalledWith("/equalizer/guitar.json");
    expect(VISUAL.sphereSize).toBe(4.2);
    expect(FREQUENCY.floorHz).toBe(40);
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
