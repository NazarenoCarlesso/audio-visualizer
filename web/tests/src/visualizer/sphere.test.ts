import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../../src/shaders/classicnoise3D.glsl", () => ({
  default: "// mock glsl",
}));

import { audioUniforms, sphere, sphereMaterial, updateSphereColors } from "../../../src/visualizer/sphere";

describe("sphere.ts (smoke test)", () => {
  it("inicializa la malla 3D, el material y los uniforms de audio", () => {
    expect(sphere).toBeInstanceOf(THREE.Mesh);
    expect(sphereMaterial).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(audioUniforms.uBands.value).toHaveLength(8);
  });

  it("updateSphereColors genera un atributo color RGB válido para cada vértice", () => {
    const geometry = new THREE.IcosahedronGeometry(1, 2);
    updateSphereColors(geometry);

    const colorAttr = geometry.getAttribute("color");
    expect(colorAttr).toBeDefined();
    expect(colorAttr.count).toBe(geometry.getAttribute("position").count);
    for (let i = 0; i < colorAttr.array.length; i += 1) {
      const value = colorAttr.array[i];
      expect(Number.isFinite(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
    geometry.dispose();
  });
});
