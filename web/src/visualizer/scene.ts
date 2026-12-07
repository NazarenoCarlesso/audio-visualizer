import {
  Color,
  DirectionalLight,
  HemisphereLight,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { VISUAL } from "../config";
import { sphere } from "./sphere";

export const scene = new Scene();

scene.background = new Color(0x000000);

export const camera = new PerspectiveCamera(
  120,
  window.innerWidth / window.innerHeight,
  0.1,
  100,
);

const updateCameraForViewport = () => {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.aspect = aspect;
  // En pantallas verticales (móvil), alejar ligeramente la cámara para encuadrar la esfera.
  const zDistance = aspect < 1 ? Math.min(10.5, 6 / Math.max(aspect, 0.58)) : 6;
  camera.position.set(0, 2.6, zDistance);
  camera.lookAt(0, 0.8, 0);
  camera.updateProjectionMatrix();
};

updateCameraForViewport();

export const renderer = new WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = SRGBColorSpace;

export const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

scene.add(new HemisphereLight(0xc8e3ff, 0x182033, 2));
const keyLight = new DirectionalLight(0xffffff, 3);
keyLight.position.set(3, 5, 4);
scene.add(keyLight);

scene.add(sphere);

// Se agrega despues de la escena: el bloom se aplica al resultado final renderizado.
export const bloomPass = new UnrealBloomPass(
  new Vector2(window.innerWidth, window.innerHeight),
  VISUAL.bloomStrength,
  VISUAL.bloomRadius,
  VISUAL.bloomThreshold,
);
composer.addPass(bloomPass);

window.addEventListener("resize", () => {
  updateCameraForViewport();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.resolution.set(window.innerWidth, window.innerHeight);
});