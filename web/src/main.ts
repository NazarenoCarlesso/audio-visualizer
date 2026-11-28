import * as THREE from "three";
import "./styles/ui.css";
import { VISUAL } from "./config";
import { applyBackgroundPreset, loadConfig, loadPresetsCatalog } from "./presets";
import { audioUniforms, sphere } from "./sphere";
import { composer, renderer } from "./scene";
import { chartPanel, drawEqSpectrumChart } from "./equalizerChart";
import { processAudioFrame } from "./audio";
import { syncGuiAndSceneFromConfig } from "./gui";
import { createPresetsPanel } from "./presetsPanel";
import { createPlayerPanel } from "./playerPanel";
import { loadSavedPresets } from "./storage";
import { isWebDemoMode } from "./websocket";
import { updateWebAudioBands } from "./webAudio";

const initPresets = async () => {
  await loadPresetsCatalog();
  const savedPresets = loadSavedPresets();
  applyBackgroundPreset(savedPresets.background);
  document.body.appendChild(createPresetsPanel(savedPresets));
  await loadConfig(savedPresets.sphere, savedPresets.equalizer);
  syncGuiAndSceneFromConfig();
};

document.body.appendChild(renderer.domElement);

document.body.appendChild(chartPanel);

void initPresets();

const webDemo = isWebDemoMode();
if (webDemo) {
  document.body.appendChild(createPlayerPanel());
}

window.addEventListener("keydown", (event) => {
  if (event.key === "F11") {
    event.preventDefault();
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
    return;
  }

  if (
    (event.ctrlKey || event.metaKey) &&
    !event.shiftKey &&
    !event.altKey &&
    event.key.toLowerCase() === "i"
  ) {
    event.preventDefault();
    document.body.classList.toggle("ui-hidden");
  }
});

const clock = new THREE.Clock();

let animatedRotationY = 0;

const animate = () => {
  requestAnimationFrame(animate);

  const delta = clock.getDelta();
  audioUniforms.uTime.value += delta;

  if (webDemo) {
    updateWebAudioBands(delta);
  }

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