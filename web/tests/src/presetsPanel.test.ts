import { beforeEach, describe, expect, it, vi } from "vitest";

const loadSpherePresetMock = vi.fn().mockResolvedValue(undefined);
const loadEqualizerPresetMock = vi.fn().mockResolvedValue(undefined);
const syncGuiAndSceneFromConfigMock = vi.fn();

vi.mock("../../src/presets", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/presets")>();
  return {
    ...actual,
    SPHERE_PRESETS: [
      { id: "default", label: "Default" },
      { id: "bachata", label: "Bachata" },
    ],
    EQUALIZER_PRESETS: [
      { id: "default", label: "Default" },
      { id: "guitar", label: "Guitar" },
    ],
    BACKGROUND_PRESETS: [
      { id: "default", label: "Default", file: "/backgrounds/default.jpg" },
      { id: "melancholic", label: "Melancholic", file: "/backgrounds/melancholic.jpg" },
    ],
    applyBackgroundPreset: (id = "default") => {
      const files: Record<string, string> = {
        default: "/backgrounds/default.jpg",
        melancholic: "/backgrounds/melancholic.jpg",
      };
      document.body.style.backgroundImage = `url("${files[id] ?? files.default}")`;
    },
    loadSpherePreset: (...args: Parameters<typeof actual.loadSpherePreset>) =>
      loadSpherePresetMock(...args),
    loadEqualizerPreset: (...args: Parameters<typeof actual.loadEqualizerPreset>) =>
      loadEqualizerPresetMock(...args),
  };
});

vi.mock("../../src/gui", () => ({
  syncGuiAndSceneFromConfig: () => syncGuiAndSceneFromConfigMock(),
}));

vi.mock("../../src/equalizerChart", () => ({
  setOnEqualizerReset: vi.fn(),
}));

import { createPresetsPanel } from "../../src/presetsPanel";
import { loadSavedPresets } from "../../src/storage";

describe("presetsPanel.ts", () => {
  beforeEach(() => {
    window.localStorage.clear();
    loadSpherePresetMock.mockClear();
    loadEqualizerPresetMock.mockClear();
    syncGuiAndSceneFromConfigMock.mockClear();
  });

  it("inicia colapsado y alterna visibilidad al hacer clic en la cabecera", () => {
    const panel = createPresetsPanel({ sphere: "default", equalizer: "default", background: "default" });
    const header = panel.querySelector<HTMLButtonElement>(".presets-panel-header")!;

    expect(panel.classList.contains("is-collapsed")).toBe(true);
    header.click();
    expect(panel.classList.contains("is-collapsed")).toBe(false);
    header.click();
    expect(panel.classList.contains("is-collapsed")).toBe(true);
  });

  it("permite cambiar Esfera, Ecualizador y Fondo por separado y persiste en localStorage", async () => {
    const panel = createPresetsPanel({ sphere: "default", equalizer: "default", background: "default" });
    const [sphereGroup, eqGroup, bgGroup] = Array.from(panel.querySelectorAll(".presets-group"));

    const bachataBtn = Array.from(sphereGroup.querySelectorAll<HTMLButtonElement>(".preset-chip"))
      .find((btn) => btn.textContent === "Bachata")!;
    const guitarBtn = Array.from(eqGroup.querySelectorAll<HTMLButtonElement>(".preset-chip"))
      .find((btn) => btn.textContent === "Guitar")!;
    const melancholicBtn = Array.from(bgGroup.querySelectorAll<HTMLButtonElement>(".preset-chip"))
      .find((btn) => btn.textContent === "Melancholic")!;

    bachataBtn.click();
    await vi.waitFor(() => expect(bachataBtn.classList.contains("is-active")).toBe(true));
    expect(loadSpherePresetMock).toHaveBeenCalledWith("bachata");
    expect(loadEqualizerPresetMock).not.toHaveBeenCalled();
    expect(syncGuiAndSceneFromConfigMock).toHaveBeenCalledTimes(1);
    expect(bachataBtn.getAttribute("aria-pressed")).toBe("true");
    expect(loadSavedPresets()).toEqual({ sphere: "bachata", equalizer: "default", background: "default" });

    guitarBtn.click();
    await vi.waitFor(() => expect(guitarBtn.classList.contains("is-active")).toBe(true));
    expect(loadEqualizerPresetMock).toHaveBeenCalledWith("guitar");
    expect(loadSpherePresetMock).toHaveBeenCalledTimes(1);
    expect(syncGuiAndSceneFromConfigMock).toHaveBeenCalledTimes(2);
    expect(loadSavedPresets()).toEqual({ sphere: "bachata", equalizer: "guitar", background: "default" });

    melancholicBtn.click();
    await vi.waitFor(() => expect(melancholicBtn.classList.contains("is-active")).toBe(true));
    expect(document.body.style.backgroundImage).toContain("/backgrounds/melancholic.jpg");
    expect(loadSavedPresets()).toEqual({ sphere: "bachata", equalizer: "guitar", background: "melancholic" });
  });

  it("caso borde: hacer clic en el preset ya activo no dispara recargas", async () => {
    const panel = createPresetsPanel({ sphere: "default", equalizer: "default", background: "default" });
    const [sphereGroup, eqGroup] = Array.from(panel.querySelectorAll(".presets-group"));

    const defaultSphereBtn = sphereGroup.querySelector<HTMLButtonElement>(".preset-chip.is-active")!;
    const defaultEqBtn = eqGroup.querySelector<HTMLButtonElement>(".preset-chip.is-active")!;

    defaultSphereBtn.click();
    defaultEqBtn.click();

    await Promise.resolve();
    expect(loadSpherePresetMock).not.toHaveBeenCalled();
    expect(loadEqualizerPresetMock).not.toHaveBeenCalled();
    expect(syncGuiAndSceneFromConfigMock).not.toHaveBeenCalled();
  });
});
