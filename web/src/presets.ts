import { FREQUENCY, VISUAL } from "./config";
import {
  deleteUserPreset,
  getUserEqualizerPresetData,
  getUserSpherePresetData,
  loadUserPresets,
  sanitizePresetId,
  saveUserBackgroundPreset,
  saveUserDataPreset,
  UserPresetKind,
} from "./storage/userPresets";

export interface PresetItem {
  id: string;
  label: string;
  isCustom?: boolean;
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

const mergeWithUserPresets = <T extends PresetItem>(builtIn: T[], userItems: T[]): T[] => {
  const builtInIds = new Set(builtIn.map((item) => item.id));
  const customOnly = userItems
    .filter((item) => !builtInIds.has(item.id))
    .map((item) => ({ ...item, isCustom: true }));
  return [...builtIn, ...customOnly];
};

const resolvePublicPath = (path: string): string => {
  if (!path.startsWith("/")) return path;
  const base = import.meta.env.BASE_URL || "/";
  return `${base.endsWith("/") ? base : `${base}/`}${path.slice(1)}`;
};

export async function loadPresetsCatalog(): Promise<void> {
  try {
    const [res, userPresets] = await Promise.all([
      fetch(resolvePublicPath("/presets.json")),
      loadUserPresets(),
    ]);

    let builtInSphere = [...DEFAULT_SPHERE_PRESETS];
    let builtInEqualizer = [...DEFAULT_EQUALIZER_PRESETS];
    let builtInBackground = [...DEFAULT_BACKGROUND_PRESETS];

    if (res.ok) {
      const data = (await res.json()) as Record<string, unknown>;
      if (data && typeof data === "object") {
        if (Array.isArray(data.sphere)) {
          const items = data.sphere.filter(isPresetItem);
          if (items.length > 0) builtInSphere = items;
        }
        if (Array.isArray(data.equalizer)) {
          const items = data.equalizer.filter(isPresetItem);
          if (items.length > 0) builtInEqualizer = items;
        }
        if (Array.isArray(data.background)) {
          const items = data.background.filter(isBackgroundPresetItem);
          if (items.length > 0) builtInBackground = items;
        }
      }
    }

    replaceArray(
      SPHERE_PRESETS,
      mergeWithUserPresets(
        builtInSphere,
        userPresets.sphere.map(({ id, label }) => ({ id, label })),
      ),
    );
    replaceArray(
      EQUALIZER_PRESETS,
      mergeWithUserPresets(
        builtInEqualizer,
        userPresets.equalizer.map(({ id, label }) => ({ id, label })),
      ),
    );
    replaceArray(
      BACKGROUND_PRESETS,
      mergeWithUserPresets(builtInBackground, userPresets.background),
    );
  } catch (error) {
    console.error("Error al cargar el catálogo de presets.", error);
  }
}

const isBuiltInCollision = (presets: ReadonlyArray<PresetItem>, name: string): boolean => {
  const id = sanitizePresetId(name);
  return presets.some((item) => item.id === id && !item.isCustom);
};

export async function createCustomSpherePreset(name: string): Promise<PresetItem> {
  if (isBuiltInCollision(SPHERE_PRESETS, name)) {
    throw new Error("Ese nombre pertenece a un preset base.");
  }
  const saved = await saveUserDataPreset("sphere", name, { ...VISUAL });
  const item: PresetItem = { id: saved.id, label: saved.label, isCustom: true };
  const idx = SPHERE_PRESETS.findIndex((p) => p.id === item.id);
  if (idx >= 0) {
    SPHERE_PRESETS[idx] = item;
  } else {
    SPHERE_PRESETS.push(item);
  }
  return item;
}

export async function createCustomEqualizerPreset(name: string): Promise<PresetItem> {
  if (isBuiltInCollision(EQUALIZER_PRESETS, name)) {
    throw new Error("Ese nombre pertenece a un preset base.");
  }
  const saved = await saveUserDataPreset("equalizer", name, {
    floorHz: FREQUENCY.floorHz,
    ceilingHz: FREQUENCY.ceilingHz,
    crossovers: { ...FREQUENCY.crossovers },
    equalizer: { ...FREQUENCY.equalizer },
  });
  const item: PresetItem = { id: saved.id, label: saved.label, isCustom: true };
  const idx = EQUALIZER_PRESETS.findIndex((p) => p.id === item.id);
  if (idx >= 0) {
    EQUALIZER_PRESETS[idx] = item;
  } else {
    EQUALIZER_PRESETS.push(item);
  }
  return item;
}

export async function createCustomBackgroundPreset(
  name: string,
  file: File,
): Promise<BackgroundPresetItem> {
  if (isBuiltInCollision(BACKGROUND_PRESETS, name)) {
    throw new Error("Ese nombre pertenece a un preset base.");
  }
  const saved = await saveUserBackgroundPreset(name, file);
  const item: BackgroundPresetItem = {
    id: saved.id,
    label: saved.label,
    file: saved.file,
    isCustom: true,
  };
  const idx = BACKGROUND_PRESETS.findIndex((p) => p.id === item.id);
  if (idx >= 0) {
    BACKGROUND_PRESETS[idx] = item;
  } else {
    BACKGROUND_PRESETS.push(item);
  }
  return item;
}

export async function removeCustomPreset(kind: UserPresetKind, id: string): Promise<void> {
  await deleteUserPreset(kind, id);
  const target =
    kind === "sphere"
      ? SPHERE_PRESETS
      : kind === "equalizer"
        ? EQUALIZER_PRESETS
        : BACKGROUND_PRESETS;
  const idx = target.findIndex((item) => item.id === id && item.isCustom);
  if (idx >= 0) {
    target.splice(idx, 1);
  }
}

export function applyBackgroundPreset(backgroundPreset: BackgroundPresetId = "default") {
  const preset =
    BACKGROUND_PRESETS.find((item) => item.id === backgroundPreset) ??
    BACKGROUND_PRESETS[0];
  document.body.style.backgroundImage = `url("${resolvePublicPath(preset.file)}")`;
}

export async function loadSpherePreset(spherePreset: SpherePresetId = "default") {
  const customData = getUserSpherePresetData(spherePreset);
  if (customData) {
    Object.assign(VISUAL, customData);
    return;
  }

  try {
    const sphereRes = await fetch(resolvePublicPath(`/sphere/${spherePreset}.json`));
    if (sphereRes.ok) {
      const sphereData = await sphereRes.json();
      Object.assign(VISUAL, sphereData);
    }
  } catch (error) {
    console.error("Error al cargar la configuración de la esfera.", error);
  }
}

const applyEqualizerData = (eqData: Record<string, unknown>) => {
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
};

export async function loadEqualizerPreset(
  equalizerPreset: EqualizerPresetId = "default",
) {
  const customData = getUserEqualizerPresetData(equalizerPreset);
  if (customData) {
    applyEqualizerData(customData);
    return;
  }

  try {
    const equalizerRes = await fetch(resolvePublicPath(`/equalizer/${equalizerPreset}.json`));
    if (equalizerRes.ok) {
      const eqData = (await equalizerRes.json()) as Record<string, unknown>;
      applyEqualizerData(eqData);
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
