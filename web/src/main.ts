import * as THREE from "three";
import "./styles/ui.css";
import { VISUAL, applyBackgroundPreset, loadConfig } from "./config";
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

const savedPresets = loadSavedPresets();
applyBackgroundPreset(savedPresets.background);
loadConfig(savedPresets.sphere, savedPresets.equalizer).then(syncGuiAndSceneFromConfig);

document.body.appendChild(renderer.domElement);

document.body.appendChild(chartPanel);

document.body.appendChild(createPresetsPanel(savedPresets));

const webDemo = isWebDemoMode();
if (webDemo) {
  document.body.appendChild(createPlayerPanel());
}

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