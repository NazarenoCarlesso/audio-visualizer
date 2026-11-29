import { afterEach, describe, expect, it, vi } from "vitest";
import {
  hasTauriRuntime,
  tauriPresetStorage,
} from "../../../src/storage/tauriPresetStorage";

describe("tauriPresetStorage", () => {
  afterEach(() => {
    delete window.__TAURI_INTERNALS__;
    vi.restoreAllMocks();
  });

  it("detects whether Tauri runtime is available", () => {
    expect(hasTauriRuntime()).toBe(false);

    window.__TAURI_INTERNALS__ = { invoke: vi.fn() };
    expect(hasTauriRuntime()).toBe(true);
  });

  it("lists presets via invoke and falls back to empty bundle on error", async () => {
    const bundle = {
      sphere: [{ id: "neon", label: "Neon", data: { sphereSize: 2 } }],
      equalizer: [],
      background: [],
    };
    const invoke = vi.fn().mockResolvedValueOnce(bundle);
    window.__TAURI_INTERNALS__ = { invoke };

    await expect(tauriPresetStorage.list()).resolves.toEqual(bundle);
    expect(invoke).toHaveBeenCalledWith("list_user_presets", undefined);

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    invoke.mockRejectedValueOnce(new Error("IPC failed"));
    await expect(tauriPresetStorage.list()).resolves.toEqual({
      sphere: [],
      equalizer: [],
      background: [],
    });
    expect(errorSpy).toHaveBeenCalled();
  });

  it("saves sphere and equalizer data presets with trimmed names", async () => {
    const saved = { id: "bass", label: "Bass", data: { floorHz: 30 } };
    const invoke = vi.fn().mockResolvedValue(saved);
    window.__TAURI_INTERNALS__ = { invoke };

    const result = await tauriPresetStorage.saveDataPreset("equalizer", "  Bass  ", {
      floorHz: 30,
    });

    expect(result).toEqual(saved);
    expect(invoke).toHaveBeenCalledWith("save_user_preset", {
      kind: "equalizer",
      name: "Bass",
      data: { floorHz: 30 },
    });
  });

  it("saves background presets with extracted extension and bytes", async () => {
    const saved = { id: "sunset", label: "Sunset", file: "data:image/png;base64,AQID" };
    const invoke = vi.fn().mockResolvedValue(saved);
    window.__TAURI_INTERNALS__ = { invoke };

    const file = new File([new Uint8Array([1, 2, 3])], "sunset.PNG", {
      type: "image/png",
    });

    const result = await tauriPresetStorage.saveBackground("  ", file);

    expect(result).toEqual(saved);
    expect(invoke).toHaveBeenCalledWith("save_user_background", {
      name: "sunset",
      extension: "png",
      bytes: [1, 2, 3],
    });
  });

  it("defaults background extension to jpg when filename has no extension", async () => {
    const invoke = vi.fn().mockResolvedValue({
      id: "cover",
      label: "Cover",
      file: "data:image/jpeg;base64,AA==",
    });
    window.__TAURI_INTERNALS__ = { invoke };

    const file = new File([new Uint8Array([0])], "wallpaper", {
      type: "image/jpeg",
    });

    await tauriPresetStorage.saveBackground("Cover", file);

    expect(invoke).toHaveBeenCalledWith("save_user_background", {
      name: "Cover",
      extension: "jpg",
      bytes: [0],
    });
  });

  it("deletes user presets via invoke", async () => {
    const invoke = vi.fn().mockResolvedValue(undefined);
    window.__TAURI_INTERNALS__ = { invoke };

    await tauriPresetStorage.remove("sphere", "neon");

    expect(invoke).toHaveBeenCalledWith("delete_user_preset", {
      kind: "sphere",
      id: "neon",
    });
  });
});
