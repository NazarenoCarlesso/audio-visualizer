import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  detectInitialLocale,
  getLocale,
  LOCALE_STORAGE_KEY,
  onLocaleChange,
  setLocale,
  t,
  TRANSLATIONS,
} from "../../../src/i18n";

describe("i18n", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("defaults to en when localStorage is empty and restores saved locale", () => {
    expect(detectInitialLocale()).toBe("en");

    window.localStorage.setItem(LOCALE_STORAGE_KEY, "es");
    expect(detectInitialLocale()).toBe("es");

    window.localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    expect(detectInitialLocale()).toBe("en");
  });

  it("switches locale dynamically, persists it, updates document metadata, and notifies listeners", () => {
    const listener = vi.fn();
    const unsubscribe = onLocaleChange(listener);

    setLocale("en");
    expect(getLocale()).toBe("en");
    expect(t().presets.title).toBe("Presets");
    expect(document.documentElement.lang).toBe("en");
    expect(document.title).toBe("3D Audio Visualizer");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(listener).toHaveBeenCalledWith("en");

    setLocale("es");
    expect(getLocale()).toBe("es");
    expect(t().presets.title).toBe("Configuraciones");
    expect(document.documentElement.lang).toBe("es");
    expect(document.title).toBe("Visualizador de audio 3D");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("es");
    expect(listener).toHaveBeenCalledWith("es");

    // Calling setLocale with the active locale is a no-op
    listener.mockClear();
    setLocale("es");
    expect(listener).not.toHaveBeenCalled();

    unsubscribe();
    setLocale("en");
    expect(listener).not.toHaveBeenCalled();
  });

  it("keeps full key parity between es and en dictionaries", () => {
    expect(Object.keys(TRANSLATIONS.en.bands)).toEqual(Object.keys(TRANSLATIONS.es.bands));
    expect(Object.keys(TRANSLATIONS.en.eq)).toEqual(Object.keys(TRANSLATIONS.es.eq));
    expect(Object.keys(TRANSLATIONS.en.settings.sections)).toEqual(
      Object.keys(TRANSLATIONS.es.settings.sections),
    );
    expect(Object.keys(TRANSLATIONS.en.settings.controls)).toEqual(
      Object.keys(TRANSLATIONS.es.settings.controls),
    );
    expect(Object.keys(TRANSLATIONS.en.presets)).toEqual(Object.keys(TRANSLATIONS.es.presets));
    expect(Object.keys(TRANSLATIONS.en.player)).toEqual(Object.keys(TRANSLATIONS.es.player));
    expect(TRANSLATIONS.es.settings.controls.upToHz("Graves")).toBe("Graves hasta (Hz)");
    expect(TRANSLATIONS.en.settings.controls.upToHz("Bass")).toBe("Bass max (Hz)");
  });
});
