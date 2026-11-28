import { beforeEach, describe, expect, it } from "vitest";
import { BACKGROUND_PRESETS, EQUALIZER_PRESETS, SPHERE_PRESETS } from "../../../src/presets";
import { loadSavedPresets, savePresets } from "../../../src/storage";

describe("storage (localStorage presets)", () => {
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
    BACKGROUND_PRESETS.splice(
      0,
      BACKGROUND_PRESETS.length,
      { id: "default", label: "Default", file: "/backgrounds/default.jpg" },
      { id: "melancholic", label: "Melancholic", file: "/backgrounds/melancholic.jpg" },
    );
  });

  it("devuelve default cuando no hay nada guardado", () => {
    expect(loadSavedPresets()).toEqual({
      sphere: "default",
      equalizer: "default",
      background: "default",
    });
  });

  it("guarda y recupera la selección correctamente", () => {
    savePresets({ sphere: "bachata", equalizer: "guitar", background: "melancholic" });
    expect(loadSavedPresets()).toEqual({
      sphere: "bachata",
      equalizer: "guitar",
      background: "melancholic",
    });
  });

  it("hace fallback a default si hay JSON corrupto o presets desconocidos", () => {
    window.localStorage.setItem("audio-visualizer:presets", "{invalido");
    expect(loadSavedPresets()).toEqual({
      sphere: "default",
      equalizer: "default",
      background: "default",
    });

    window.localStorage.setItem(
      "audio-visualizer:presets",
      JSON.stringify({ sphere: "inexistente", equalizer: "guitar", background: "melancholic" }),
    );
    expect(loadSavedPresets()).toEqual({
      sphere: "default",
      equalizer: "guitar",
      background: "melancholic",
    });
  });
});
