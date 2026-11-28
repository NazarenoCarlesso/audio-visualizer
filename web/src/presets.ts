import { FREQUENCY, VISUAL } from "./config";

export interface PresetItem {
  id: string;
  label: string;
}

export interface BackgroundPresetItem extends PresetItem {
  file: string;
}

export type SpherePresetId = string;
export type EqualizerPresetId = string;
export type BackgroundPresetId = string;

const DEFAULT_SPHERE_PRESETS: PresetItem[] = [
  { id: "default", label: "Default" },
];

const DEFAULT_EQUALIZER_PRESETS: PresetItem[] = [
  { id: "default", label: "Default" },
];

const DEFAULT_BACKGROUND_PRESETS: BackgroundPresetItem[] = [
  { id: "default", label: "Default", file: "/backgrounds/default.jpg" },
];

export const SPHERE_PRESETS: PresetItem[] = [...DEFAULT_SPHERE_PRESETS];
export const EQUALIZER_PRESETS: PresetItem[] = [...DEFAULT_EQUALIZER_PRESETS];
export const BACKGROUND_PRESETS: BackgroundPresetItem[] = [...DEFAULT_BACKGROUND_PRESETS];

const isPresetItem = (value: unknown): value is PresetItem =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as PresetItem).id === "string" &&
  typeof (value as PresetItem).label === "string";

const isBackgroundPresetItem = (value: unknown): value is BackgroundPresetItem =>
  isPresetItem(value) && typeof (value as BackgroundPresetItem).file === "string";

const replaceArray = <T>(target: T[], items: T[]) => {
  target.splice(0, target.length, ...items);
};

export async function loadPresetsCatalog(): Promise<void> {
  try {
    const res = await fetch("/presets.json");
    if (!res.ok) return;

    const data = (await res.json()) as Record<string, unknown>;
    if (!data || typeof data !== "object") return;

    if (Array.isArray(data.sphere)) {
      const items = data.sphere.filter(isPresetItem);
      if (items.length > 0) replaceArray(SPHERE_PRESETS, items);
    }

    if (Array.isArray(data.equalizer)) {
      const items = data.equalizer.filter(isPresetItem);
      if (items.length > 0) replaceArray(EQUALIZER_PRESETS, items);
    }

    if (Array.isArray(data.background)) {
      const items = data.background.filter(isBackgroundPresetItem);
      if (items.length > 0) replaceArray(BACKGROUND_PRESETS, items);
    }
  } catch (error) {
    console.error("Error al cargar el catálogo de presets.", error);
  }
}

export function applyBackgroundPreset(backgroundPreset: BackgroundPresetId = "default") {
  const preset =
    BACKGROUND_PRESETS.find((item) => item.id === backgroundPreset) ??
    BACKGROUND_PRESETS[0];
  document.body.style.backgroundImage = `url("${preset.file}")`;
}

export async function loadSpherePreset(spherePreset: SpherePresetId = "default") {
  try {
    const sphereRes = await fetch(`/sphere/${spherePreset}.json`);
    if (sphereRes.ok) {
      const sphereData = await sphereRes.json();
      Object.assign(VISUAL, sphereData);
    }
  } catch (error) {
    console.error("Error al cargar la configuración de la esfera.", error);
  }
}

export async function loadEqualizerPreset(
  equalizerPreset: EqualizerPresetId = "default",
) {
  try {
    const equalizerRes = await fetch(`/equalizer/${equalizerPreset}.json`);
    if (equalizerRes.ok) {
      const eqData = await equalizerRes.json();
      if (typeof eqData.floorHz === "number") {
        FREQUENCY.floorHz = eqData.floorHz;
      }
      if (typeof eqData.ceilingHz === "number") {
        FREQUENCY.ceilingHz = eqData.ceilingHz;
      }
      if (eqData.crossovers && typeof eqData.crossovers === "object") {
        Object.assign(FREQUENCY.crossovers, eqData.crossovers);
      }
      if (eqData.equalizer && typeof eqData.equalizer === "object") {
        Object.assign(FREQUENCY.equalizer, eqData.equalizer);
      }
    }
  } catch (error) {
    console.error("Error al cargar la configuración del ecualizador.", error);
  }
}

export async function loadConfig(
  spherePreset: SpherePresetId = "default",
  equalizerPreset: EqualizerPresetId = "default",
) {
  await Promise.all([
    loadSpherePreset(spherePreset),
    loadEqualizerPreset(equalizerPreset),
  ]);
}
