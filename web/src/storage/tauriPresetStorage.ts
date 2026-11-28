import {
  emptyUserPresetsBundle,
  UserBackgroundPreset,
  UserDataPreset,
  UserPresetKind,
  UserPresetRepository,
  UserPresetsBundle,
} from "./types";

interface TauriInternals {
  invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: TauriInternals;
  }
}

export const hasTauriRuntime = (): boolean =>
  typeof window !== "undefined" && typeof window.__TAURI_INTERNALS__?.invoke === "function";

const invokeTauri = <T>(cmd: string, args?: Record<string, unknown>): Promise<T> =>
  window.__TAURI_INTERNALS__!.invoke<T>(cmd, args);

export const tauriPresetStorage: UserPresetRepository = {
  async list(): Promise<UserPresetsBundle> {
    try {
      return await invokeTauri<UserPresetsBundle>("list_user_presets");
    } catch (error) {
      console.error("Error al leer los presets del usuario.", error);
      return emptyUserPresetsBundle();
    }
  },

  async saveDataPreset(
    kind: "sphere" | "equalizer",
    name: string,
    data: Record<string, unknown>,
  ): Promise<UserDataPreset> {
    return invokeTauri<UserDataPreset>("save_user_preset", {
      kind,
      name: name.trim(),
      data,
    });
  },

  async saveBackground(name: string, file: File): Promise<UserBackgroundPreset> {
    const label = name.trim() || file.name.replace(/\.[^.]+$/, "");
    const extMatch = file.name.match(/\.([^.]+)$/);
    const extension = (extMatch?.[1] ?? "jpg").toLowerCase();
    const buffer = await file.arrayBuffer();
    const bytes = Array.from(new Uint8Array(buffer));

    return invokeTauri<UserBackgroundPreset>("save_user_background", {
      name: label,
      extension,
      bytes,
    });
  },

  async remove(kind: UserPresetKind, id: string): Promise<void> {
    await invokeTauri<void>("delete_user_preset", { kind, id });
  },
};
