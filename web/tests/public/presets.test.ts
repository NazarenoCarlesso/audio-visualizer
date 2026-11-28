import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  EQ_BAND_DEFINITIONS,
  NYQUIST_HZ,
  VISUAL,
} from "../../src/config";
import type { BackgroundPresetItem, PresetItem } from "../../src/presets";

const PUBLIC_DIR = resolve(__dirname, "../../public");
const PRESETS_CATALOG_PATH = resolve(PUBLIC_DIR, "presets.json");

interface PresetsCatalogFile {
  sphere: PresetItem[];
  equalizer: PresetItem[];
  background: BackgroundPresetItem[];
}

const catalog = JSON.parse(
  readFileSync(PRESETS_CATALOG_PATH, "utf-8"),
) as PresetsCatalogFile;

describe("presets.json catalog", () => {
  it("existe y define listas no vacías para sphere, equalizer y background", () => {
    expect(existsSync(PRESETS_CATALOG_PATH)).toBe(true);
    expect(Array.isArray(catalog.sphere)).toBe(true);
    expect(catalog.sphere.length).toBeGreaterThan(0);
    expect(Array.isArray(catalog.equalizer)).toBe(true);
    expect(catalog.equalizer.length).toBeGreaterThan(0);
    expect(Array.isArray(catalog.background)).toBe(true);
    expect(catalog.background.length).toBeGreaterThan(0);
  });
});

describe("Sphere presets JSON", () => {
  const validVisualKeys = new Set(Object.keys(VISUAL));

  for (const preset of catalog.sphere) {
    it(`"${preset.id}" existe, es JSON válido y tiene propiedades numéricas válidas`, () => {
      const filePath = resolve(PUBLIC_DIR, "sphere", `${preset.id}.json`);
      expect(existsSync(filePath)).toBe(true);

      const data = JSON.parse(readFileSync(filePath, "utf-8")) as Record<string, unknown>;
      const keys = Object.keys(data);
      expect(keys.length).toBeGreaterThan(0);

      for (const [key, value] of Object.entries(data)) {
        expect(validVisualKeys.has(key), `Clave desconocida en sphere/${preset.id}.json: ${key}`).toBe(true);
        expect(typeof value, `Valor no numérico en ${key}`).toBe("number");
        expect(Number.isFinite(value), `Valor no finito en ${key}`).toBe(true);
      }
    });
  }
});

describe("Equalizer presets JSON", () => {
  const expectedBandKeys = EQ_BAND_DEFINITIONS.map((band) => band.key);
  const expectedCrossoverKeys = EQ_BAND_DEFINITIONS.flatMap((band) =>
    "crossoverKey" in band ? [band.crossoverKey] : [],
  );

  for (const preset of catalog.equalizer) {
    it(`"${preset.id}" existe, tiene todas las bandas y cruces ordenados`, () => {
      const filePath = resolve(PUBLIC_DIR, "equalizer", `${preset.id}.json`);
      expect(existsSync(filePath)).toBe(true);

      const data = JSON.parse(readFileSync(filePath, "utf-8")) as {
        floorHz: number;
        ceilingHz: number;
        crossovers: Record<string, number>;
        equalizer: Record<string, number>;
      };

      expect(typeof data.floorHz).toBe("number");
      expect(typeof data.ceilingHz).toBe("number");
      expect(data.floorHz).toBeGreaterThan(0);
      expect(data.ceilingHz).toBeLessThanOrEqual(NYQUIST_HZ);

      // Validar que existan todos los crossovers y estén estrictamente ordenados
      let prevHz = data.floorHz;
      for (const key of expectedCrossoverKeys) {
        const hz = data.crossovers[key];
        expect(typeof hz, `Falta crossover "${key}"`).toBe("number");
        expect(hz, `Crossover "${key}" (${hz}) debe ser mayor que ${prevHz}`).toBeGreaterThan(prevHz);
        prevHz = hz;
      }
      expect(data.ceilingHz).toBeGreaterThan(prevHz);

      // Validar que existan todas las bandas del ecualizador con ganancia válida
      for (const key of expectedBandKeys) {
        const gain = data.equalizer[key];
        expect(typeof gain, `Falta banda "${key}"`).toBe("number");
        expect(Number.isFinite(gain)).toBe(true);
        expect(gain).toBeGreaterThanOrEqual(0);
      }
    });
  }
});

describe("Background presets files", () => {
  for (const preset of catalog.background) {
    it(`"${preset.id}" apunta a un archivo existente en public/`, () => {
      const relativeFile = preset.file.replace(/^\/+/, "");
      const filePath = resolve(PUBLIC_DIR, relativeFile);
      expect(existsSync(filePath), `No existe ${preset.file}`).toBe(true);
    });
  }
});
