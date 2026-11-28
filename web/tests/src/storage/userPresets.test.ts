import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteUserPreset,
  getUserEqualizerPresetData,
  getUserSpherePresetData,
  loadUserPresets,
  sanitizePresetId,
  saveUserDataPreset,
} from "../../../src/storage";
import {
  BACKGROUND_PRESETS,
  createCustomBackgroundPreset,
  createCustomEqualizerPreset,
  createCustomSpherePreset,
  EQUALIZER_PRESETS,
  removeCustomPreset,
  SPHERE_PRESETS,
} from "../../../src/presets";

describe("userPresets.ts", () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete window.__TAURI_INTERNALS__;
  });

  it("sanitiza nombres a IDs válidos", () => {
    expect(sanitizePresetId("Mi Esfera Neon!")).toBe("mi-esfera-neon");
    expect(sanitizePresetId("   ")).toBe("custom");
    expect(sanitizePresetId("---A__B---")).toBe("a-b");
  });

  it("guarda, carga y elimina presets en localStorage cuando no está en Tauri", async () => {
    const sphere = await saveUserDataPreset("sphere", "Mi Esfera", { sphereSize: 4 });
    const eq = await saveUserDataPreset("equalizer", "Mi EQ", { floorHz: 40 });

    expect(sphere.id).toBe("mi-esfera");
    expect(eq.id).toBe("mi-eq");

    const loaded = await loadUserPresets();
    expect(loaded.sphere).toHaveLength(1);
    expect(loaded.equalizer).toHaveLength(1);
    expect(getUserSpherePresetData("mi-esfera")).toEqual({ sphereSize: 4 });
    expect(getUserEqualizerPresetData("mi-eq")).toEqual({ floorHz: 40 });

    await deleteUserPreset("sphere", "mi-esfera");
    expect(getUserSpherePresetData("mi-esfera")).toBeUndefined();
    const afterDelete = await loadUserPresets();
    expect(afterDelete.sphere).toHaveLength(0);
  });

  it("sobrescribir un preset custom con el mismo nombre no lo duplica", async () => {
    await saveUserDataPreset("sphere", "Neon", { sphereSize: 2 });
    await saveUserDataPreset("sphere", "Neon", { sphereSize: 5 });

    const loaded = await loadUserPresets();
    expect(loaded.sphere).toHaveLength(1);
    expect(getUserSpherePresetData("neon")).toEqual({ sphereSize: 5 });
  });

  it("tolera JSON corrupto en localStorage sin romper", async () => {
    window.localStorage.setItem("audio-visualizer:user-presets", "{corrupto");
    const loaded = await loadUserPresets();
    expect(loaded).toEqual({ sphere: [], equalizer: [], background: [] });
  });

  it("delega en Tauri invoke cuando VITE_WEB_DEMO es false y __TAURI_INTERNALS__ está disponible", async () => {
    vi.stubEnv("VITE_WEB_DEMO", "false");
    const invoke = vi.fn().mockResolvedValue({
      sphere: [{ id: "neon", label: "Neon", data: { sphereSize: 2.5 } }],
      equalizer: [],
      background: [{ id: "noche", label: "Noche", file: "data:image/png;base64,AA==" }],
    });
    window.__TAURI_INTERNALS__ = { invoke };

    try {
      const loaded = await loadUserPresets();
      expect(invoke).toHaveBeenCalledWith("list_user_presets", undefined);
      expect(loaded.sphere).toHaveLength(1);
      expect(loaded.background).toHaveLength(1);
      expect(getUserSpherePresetData("neon")).toEqual({ sphereSize: 2.5 });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("bloquea colisiones con presets base (sin importar mayúsculas/espacios) y protege built-ins al borrar", async () => {
    SPHERE_PRESETS.splice(0, SPHERE_PRESETS.length, { id: "default", label: "Default" }, { id: "bachata", label: "Bachata" });
    EQUALIZER_PRESETS.splice(0, EQUALIZER_PRESETS.length, { id: "default", label: "Default" }, { id: "guitar", label: "Guitar" });
    BACKGROUND_PRESETS.splice(0, BACKGROUND_PRESETS.length, { id: "default", label: "Default", file: "/backgrounds/default.jpg" });

    await expect(createCustomSpherePreset("  BACHATA  ")).rejects.toThrow(/preset base/i);
    await expect(createCustomEqualizerPreset("Guitar")).rejects.toThrow(/preset base/i);
    const fakeFile = new File(["img"], "default.jpg", { type: "image/jpeg" });
    await expect(createCustomBackgroundPreset("Default", fakeFile)).rejects.toThrow(/preset base/i);

    await removeCustomPreset("sphere", "bachata");
    expect(SPHERE_PRESETS.some((p) => p.id === "bachata")).toBe(true);
  });
});
