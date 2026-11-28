import { beforeEach, describe, expect, it, vi } from "vitest";

// Mockear módulos WebGL/Three.js que no son necesarios para testear la sincronización del DOM.
vi.mock("../../../src/visualizer/scene", () => ({
  bloomPass: { strength: 1.2, radius: 0.1, threshold: 0.1 },
  composer: { render: vi.fn() },
  renderer: { domElement: document.createElement("canvas") },
}));

vi.mock("../../../src/visualizer/sphere", () => ({
  audioUniforms: {
    uAudioDeformation: { value: 1.66 },
    uPoleInfluence: { value: 0.75 },
    uPoleBlend: { value: 2 },
    uSeamInfluence: { value: 0.75 },
    uSeamWidth: { value: 12 },
    uNoiseScale: { value: 3 },
    uNoiseSpeed: { value: 0.25 },
    uNoiseInfluence: { value: 0.8 },
    uNoiseAmount: { value: 0.02 },
    uSectorEdgeBlend: { value: 0.66 },
  },
  sphere: {
    geometry: { dispose: vi.fn() },
    scale: { setScalar: vi.fn() },
    rotation: { y: 0 },
  },
  sphereMaterial: { opacity: 0.5 },
  updateSphereColors: vi.fn(),
}));

import { FREQUENCY } from "../../../src/config";
import { EQUALIZER_PRESETS, SPHERE_PRESETS } from "../../../src/presets";
import { chartPanel } from "../../../src/ui/equalizerChart";
import "../../../src/ui/gui";
import { createPresetsPanel } from "../../../src/ui/presetsPanel";
import { loadSavedPresets } from "../../../src/storage";

const findSliderByLabel = (labelPrefix: string): HTMLInputElement => {
  const controls = Array.from(document.querySelectorAll<HTMLElement>(".setting-control"));
  const control = controls.find((el) =>
    el.querySelector(".setting-label")?.textContent?.startsWith(labelPrefix),
  );
  if (!control) {
    throw new Error(`No se encontró el slider "${labelPrefix}"`);
  }
  const input = control.querySelector<HTMLInputElement>("input[type='range']");
  if (!input) {
    throw new Error(`No se encontró input range para "${labelPrefix}"`);
  }
  return input;
};

describe("Sincronización del ecualizador entre paneles y presets", () => {
  beforeEach(() => {
    window.localStorage.clear();
    SPHERE_PRESETS.splice(
      0,
      SPHERE_PRESETS.length,
      { id: "default", label: "Default" },
      { id: "bachata", label: "Bachata" },
    );
    EQUALIZER_PRESETS.splice(
      0,
      EQUALIZER_PRESETS.length,
      { id: "default", label: "Default" },
      { id: "guitar", label: "Guitar" },
    );
    if (!document.body.contains(chartPanel)) {
      document.body.appendChild(chartPanel);
    }
  });

  it("al presionar Restablecer en el ecualizador, cambia el preset a Default y lo guarda en localStorage", () => {
    const presetsPanel = createPresetsPanel({ sphere: "bachata", equalizer: "guitar", background: "default" });
    document.body.appendChild(presetsPanel);

    // Simular valores modificados de Guitar
    FREQUENCY.floorHz = 63;
    FREQUENCY.equalizer.subBass = 1.2;
    FREQUENCY.equalizer.air = 1.5;

    const resetBtn = chartPanel.querySelector<HTMLButtonElement>(".eq-pill-btn");
    expect(resetBtn?.textContent).toBe("Restablecer");
    resetBtn!.click();

    // 1. Valores de FREQUENCY vuelven a Default
    expect(FREQUENCY.floorHz).toBe(30);
    expect(FREQUENCY.ceilingHz).toBe(16_000);
    expect(FREQUENCY.equalizer.subBass).toBe(1);
    expect(FREQUENCY.equalizer.air).toBe(1);

    // 2. El preset de Ecualizador cambia a Default manteniendo Esfera en Bachata
    expect(loadSavedPresets()).toEqual({ sphere: "bachata", equalizer: "default", background: "default" });

    const groups = presetsPanel.querySelectorAll(".presets-group");
    const eqActiveChip = groups[1].querySelector<HTMLButtonElement>(".preset-chip.is-active");
    expect(eqActiveChip?.textContent).toBe("Default");

    presetsPanel.remove();
  });

  it("modificar ganancia y cruces desde el panel derecho actualiza el gráfico en simultáneo, y Restablecer sincroniza los sliders", () => {
    // 1. Cambiar ganancia de Subgraves desde el slider del panel derecho
    const subBassSlider = findSliderByLabel("Subgraves (");
    subBassSlider.value = "4.5";
    subBassSlider.dispatchEvent(new Event("input"));

    expect(FREQUENCY.equalizer.subBass).toBe(4.5);

    // Verificar representación en las tarjetas y puntos del gráfico
    const firstBandGain = chartPanel.querySelector(".eq-band-gain")?.textContent;
    expect(firstBandGain).toBe("4,5×");

    const firstGainDot = chartPanel.querySelector<HTMLElement>(".eq-gain-hit");
    expect(firstGainDot?.style.bottom).toBe(`${(4.5 / 8) * 100}%`);

    // 2. Cambiar el Piso (Hz) y el primer crossover desde el panel derecho
    const floorSlider = findSliderByLabel("Piso (Hz)");
    floorSlider.value = "45";
    floorSlider.dispatchEvent(new Event("input"));

    const subBassCrossoverSlider = findSliderByLabel("Subgraves hasta (Hz)");
    subBassCrossoverSlider.value = "80";
    subBassCrossoverSlider.dispatchEvent(new Event("input"));

    expect(FREQUENCY.floorHz).toBe(45);
    expect(FREQUENCY.crossovers.subBass).toBe(80);

    const firstBandRange = chartPanel.querySelector(".eq-band-range")?.textContent;
    expect(firstBandRange).toContain("45 Hz");
    expect(firstBandRange).toContain("80 Hz");

    const firstDividerBadge = chartPanel.querySelector(".eq-divider-badge")?.textContent;
    expect(firstDividerBadge).toBe("80 Hz");

    // 3. Restablecer desde el panel del gráfico actualiza en simultáneo los sliders del panel derecho
    const resetBtn = chartPanel.querySelector<HTMLButtonElement>(".eq-pill-btn")!;
    resetBtn.click();

    expect(Number(subBassSlider.value)).toBe(1);
    expect(Number(floorSlider.value)).toBe(30);
    expect(Number(subBassCrossoverSlider.value)).toBe(60);
    expect(chartPanel.querySelector(".eq-band-gain")?.textContent).toBe("1,0×");
    expect(chartPanel.querySelector(".eq-divider-badge")?.textContent).toBe("60 Hz");
  });
});
