import {
  BufferAttribute,
  BufferGeometry,
  Color,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
} from "three";
import classicNoise3D from "../shaders/classicnoise3D.glsl?raw";
import sphereDisplacement from "../shaders/sphereDisplacement.glsl?raw";
import { VISUAL, EQ_BAND_DEFINITIONS } from "../config";

// El shader comparte con Rust las bandas ya suavizadas y calcula el desplazamiento
// en la GPU. `cnoise` aporta variacion organica al relieve del audio.
export const audioUniforms = {
  uTime: { value: 0 },
  uBands: { value: new Float32Array(EQ_BAND_DEFINITIONS.length) },
  uGlobalAmplitude: { value: 0 },
  uAudioDeformation: { value: VISUAL.audioDeformation },
  uPoleInfluence: { value: VISUAL.poleInfluence },
  uPoleBlend: { value: VISUAL.poleBlend },
  uSeamInfluence: { value: VISUAL.seamInfluence },
  uSeamWidth: { value: VISUAL.seamWidth },
  uNoiseScale: { value: VISUAL.noiseScale },
  uNoiseSpeed: { value: VISUAL.noiseSpeed },
  uNoiseInfluence: { value: VISUAL.noiseInfluence },
  uNoiseAmount: { value: VISUAL.noiseAmount },
  uSectorEdgeBlend: { value: VISUAL.sectorEdgeBlend },
};

export let sphereGeometry = new IcosahedronGeometry(1, VISUAL.detail);

const vertexColor = new Color();

export const updateSphereColors = (geometry: BufferGeometry) => {
  const positions = geometry.getAttribute("position");
  const colors = new Float32Array(positions.count * 3);
  for (let vertex = 0; vertex < positions.count; vertex += 1) {
    const x = positions.getX(vertex);
    const z = positions.getZ(vertex);
    // Usa la direccion del punto para repartir el degradado de color alrededor de la malla.
    const angle = (Math.atan2(z, x) + Math.PI) / (Math.PI * 2);
    vertexColor.setHSL(
      VISUAL.colorHueStart + angle * VISUAL.colorHueRange,
      VISUAL.colorSaturation,
      VISUAL.colorLightness,
    );
    vertexColor.toArray(colors, vertex * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
};

updateSphereColors(sphereGeometry);

export const sphereMaterial = new MeshBasicMaterial({
  vertexColors: true,
  wireframe: true,
  transparent: true,
  opacity: VISUAL.wireOpacity,
  blending: NormalBlending,
  depthWrite: false,
});

sphereMaterial.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, audioUniforms);
  shader.vertexShader = shader.vertexShader.replace(
    "#include <common>",
    `#include <common>\n${classicNoise3D}\n${sphereDisplacement}`,
  );
  shader.vertexShader = shader.vertexShader.replace(
    "#include <begin_vertex>",
    "vec3 transformed = computeSpherePosition(position);",
  );
};

sphereMaterial.customProgramCacheKey = () => "audio-classic-noise-eight-sectors-v3";

export const sphere = new Mesh(sphereGeometry, sphereMaterial);

sphere.scale.setScalar(VISUAL.sphereSize);

sphere.position.y = 0.9;
