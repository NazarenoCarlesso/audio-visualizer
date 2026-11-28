import { beforeEach, describe, expect, it } from "vitest";
import { loadSavedPresets, savePresets } from "../../src/storage";

describe("storage (localStorage presets)", () => {
  beforeEach(() => {
    window.localStorage.clear();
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
