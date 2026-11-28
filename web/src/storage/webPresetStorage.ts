import {
  emptyUserPresetsBundle,
  sanitizePresetId,
  UserBackgroundPreset,
  UserDataPreset,
  UserPresetKind,
  UserPresetRepository,
  UserPresetsBundle,
} from "./types";

const WEB_STORAGE_KEY = "audio-visualizer:user-presets";
const IDB_NAME = "audio-visualizer-db";
const IDB_STORE = "backgrounds";
const IDB_VERSION = 1;

const readLocalBundle = (): UserPresetsBundle => {
  try {
    const raw = window.localStorage.getItem(WEB_STORAGE_KEY);
    if (!raw) return emptyUserPresetsBundle();
    const parsed = JSON.parse(raw) as Partial<UserPresetsBundle>;
    return {
      sphere: Array.isArray(parsed.sphere) ? parsed.sphere : [],
      equalizer: Array.isArray(parsed.equalizer) ? parsed.equalizer : [],
      background: Array.isArray(parsed.background) ? parsed.background : [],
    };
  } catch {
    return emptyUserPresetsBundle();
  }
};

const writeLocalBundle = (bundle: UserPresetsBundle): void => {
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

const openBackgroundDb = (): Promise<IDBDatabase | null> => {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(IDB_NAME, IDB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
};

const listIndexedDbBackgrounds = async (): Promise<UserBackgroundPreset[] | null> => {
  const db = await openBackgroundDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => {
        db.close();
        resolve(Array.isArray(req.result) ? (req.result as UserBackgroundPreset[]) : []);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
};

const putIndexedDbBackground = async (item: UserBackgroundPreset): Promise<boolean> => {
  const db = await openBackgroundDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(item);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
};

const deleteIndexedDbBackground = async (id: string): Promise<boolean> => {
  const db = await openBackgroundDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
};

export const webPresetStorage: UserPresetRepository = {
  async list(): Promise<UserPresetsBundle> {
    const local = readLocalBundle();
    const idbBackgrounds = await listIndexedDbBackgrounds();
    return {
      sphere: local.sphere,
      equalizer: local.equalizer,
      background: idbBackgrounds ?? local.background,
    };
  },

  async saveDataPreset(
    kind: "sphere" | "equalizer",
    name: string,
    data: Record<string, unknown>,
  ): Promise<UserDataPreset> {
    const label = name.trim();
    const id = sanitizePresetId(label);
    const saved: UserDataPreset = { id, label, data };
    const bundle = readLocalBundle();
    bundle[kind] = [...bundle[kind].filter((item) => item.id !== id), saved];
    writeLocalBundle(bundle);
    return saved;
  },

  async saveBackground(name: string, file: File): Promise<UserBackgroundPreset> {
    const label = name.trim() || file.name.replace(/\.[^.]+$/, "");
    const id = sanitizePresetId(label);
    const dataUrl = await readFileAsDataUrl(file);
    const saved: UserBackgroundPreset = { id, label, file: dataUrl };

    const storedInIdb = await putIndexedDbBackground(saved);
    if (!storedInIdb) {
      const bundle = readLocalBundle();
      bundle.background = [...bundle.background.filter((item) => item.id !== id), saved];
      writeLocalBundle(bundle);
    }

    return saved;
  },

  async remove(kind: UserPresetKind, id: string): Promise<void> {
    if (kind === "background") {
      await deleteIndexedDbBackground(id);
    }
    const bundle = readLocalBundle();
    if (kind === "sphere") {
      bundle.sphere = bundle.sphere.filter((item) => item.id !== id);
    } else if (kind === "equalizer") {
      bundle.equalizer = bundle.equalizer.filter((item) => item.id !== id);
    } else {
      bundle.background = bundle.background.filter((item) => item.id !== id);
    }
    writeLocalBundle(bundle);
  },
};
