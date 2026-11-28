import { describe, expect, it, vi } from "vitest";

const {
  setPixelRatioMock,
  rendererSetSizeMock,
  composerAddPassMock,
  composerSetSizeMock,
} = vi.hoisted(() => ({
  setPixelRatioMock: vi.fn(),
  rendererSetSizeMock: vi.fn(),
  composerAddPassMock: vi.fn(),
  composerSetSizeMock: vi.fn(),
}));

vi.mock("three", async (importOriginal) => {
  const actual = await importOriginal<typeof import("three")>();
  class MockWebGLRenderer {
    domElement = document.createElement("canvas");
    outputColorSpace = "";
    setPixelRatio(ratio: number) {
      setPixelRatioMock(ratio);
    }
    setSize(w: number, h: number) {
      rendererSetSizeMock(w, h);
    }
  }
  return {
    ...actual,
    WebGLRenderer: MockWebGLRenderer,
  };
});

vi.mock("three/addons/postprocessing/EffectComposer.js", () => ({
  EffectComposer: class MockEffectComposer {
    addPass = composerAddPassMock;
    setSize = composerSetSizeMock;
  },
}));

vi.mock("three/addons/postprocessing/RenderPass.js", () => ({
  RenderPass: class MockRenderPass {},
}));

vi.mock("three/addons/postprocessing/UnrealBloomPass.js", () => ({
  UnrealBloomPass: class MockUnrealBloomPass {
    constructor(
      public resolution: unknown,
      public strength: number,
      public radius: number,
      public threshold: number,
    ) {}
  },
}));

vi.mock("../../../src/shaders/classicnoise3D.glsl", () => ({
  default: "// mock glsl",
}));

import { bloomPass, camera, renderer, scene } from "../../../src/visualizer/scene";
import { sphere } from "../../../src/visualizer/sphere";
import { VISUAL } from "../../../src/config";

describe("scene.ts (smoke test)", () => {
  it("configura la escena, cámara, luces, esfera y pases de postprocesado", () => {
    expect(scene.children).toContain(sphere);
    expect(scene.children.length).toBeGreaterThanOrEqual(3);
    expect(camera.position.x).toBe(0);
    expect(camera.position.y).toBe(2.6);
    expect(camera.position.z).toBe(6);
    expect(renderer.outputColorSpace).toBeTruthy();
    expect(bloomPass.strength).toBe(VISUAL.bloomStrength);
  });

  it("actualiza cámara, renderer y composer al redimensionar la ventana", () => {
    Object.defineProperty(window, "innerWidth", { value: 1600, configurable: true });
    Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });

    window.dispatchEvent(new Event("resize"));

    expect(camera.aspect).toBe(2);
    expect(rendererSetSizeMock).toHaveBeenLastCalledWith(1600, 800);
    expect(composerSetSizeMock).toHaveBeenLastCalledWith(1600, 800);
  });
});
