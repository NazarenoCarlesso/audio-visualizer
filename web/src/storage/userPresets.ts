import { isWebDemoMode } from "../audioSources/wsAudioSource";
import { hasTauriRuntime, tauriPresetStorage } from "./tauriPresetStorage";
import { webPresetStorage } from "./webPresetStorage";
import {
  sanitizePresetId,
  UserBackgroundPreset,
  UserDataPreset,
  UserPresetKind,
  UserPresetRepository,
  UserPresetsBundle,
} from "./types";

export type {
  UserBackgroundPreset,
  UserDataPreset,
  UserPresetKind,
  UserPresetRepository,
  UserPresetsBundle,
};
export { sanitizePresetId };

const sphereDataCache = new Map<string, Record<string, unknown>>();
const equalizerDataCache = new Map<string, Record<string, unknown>>();

const getRepository = (): UserPresetRepository =>
  !isWebDemoMode() && hasTauriRuntime() ? tauriPresetStorage : webPresetStorage;

export function getUserSpherePresetData(id: string): Record<string, unknown> | undefined {
  return sphereDataCache.get(id);
}

export function getUserEqualizerPresetData(id: string): Record<string, unknown> | undefined {
  return equalizerDataCache.get(id);
}

export async function loadUserPresets(): Promise<UserPresetsBundle> {
  const bundle = await getRepository().list();

  sphereDataCache.clear();
  for (const item of bundle.sphere) {
    sphereDataCache.set(item.id, item.data);
  }

  equalizerDataCache.clear();
  for (const item of bundle.equalizer) {
    equalizerDataCache.set(item.id, item.data);
  }

  return bundle;
}

export async function saveUserDataPreset(
  kind: "sphere" | "equalizer",
  name: string,
  data: Record<string, unknown>,
): Promise<UserDataPreset> {
  const clonedData = JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
  const saved = await getRepository().saveDataPreset(kind, name, clonedData);

  if (kind === "sphere") {
    sphereDataCache.set(saved.id, saved.data);
  } else {
    equalizerDataCache.set(saved.id, saved.data);
  }

  return saved;
}

export async function saveUserBackgroundPreset(
  name: string,
  file: File,
): Promise<UserBackgroundPreset> {
  return getRepository().saveBackground(name, file);
}

export async function deleteUserPreset(kind: UserPresetKind, id: string): Promise<void> {
  await getRepository().remove(kind, id);

  if (kind === "sphere") {
    sphereDataCache.delete(id);
  } else if (kind === "equalizer") {
    equalizerDataCache.delete(id);
  }
}
