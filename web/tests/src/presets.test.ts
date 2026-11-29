import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FREQUENCY, refreshFftBands, VISUAL } from "../../src/config";
import {
  applyBackgroundPreset,
  BACKGROUND_PRESETS,
  createCustomBackgroundPreset,
  createCustomEqualizerPreset,
  createCustomSpherePreset,
  EQUALIZER_PRESETS,
  loadConfig,
  loadEqualizerPreset,
  loadPresetsCatalog,
  loadSpherePreset,
  removeCustomPreset,
  SPHERE_PRESETS,
} from "../../src/presets";

describe("presets.ts", () => {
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

  it("loadPresetsCatalog carga las listas desde /presets.json", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          sphere: [
            { id: "default", label: "Default" },
            { id: "bachata", label: "Bachata" },
          ],
          equalizer: [
            { id: "default", label: "Default" },
            { id: "guitar", label: "Guitar" },
          ],
          background: [
            { id: "default", label: "Default", file: "/backgrounds/default.jpg" },
            { id: "noir", label: "Noir", file: "/backgrounds/noir.jpg" },
          ],
        }),
      }),
    );

    await loadPresetsCatalog();
    expect(SPHERE_PRESETS.map((p) => p.id)).toEqual(["default", "bachata"]);
    expect(EQUALIZER_PRESETS.map((p) => p.id)).toEqual(["default", "guitar"]);
    expect(BACKGROUND_PRESETS.map((p) => p.id)).toEqual(["default", "noir"]);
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

  it("crea, aplica, sobrescribe y elimina presets personalizados de esfera, ecualizador y fondo", async () => {
    vi.stubGlobal("indexedDB", undefined);
    window.localStorage.clear();

    VISUAL.sphereSize = 3.1;
    const sphereItem = await createCustomSpherePreset("Mi Esfera");
    expect(sphereItem).toEqual({ id: "mi-esfera", label: "Mi Esfera", isCustom: true });
    expect(SPHERE_PRESETS.some((p) => p.id === "mi-esfera" && p.isCustom)).toBe(true);

    // Sobrescribir preset custom existente y cargarlo desde memoria/storage
    VISUAL.sphereSize = 1.0;
    await loadSpherePreset("mi-esfera");
    expect(VISUAL.sphereSize).toBe(3.1);

    await createCustomSpherePreset("Mi Esfera");
    await expect(createCustomSpherePreset("default")).rejects.toThrow(/preset base/i);

    FREQUENCY.floorHz = 45;
    const eqItem = await createCustomEqualizerPreset("Mi EQ");
    expect(eqItem).toEqual({ id: "mi-eq", label: "Mi EQ", isCustom: true });
    FREQUENCY.floorHz = 20;
    await loadEqualizerPreset("mi-eq");
    expect(FREQUENCY.floorHz).toBe(45);
    await createCustomEqualizerPreset("Mi EQ");
    await expect(createCustomEqualizerPreset("default")).rejects.toThrow(/preset base/i);

    const file = new File(["img"], "cielo.png", { type: "image/png" });
    const bgItem = await createCustomBackgroundPreset("Mi Fondo", file);
    expect(bgItem.id).toBe("mi-fondo");
    expect(bgItem.isCustom).toBe(true);
    applyBackgroundPreset("mi-fondo");
    expect(document.body.style.backgroundImage).toContain("data:image/png;base64,");
    await createCustomBackgroundPreset("Mi Fondo", file);
    await expect(createCustomBackgroundPreset("default", file)).rejects.toThrow(/preset base/i);

    await removeCustomPreset("sphere", "mi-esfera");
    await removeCustomPreset("equalizer", "mi-eq");
    await removeCustomPreset("background", "mi-fondo");
    expect(SPHERE_PRESETS.some((p) => p.id === "mi-esfera")).toBe(false);
    expect(EQUALIZER_PRESETS.some((p) => p.id === "mi-eq")).toBe(false);
    expect(BACKGROUND_PRESETS.some((p) => p.id === "mi-fondo")).toBe(false);
  });
});
