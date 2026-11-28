import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { renderMock, canvasMock } = vi.hoisted(() => ({
  renderMock: vi.fn(),
  canvasMock: document.createElement("canvas"),
}));

vi.mock("../../src/scene", () => ({
  bloomPass: { strength: 1.2, radius: 0.1, threshold: 0.1 },
  composer: { render: renderMock },
  renderer: { domElement: canvasMock },
}));

vi.mock("../../src/shaders/classicnoise3D.glsl", () => ({
  default: "// mock glsl",
}));

describe("main.ts (smoke test)", () => {
  beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = "";
    renderMock.mockClear();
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
    vi.restoreAllMocks();
  });

  it("arranca sin errores, monta los 3 paneles y el canvas, y renderiza el primer frame", async () => {
    await import("../../src/main");

    expect(document.body.contains(canvasMock)).toBe(true);
    expect(document.querySelector(".eq-chart-panel")).not.toBeNull();
    expect(document.querySelector(".settings-panel")).not.toBeNull();
    await vi.waitFor(() => {
      expect(document.querySelector(".presets-panel")).not.toBeNull();
    });
    expect(renderMock).toHaveBeenCalledTimes(1);
  });
});
