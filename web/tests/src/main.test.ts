import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { renderMock, canvasMock } = vi.hoisted(() => ({
  renderMock: vi.fn(),
  canvasMock: document.createElement("canvas"),
}));

vi.mock("../../src/visualizer/scene", () => ({
  bloomPass: { strength: 1.2, radius: 0.1, threshold: 0.1 },
  composer: { render: renderMock },
  renderer: { domElement: canvasMock },
}));

vi.mock("../../src/shaders/classicnoise3D.glsl", () => ({
  default: "// mock glsl",
}));

describe("main.ts (smoke test)", () => {
  const registeredKeydownListeners: EventListenerOrEventListenerObject[] = [];

  beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = "";
    document.body.classList.remove("ui-hidden");
    renderMock.mockClear();
    const originalAddEventListener = window.addEventListener.bind(window);
    vi.spyOn(window, "addEventListener").mockImplementation((type, listener, options) => {
      if (type === "keydown") {
        registeredKeydownListeners.push(listener);
      }
      return originalAddEventListener(type, listener, options);
    });
    vi.stubGlobal("requestAnimationFrame", vi.fn(() => 1));
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({}),
      }),
    );
  });

  afterEach(() => {
    for (const listener of registeredKeydownListeners.splice(0)) {
      window.removeEventListener("keydown", listener);
    }
    vi.restoreAllMocks();
  });

  it("arranca sin errores, monta los 3 paneles y el canvas, y renderiza el primer frame", async () => {
    await import("../../src/main");

    expect(document.body.contains(canvasMock)).toBe(true);
    expect(document.querySelector(".app-loader")).not.toBeNull();
    expect(document.querySelector(".eq-chart-panel")).not.toBeNull();
    expect(document.querySelector(".settings-panel")).not.toBeNull();
    await vi.waitFor(() => {
      expect(document.querySelector(".presets-panel")).not.toBeNull();
      expect(document.querySelector(".app-loader")?.classList.contains("is-hidden")).toBe(true);
    });
    expect(renderMock).toHaveBeenCalledTimes(1);
  });

  it("alterna la visibilidad de la UI con Ctrl+I sin interferir con Ctrl+Shift+I", async () => {
    await import("../../src/main");

    expect(document.body.classList.contains("ui-hidden")).toBe(false);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "i", ctrlKey: true, cancelable: true }));
    expect(document.body.classList.contains("ui-hidden")).toBe(true);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "I", ctrlKey: true, shiftKey: true, cancelable: true }));
    expect(document.body.classList.contains("ui-hidden")).toBe(true);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "i", ctrlKey: true, cancelable: true }));
    expect(document.body.classList.contains("ui-hidden")).toBe(false);
  });

  it("alterna pantalla completa con F11", async () => {
    const requestFullscreen = vi.fn().mockResolvedValue(undefined);
    const exitFullscreen = vi.fn().mockResolvedValue(undefined);
    let fullscreenEl: Element | null = null;

    Object.defineProperty(document.documentElement, "requestFullscreen", {
      configurable: true,
      value: requestFullscreen,
    });
    Object.defineProperty(document, "exitFullscreen", {
      configurable: true,
      value: exitFullscreen,
    });
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      get: () => fullscreenEl,
    });

    await import("../../src/main");

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F11", cancelable: true }));
    expect(requestFullscreen).toHaveBeenCalledTimes(1);
    expect(exitFullscreen).not.toHaveBeenCalled();

    fullscreenEl = document.documentElement;
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F11", cancelable: true }));
    expect(exitFullscreen).toHaveBeenCalledTimes(1);
  });
});
