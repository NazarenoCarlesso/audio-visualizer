export type UserPresetKind = "sphere" | "equalizer" | "background";

export interface UserDataPreset {
  id: string;
  label: string;
  data: Record<string, unknown>;
}

export interface UserBackgroundPreset {
  id: string;
  label: string;
  file: string;
}

export interface UserPresetsBundle {
  sphere: UserDataPreset[];
  equalizer: UserDataPreset[];
  background: UserBackgroundPreset[];
}

interface TauriInternals {
  invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: TauriInternals;
  }
}

const WEB_STORAGE_KEY = "audio-visualizer:user-presets";

const sphereDataCache = new Map<string, Record<string, unknown>>();
const equalizerDataCache = new Map<string, Record<string, unknown>>();

const isTauriRuntime = (): boolean =>
  typeof window !== "undefined" && typeof window.__TAURI_INTERNALS__?.invoke === "function";

const invokeTauri = <T>(cmd: string, args?: Record<string, unknown>): Promise<T> =>
  window.__TAURI_INTERNALS__!.invoke<T>(cmd, args);

export function sanitizePresetId(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]+/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "custom";
}

const emptyBundle = (): UserPresetsBundle => ({
  sphere: [],
  equalizer: [],
  background: [],
});

const readWebBundle = (): UserPresetsBundle => {
  try {
    const raw = window.localStorage.getItem(WEB_STORAGE_KEY);
    if (!raw) return emptyBundle();
    const parsed = JSON.parse(raw) as Partial<UserPresetsBundle>;
    return {
      sphere: Array.isArray(parsed.sphere) ? parsed.sphere : [],
      equalizer: Array.isArray(parsed.equalizer) ? parsed.equalizer : [],
      background: Array.isArray(parsed.background) ? parsed.background : [],
    };
  } catch {
    return emptyBundle();
  }
};

const writeWebBundle = (bundle: UserPresetsBundle): void => {
  try {
    window.localStorage.setItem(WEB_STORAGE_KEY, JSON.stringify(bundle));
  } catch {
    // Ignorar si localStorage no está disponible o excede la cuota.
  }
};

const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.readAsDataURL(file);
  });

export function getUserSpherePresetData(id: string): Record<string, unknown> | undefined {
  return sphereDataCache.get(id);
}

export function getUserEqualizerPresetData(id: string): Record<string, unknown> | undefined {
  return equalizerDataCache.get(id);
}

export async function loadUserPresets(): Promise<UserPresetsBundle> {
  let bundle: UserPresetsBundle;
  if (isTauriRuntime()) {
    try {
      bundle = await invokeTauri<UserPresetsBundle>("list_user_presets");
    } catch (error) {
      console.error("Error al leer los presets del usuario.", error);
      bundle = emptyBundle();
    }
  } else {
    bundle = readWebBundle();
  }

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
  const label = name.trim();
  const clonedData = JSON.parse(JSON.stringify(data)) as Record<string, unknown>;

  let saved: UserDataPreset;
  if (isTauriRuntime()) {
    saved = await invokeTauri<UserDataPreset>("save_user_preset", {
      kind,
      name: label,
      data: clonedData,
    });
  } else {
    const id = sanitizePresetId(label);
    saved = { id, label, data: clonedData };
    const bundle = readWebBundle();
    const list = bundle[kind].filter((item) => item.id !== id);
    list.push(saved);
    bundle[kind] = list;
    writeWebBundle(bundle);
  }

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
  const label = name.trim() || file.name.replace(/\.[^.]+$/, "");
  const extMatch = file.name.match(/\.([^.]+)$/);
  const extension = (extMatch?.[1] ?? "jpg").toLowerCase();

  if (isTauriRuntime()) {
    const buffer = await file.arrayBuffer();
    const bytes = Array.from(new Uint8Array(buffer));
    return invokeTauri<UserBackgroundPreset>("save_user_background", {
      name: label,
      extension,
      bytes,
    });
  }

  const dataUrl = await readFileAsDataUrl(file);
  const id = sanitizePresetId(label);
  const saved: UserBackgroundPreset = { id, label, file: dataUrl };
  const bundle = readWebBundle();
  bundle.background = [...bundle.background.filter((item) => item.id !== id), saved];
  writeWebBundle(bundle);
  return saved;
}

export async function deleteUserPreset(kind: UserPresetKind, id: string): Promise<void> {
  if (isTauriRuntime()) {
    await invokeTauri<void>("delete_user_preset", { kind, id });
  } else {
    const bundle = readWebBundle();
    if (kind === "sphere") {
      bundle.sphere = bundle.sphere.filter((item) => item.id !== id);
    } else if (kind === "equalizer") {
      bundle.equalizer = bundle.equalizer.filter((item) => item.id !== id);
    } else {
      bundle.background = bundle.background.filter((item) => item.id !== id);
    }
    writeWebBundle(bundle);
  }

  if (kind === "sphere") {
    sphereDataCache.delete(id);
  } else if (kind === "equalizer") {
    equalizerDataCache.delete(id);
  }
}
