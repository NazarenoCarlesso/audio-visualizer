import { beforeEach, describe, expect, it, vi } from "vitest";

const loadSpherePresetMock = vi.fn().mockResolvedValue(undefined);
const loadEqualizerPresetMock = vi.fn().mockResolvedValue(undefined);
const syncGuiAndSceneFromConfigMock = vi.fn();

vi.mock("../../../src/presets", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../src/presets")>();
  return {
    ...actual,
    SPHERE_PRESETS: [
      { id: "default", label: "Default" },
      { id: "bachata", label: "Bachata" },
      { id: "mi-esfera", label: "Mi Esfera", isCustom: true },
    ],
    EQUALIZER_PRESETS: [
      { id: "default", label: "Default" },
      { id: "guitar", label: "Guitar" },
      { id: "mi-eq", label: "Mi EQ", isCustom: true },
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

vi.mock("../../../src/ui/gui", () => ({
  syncGuiAndSceneFromConfig: () => syncGuiAndSceneFromConfigMock(),
}));

vi.mock("../../../src/ui/equalizerChart", () => ({
  setOnEqualizerReset: vi.fn(),
}));

import { createPresetsPanel } from "../../../src/ui/presetsPanel";
import { loadSavedPresets } from "../../../src/storage";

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

  it("deshabilita Actualizar y Borrar cuando el preset activo es base, y cierra el form de Guardar con Escape o clic afuera", () => {
    const panel = createPresetsPanel({ sphere: "default", equalizer: "default", background: "default" });
    document.body.appendChild(panel);
    const [sphereGroup] = Array.from(panel.querySelectorAll(".presets-group"));

    const actionButtons = Array.from(sphereGroup.querySelectorAll<HTMLButtonElement>(".preset-action-btn"));
    const updateBtn = actionButtons.find((b) => b.textContent === "Actualizar")!;
    const saveBtn = actionButtons.find((b) => b.textContent === "Guardar")!;
    const deleteBtn = actionButtons.find((b) => b.textContent === "Borrar")!;

    expect(updateBtn.disabled).toBe(true);
    expect(deleteBtn.disabled).toBe(true);

    saveBtn.click();
    const input = sphereGroup.querySelector<HTMLInputElement>(".preset-save-input")!;
    expect(input).not.toBeNull();
    expect(input.maxLength).toBe(18);

    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(sphereGroup.querySelector(".preset-save-row")).toBeNull();

    saveBtn.click();
    expect(sphereGroup.querySelector(".preset-save-row")).not.toBeNull();
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(sphereGroup.querySelector(".preset-save-row")).toBeNull();

    panel.remove();
  });

  it("habilita Actualizar solo cuando hay cambios en su propio apartado (banderas independientes)", () => {
    const panel = createPresetsPanel({ sphere: "mi-esfera", equalizer: "mi-eq", background: "default" });
    const [sphereGroup, eqGroup] = Array.from(panel.querySelectorAll(".presets-group"));

    const sphereUpdate = Array.from(sphereGroup.querySelectorAll<HTMLButtonElement>(".preset-action-btn"))
      .find((b) => b.textContent === "Actualizar")!;
    const eqUpdate = Array.from(eqGroup.querySelectorAll<HTMLButtonElement>(".preset-action-btn"))
      .find((b) => b.textContent === "Actualizar")!;

    expect(sphereUpdate.disabled).toBe(true);
    expect(eqUpdate.disabled).toBe(true);

    window.dispatchEvent(new CustomEvent("config-dirty", { detail: "sphere" }));
    expect(sphereUpdate.disabled).toBe(false);
    expect(eqUpdate.disabled).toBe(true);

    window.dispatchEvent(new CustomEvent("config-dirty", { detail: "equalizer" }));
    expect(eqUpdate.disabled).toBe(false);
  });

  it("permite guardar un preset personalizado de ecualizador y eliminarlo", async () => {
    vi.stubGlobal("indexedDB", undefined);
    window.localStorage.clear();

    const panel = createPresetsPanel({
      sphere: "default",
      equalizer: "default",
      background: "default",
    });
    document.body.appendChild(panel);

    const groups = panel.querySelectorAll(".presets-group");
    const eqGroup = groups[1];
    const saveAsBtn = Array.from(eqGroup.querySelectorAll<HTMLButtonElement>(".preset-action-btn"))
      .find((b) => b.textContent === "Guardar")!;
    saveAsBtn.click();

    const miEqChip = Array.from(eqGroup.querySelectorAll<HTMLButtonElement>(".preset-chip"))
      .find((b) => b.textContent === "Mi EQ")!;
    miEqChip.click();

    await vi.waitFor(() => {
      const deleteBtn = Array.from(eqGroup.querySelectorAll<HTMLButtonElement>(".preset-action-btn"))
        .find((b) => b.textContent === "Borrar")!;
      expect(deleteBtn.disabled).toBe(false);
    });

    window.dispatchEvent(new CustomEvent("config-dirty", { detail: "equalizer" }));
    const updateBtn = Array.from(eqGroup.querySelectorAll<HTMLButtonElement>(".preset-action-btn"))
      .find((b) => b.textContent === "Actualizar")!;
    expect(updateBtn.disabled).toBe(false);
    updateBtn.click();

    await vi.waitFor(() => {
      expect(updateBtn.disabled).toBe(true);
    });

    const deleteBtn = Array.from(eqGroup.querySelectorAll<HTMLButtonElement>(".preset-action-btn"))
      .find((b) => b.textContent === "Borrar")!;
    deleteBtn.click();

    await vi.waitFor(() => {
      expect(deleteBtn.disabled).toBe(true);
    });
  });

  it("permite cambiar el idioma en vivo entre Español e English desde el panel", () => {
    const panel = createPresetsPanel({
      sphere: "default",
      equalizer: "default",
      background: "default",
    });
    document.body.appendChild(panel);

    const enBtn = panel.querySelector<HTMLButtonElement>('button[data-locale="en"]')!;
    const esBtn = panel.querySelector<HTMLButtonElement>('button[data-locale="es"]')!;
    expect(enBtn).not.toBeNull();
    expect(esBtn).not.toBeNull();

    enBtn.click();
    expect(panel.querySelector(".presets-panel-header")?.textContent).toContain("Presets");
    expect(enBtn.classList.contains("is-active")).toBe(true);

    esBtn.click();
    expect(panel.querySelector(".presets-panel-header")?.textContent).toContain("Configuraciones");
    expect(esBtn.classList.contains("is-active")).toBe(true);
  });
});
