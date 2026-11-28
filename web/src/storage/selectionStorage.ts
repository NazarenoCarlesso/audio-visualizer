import {
  BACKGROUND_PRESETS,
  BackgroundPresetId,
  EQUALIZER_PRESETS,
  EqualizerPresetId,
  SPHERE_PRESETS,
  SpherePresetId,
} from "../presets";

const STORAGE_KEY = "audio-visualizer:presets";

export interface PresetSelection {
  sphere: SpherePresetId;
  equalizer: EqualizerPresetId;
  background: BackgroundPresetId;
}

const DEFAULT_SELECTION: PresetSelection = {
  sphere: "default",
  equalizer: "default",
  background: "default",
};

const isSpherePresetId = (value: unknown): value is SpherePresetId =>
  typeof value === "string" &&
  SPHERE_PRESETS.some((preset) => preset.id === value);

const isEqualizerPresetId = (value: unknown): value is EqualizerPresetId =>
  typeof value === "string" &&
  EQUALIZER_PRESETS.some((preset) => preset.id === value);

const isBackgroundPresetId = (value: unknown): value is BackgroundPresetId =>
  typeof value === "string" &&
  BACKGROUND_PRESETS.some((preset) => preset.id === value);

export function loadSavedPresets(): PresetSelection {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SELECTION };

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return { ...DEFAULT_SELECTION };
    }

    const record = parsed as Record<string, unknown>;
    return {
      sphere: isSpherePresetId(record.sphere)
        ? record.sphere
        : DEFAULT_SELECTION.sphere,
      equalizer: isEqualizerPresetId(record.equalizer)
        ? record.equalizer
        : DEFAULT_SELECTION.equalizer,
      background: isBackgroundPresetId(record.background)
        ? record.background
        : DEFAULT_SELECTION.background,
    };
  } catch {
    return { ...DEFAULT_SELECTION };
  }
}

export function savePresets(selection: PresetSelection): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // Ignorar si localStorage no esta disponible (modo privado o cuota excedida).
  }
}
