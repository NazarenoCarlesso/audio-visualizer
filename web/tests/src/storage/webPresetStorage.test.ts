import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { webPresetStorage } from "../../../src/storage/webPresetStorage";

const STORAGE_KEY = "audio-visualizer:user-presets";

function createFakeIndexedDb(initialItems: unknown[] = []) {
  const store = new Map<string, unknown>();
  for (const item of initialItems) {
    const record = item as { id: string };
    store.set(record.id, item);
  }

  return {
    store,
    open: vi.fn(() => {
      const request: Record<string, unknown> = {};
      queueMicrotask(() => {
        const db = {
          objectStoreNames: { contains: () => false },
          createObjectStore: vi.fn(),
          close: vi.fn(),
          transaction: (_storeName: string, _mode: string) => {
            const tx: Record<string, unknown> = {};
            const objectStore = {
              getAll: () => {
                const req: Record<string, unknown> = {};
                queueMicrotask(() => {
                  req.result = Array.from(store.values());
                  (req.onsuccess as (() => void) | undefined)?.();
                });
                return req;
              },
              put: (item: { id: string }) => {
                store.set(item.id, item);
                queueMicrotask(() => {
                  (tx.oncomplete as (() => void) | undefined)?.();
                });
              },
              delete: (id: string) => {
                store.delete(id);
                queueMicrotask(() => {
                  (tx.oncomplete as (() => void) | undefined)?.();
                });
              },
            };
            return Object.assign(tx, { objectStore: () => objectStore });
          },
        };
        request.result = db;
        (request.onupgradeneeded as (() => void) | undefined)?.();
        (request.onsuccess as (() => void) | undefined)?.();
      });
      return request;
    }),
  };
}

describe("webPresetStorage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns empty bundle when localStorage is empty or corrupt", async () => {
    vi.stubGlobal("indexedDB", undefined);

    await expect(webPresetStorage.list()).resolves.toEqual({
      sphere: [],
      equalizer: [],
      background: [],
    });

    window.localStorage.setItem(STORAGE_KEY, "{not-valid-json");
    await expect(webPresetStorage.list()).resolves.toEqual({
      sphere: [],
      equalizer: [],
      background: [],
    });
  });

  it("saves, overwrites, lists, and removes sphere and equalizer presets", async () => {
    vi.stubGlobal("indexedDB", undefined);

    const s1 = await webPresetStorage.saveDataPreset("sphere", "  Neon Wave  ", {
      sphereSize: 1.5,
    });
    expect(s1).toEqual({ id: "neon-wave", label: "Neon Wave", data: { sphereSize: 1.5 } });

    await webPresetStorage.saveDataPreset("sphere", "Neon Wave", { sphereSize: 2.0 });
    await webPresetStorage.saveDataPreset("equalizer", "Bass Boost", { floorHz: 25 });

    const listed = await webPresetStorage.list();
    expect(listed.sphere).toEqual([
      { id: "neon-wave", label: "Neon Wave", data: { sphereSize: 2.0 } },
    ]);
    expect(listed.equalizer).toEqual([
      { id: "bass-boost", label: "Bass Boost", data: { floorHz: 25 } },
    ]);

    await webPresetStorage.remove("sphere", "neon-wave");
    await webPresetStorage.remove("equalizer", "bass-boost");

    await expect(webPresetStorage.list()).resolves.toEqual({
      sphere: [],
      equalizer: [],
      background: [],
    });
  });

  it("falls back to localStorage for backgrounds when IndexedDB is unavailable", async () => {
    vi.stubGlobal("indexedDB", undefined);

    const file = new File(["hello"], "night-sky.png", { type: "image/png" });
    const saved = await webPresetStorage.saveBackground("", file);

    expect(saved.id).toBe("night-sky");
    expect(saved.label).toBe("night-sky");
    expect(saved.file).toMatch(/^data:image\/png;base64,/);

    const listed = await webPresetStorage.list();
    expect(listed.background).toHaveLength(1);

    await webPresetStorage.remove("background", "night-sky");
    const afterRemove = await webPresetStorage.list();
    expect(afterRemove.background).toEqual([]);
  });

  it("stores, lists, and deletes backgrounds via IndexedDB when available", async () => {
    const fakeIdb = createFakeIndexedDb();
    vi.stubGlobal("indexedDB", fakeIdb);

    const file = new File(["img"], "aurora.jpg", { type: "image/jpeg" });
    const saved = await webPresetStorage.saveBackground("Aurora", file);

    expect(saved.id).toBe("aurora");
    expect(fakeIdb.store.has("aurora")).toBe(true);

    const listed = await webPresetStorage.list();
    expect(listed.background).toEqual([saved]);

    await webPresetStorage.remove("background", "aurora");
    expect(fakeIdb.store.has("aurora")).toBe(false);
  });
});
