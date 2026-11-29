import * as THREE from "three";
import "./styles/ui.css";
import { VISUAL } from "./config";
import { applyBackgroundPreset, loadConfig, loadPresetsCatalog } from "./presets";
import { audioUniforms, composer, processAudioFrame, renderer, sphere } from "./visualizer";
import {
  chartPanel,
  createPresetsPanel,
  drawEqSpectrumChart,
  mountAppLoader,
  mountDevBadge,
  registerShortcuts,
  syncGuiAndSceneFromConfig,
} from "./ui";
import { loadSavedPresets } from "./storage";
import { createAudioSource } from "./audioSources";

const appLoader = mountAppLoader();
mountDevBadge();

const initPresets = async () => {
  try {
    await loadPresetsCatalog();
    const savedPresets = loadSavedPresets();
    applyBackgroundPreset(savedPresets.background);
    document.body.appendChild(createPresetsPanel(savedPresets));
    await loadConfig(savedPresets.sphere, savedPresets.equalizer);
    syncGuiAndSceneFromConfig();
  } finally {
    appLoader.hide();
  }
};

document.body.appendChild(renderer.domElement);

document.body.appendChild(chartPanel);

void initPresets();

const audioSource = createAudioSource();
audioSource.start();

registerShortcuts();

const clock = new THREE.Clock();

let animatedRotationY = 0;

const animate = () => {
  requestAnimationFrame(animate);

  const delta = clock.getDelta();
  audioUniforms.uTime.value += delta;

  audioSource.update(delta);

  const { smoothedBands, globalAmplitude, smoothedSpectrumBands } = processAudioFrame(delta);
  drawEqSpectrumChart(smoothedSpectrumBands);
  audioUniforms.uGlobalAmplitude.value = globalAmplitude;
  audioUniforms.uBands.value.set(smoothedBands);
  sphere.scale.setScalar(
    VISUAL.sphereSize * (1 + globalAmplitude * VISUAL.globalScaleByAudio),
  );
  animatedRotationY += delta * VISUAL.rotationSpeed;
  sphere.rotation.y = THREE.MathUtils.degToRad(VISUAL.rotationOffset) + animatedRotationY;
  composer.render();
};

animate();