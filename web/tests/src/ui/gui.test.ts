import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  bloomPassMock,
  audioUniformsMock,
  sphereMock,
  sphereMaterialMock,
  updateSphereColorsMock,
} = vi.hoisted(() => ({
  bloomPassMock: { strength: 1.2, radius: 0.1, threshold: 0.1 },
  audioUniformsMock: {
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
  sphereMock: {
    geometry: { dispose: vi.fn() },
    scale: { setScalar: vi.fn() },
    rotation: { y: 0 },
  },
  sphereMaterialMock: { opacity: 0.5 },
  updateSphereColorsMock: vi.fn(),
}));

vi.mock("../../../src/visualizer/scene", () => ({
  bloomPass: bloomPassMock,
  composer: { render: vi.fn() },
  renderer: { domElement: document.createElement("canvas") },
}));

vi.mock("../../../src/visualizer/sphere", () => ({
  audioUniforms: audioUniformsMock,
  sphere: sphereMock,
  sphereMaterial: sphereMaterialMock,
  updateSphereColors: updateSphereColorsMock,
}));

import { FREQUENCY, MIN_CROSSOVER_GAP_HZ, VISUAL } from "../../../src/config";
import { syncGuiAndSceneFromConfig } from "../../../src/ui/gui";

const findControlByLabel = (labelPrefix: string) => {
  const controls = Array.from(document.querySelectorAll<HTMLElement>(".setting-control"));
  const control = controls.find((el) =>
    el.querySelector(".setting-label")?.textContent?.startsWith(labelPrefix),
  );
  if (!control) throw new Error(`No se encontró el control "${labelPrefix}"`);
  return {
    control,
    label: control.querySelector<HTMLElement>(".setting-label")!,
    valueEl: control.querySelector<HTMLElement>(".setting-value")!,
    input: control.querySelector<HTMLInputElement>("input[type='range']")!,
  };
};

describe("gui.ts (Panel derecho de ajustes)", () => {
  beforeEach(() => {
    FREQUENCY.floorHz = 30;
    FREQUENCY.ceilingHz = 16_000;
    FREQUENCY.crossovers.subBass = 60;
    FREQUENCY.crossovers.bass = 150;
    FREQUENCY.crossovers.lowMids = 250;
    FREQUENCY.crossovers.mids = 500;
    FREQUENCY.crossovers.upperMids = 1_000;
    FREQUENCY.crossovers.presence = 2_000;
    FREQUENCY.crossovers.brilliance = 4_000;
    VISUAL.bloomStrength = 1.2;
    VISUAL.audioDeformation = 1.66;
    VISUAL.wireOpacity = 0.5;
    syncGuiAndSceneFromConfig();
  });

  it("todas las secciones inician colapsadas y se expanden/colapsan al hacer clic", () => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>(".settings-section"));
    expect(sections.length).toBeGreaterThanOrEqual(7);

    const first = sections[0];
    const header = first.querySelector<HTMLButtonElement>(".settings-section-header")!;
    expect(first.classList.contains("is-collapsed")).toBe(true);

    header.click();
    expect(first.classList.contains("is-collapsed")).toBe(false);

    header.click();
    expect(first.classList.contains("is-collapsed")).toBe(true);
  });

  it("mover sliders actualiza VISUAL, uniforms, bloomPass, texto de valor y --percent", () => {
    const bloom = findControlByLabel("Intensidad");
    bloom.input.value = "2.4";
    bloom.input.dispatchEvent(new Event("input"));

    expect(VISUAL.bloomStrength).toBe(2.4);
    expect(bloomPassMock.strength).toBe(2.4);
    expect(bloom.valueEl.textContent).toBe("2.4");
    expect(bloom.input.style.getPropertyValue("--percent")).toBe("80%");

    const noiseAmount = findControlByLabel("Relieve sin audio");
    noiseAmount.input.value = "0.5";
    noiseAmount.input.dispatchEvent(new Event("input"));
    expect(VISUAL.noiseAmount).toBe(0.5);
    expect(audioUniformsMock.uNoiseAmount.value).toBe(0.5);
  });

  it("casos borde de Rango de frecuencias: mantiene límites dinámicos para evitar cruces", () => {
    const floor = findControlByLabel("Piso (Hz)");
    const subBass = findControlByLabel("Subgraves hasta (Hz)");
    const brilliance = findControlByLabel("Brillo hasta (Hz)");
    const ceiling = findControlByLabel("Techo (Hz)");

    // Mover subBass a 90 Hz actualiza el max de floor y el min de bass
    subBass.input.value = "90";
    subBass.input.dispatchEvent(new Event("input"));

    expect(Number(floor.input.max)).toBe(90 - MIN_CROSSOVER_GAP_HZ);
    expect(Number(subBass.input.min)).toBe(FREQUENCY.floorHz + MIN_CROSSOVER_GAP_HZ);

    // Mover brilliance a 6000 Hz actualiza el min de ceiling
    brilliance.input.value = "6000";
    brilliance.input.dispatchEvent(new Event("input"));
    expect(Number(ceiling.input.min)).toBe(6000 + MIN_CROSSOVER_GAP_HZ);

    // Los labels del ecualizador reflejan el nuevo rango
    const subBassEq = findControlByLabel("Subgraves (");
    expect(subBassEq.label.textContent).toBe("Subgraves (30-90 Hz)");
  });

  it("syncGuiAndSceneFromConfig sincroniza sliders, opacidad y uniforms tras cambios externos", () => {
    VISUAL.wireOpacity = 0.85;
    VISUAL.bloomStrength = 2.1;
    VISUAL.noiseScale = 4.5;

    syncGuiAndSceneFromConfig();

    expect(sphereMaterialMock.opacity).toBe(0.85);
    expect(bloomPassMock.strength).toBe(2.1);
    expect(audioUniformsMock.uNoiseScale.value).toBe(4.5);
    expect(Number(findControlByLabel("Intensidad").input.value)).toBe(2.1);
  });

  it("cubre todos los sliders de Esfera, Audio/deformación, Polos, Bloom y rebuild de geometría", () => {
    const triggerInput = (label: string, value: string) => {
      const ctrl = findControlByLabel(label);
      ctrl.input.value = value;
      ctrl.input.dispatchEvent(new Event("input"));
      return ctrl;
    };

    // Esfera
    triggerInput("Tamaño", "4.5");
    expect(sphereMock.scale.setScalar).toHaveBeenCalledWith(4.5);

    const detail = findControlByLabel("Detalle");
    detail.input.value = "4";
    detail.input.dispatchEvent(new Event("input"));
    detail.input.dispatchEvent(new Event("change"));
    expect(VISUAL.detail).toBe(4);
    expect(updateSphereColorsMock).toHaveBeenCalled();

    triggerInput("Opacidad", "0.75");
    expect(sphereMaterialMock.opacity).toBe(0.75);

    updateSphereColorsMock.mockClear();
    triggerInput("Tono inicial", "0.2");
    triggerInput("Rango de tono", "0.3");
    triggerInput("Saturación", "0.8");
    triggerInput("Luminosidad", "0.6");
    expect(updateSphereColorsMock).toHaveBeenCalledTimes(4);

    // Audio y deformación
    triggerInput("Fuerza de audio", "2.5");
    triggerInput("Escala del ruido", "5.5");
    triggerInput("Velocidad del ruido", "1.2");
    triggerInput("Influencia del ruido", "1.5");
    triggerInput("Suavizado bordes sector", "0.4");
    expect(audioUniformsMock.uAudioDeformation.value).toBe(2.5);
    expect(audioUniformsMock.uNoiseScale.value).toBe(5.5);
    expect(audioUniformsMock.uNoiseSpeed.value).toBe(1.2);
    expect(audioUniformsMock.uNoiseInfluence.value).toBe(1.5);
    expect(audioUniformsMock.uSectorEdgeBlend.value).toBe(0.4);

    // Polos y costura
    triggerInput("Influencia en polos", "0.5");
    triggerInput("Concentración en polos", "3.5");
    triggerInput("Influencia en costura", "0.4");
    triggerInput("Ancho costura (grados)", "25");
    expect(audioUniformsMock.uPoleInfluence.value).toBe(0.5);
    expect(audioUniformsMock.uPoleBlend.value).toBe(3.5);
    expect(audioUniformsMock.uSeamInfluence.value).toBe(0.4);
    expect(audioUniformsMock.uSeamWidth.value).toBe(25);

    // Bloom (Radio y Umbral) y Techo (Hz)
    triggerInput("Radio", "0.5");
    triggerInput("Umbral", "0.25");
    triggerInput("Techo (Hz)", "12000");
    expect(bloomPassMock.radius).toBe(0.5);
    expect(bloomPassMock.threshold).toBe(0.25);
    expect(FREQUENCY.ceilingHz).toBe(12_000);

    // syncGuiAndSceneFromConfig reconstruye geometría cuando cambia VISUAL.detail
    VISUAL.detail = 2;
    syncGuiAndSceneFromConfig();
    expect(VISUAL.detail).toBe(2);
  });
});
