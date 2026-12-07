import { IcosahedronGeometry } from "three";
import { onLocaleChange, t } from "../i18n";
import {
  CrossoverKey,
  EQ_BAND_DEFINITIONS,
  FREQUENCY,
  getEqualizerRanges,
  MIN_CROSSOVER_GAP_HZ,
  NYQUIST_HZ,
  refreshFftBands,
  VISUAL,
} from "../config";
import { bloomPass } from "../visualizer/scene";
import { audioUniforms, sphere, sphereMaterial, updateSphereColors } from "../visualizer/sphere";
import { refreshEqualizerOverlay, setOnEqualizerChange } from "./equalizerChart";
import {
  CHEVRON_DOWN_SVG as CHEVRON_SVG,
  collapseOtherPanelsOnCompact,
} from "./constants";

interface SliderHandle {
  setMin: (min: number) => void;
  setMax: (max: number) => void;
  setLabel: (label: string) => void;
  updateDisplay: () => void;
}

const allControllers: Array<{ updateDisplay: () => void }> = [];

const formatValue = (value: number, step: number) => {
  if (step >= 1) return String(Math.round(value));
  const decimals = Math.min(3, String(step).split(".")[1]?.length ?? 2);
  return Number(value.toFixed(decimals)).toString();
};

const panel = document.createElement("aside");
panel.className = "settings-panel is-collapsed";

const panelHeader = document.createElement("button");
panelHeader.type = "button";
panelHeader.className = "settings-panel-header";
panelHeader.setAttribute("aria-expanded", "false");
const panelTitleLong = document.createElement("span");
panelTitleLong.className = "settings-panel-title ui-title-long";
const panelTitleShort = document.createElement("span");
panelTitleShort.className = "settings-panel-title ui-title-short";
panelHeader.append(panelTitleLong, panelTitleShort);
panelHeader.insertAdjacentHTML("beforeend", CHEVRON_SVG);
panelHeader.addEventListener("click", () => {
  const isCollapsed = panel.classList.toggle("is-collapsed");
  panelHeader.setAttribute("aria-expanded", String(!isCollapsed));
  if (!isCollapsed) {
    collapseOtherPanelsOnCompact(panel);
  }
});

const panelBody = document.createElement("div");
panelBody.className = "settings-body";

panel.append(panelHeader, panelBody);
document.body.appendChild(panel);

const localeUpdaters: Array<() => void> = [];

const createSection = (getTitle: () => string, collapsed = true) => {
  const section = document.createElement("section");
  section.className = collapsed ? "settings-section is-collapsed" : "settings-section";

  const header = document.createElement("button");
  header.type = "button";
  header.className = "settings-section-header";
  const titleSpan = document.createElement("span");
  titleSpan.textContent = getTitle();
  header.append(titleSpan);
  header.insertAdjacentHTML("beforeend", CHEVRON_SVG);
  header.addEventListener("click", () => {
    section.classList.toggle("is-collapsed");
  });
  localeUpdaters.push(() => {
    titleSpan.textContent = getTitle();
  });

  const body = document.createElement("div");
  body.className = "settings-section-body";

  section.append(header, body);
  panelBody.appendChild(section);
  return body;
};

const addSlider = <K extends string, T extends Record<K, number>>(
  container: HTMLElement,
  target: T,
  key: K,
  labelText: string,
  min: number,
  max: number,
  step: number,
  options?: {
    onChange?: (value: number) => void;
    onFinishChange?: (value: number) => void;
  },
): SliderHandle => {
  const wrapper = document.createElement("div");
  wrapper.className = "setting-control";

  const header = document.createElement("div");
  header.className = "setting-header";

  const label = document.createElement("span");
  label.className = "setting-label";
  label.textContent = labelText;

  const valueEl = document.createElement("span");
  valueEl.className = "setting-value";

  const input = document.createElement("input");
  input.type = "range";
  input.className = "setting-slider";
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);

  const updateDisplay = () => {
    const currentMin = Number(input.min);
    const currentMax = Number(input.max);
    const value = target[key];
    input.value = String(value);
    valueEl.textContent = formatValue(value, step);
    const ratio = currentMax > currentMin
      ? Math.max(0, Math.min(1, (value - currentMin) / (currentMax - currentMin)))
      : 0;
    input.style.setProperty("--percent", `${ratio * 100}%`);
  };

  input.addEventListener("input", () => {
    const value = Number(input.value);
    target[key] = value as T[typeof key];
    updateDisplay();
    options?.onChange?.(value);
    const kind = (target as unknown) === VISUAL ? "sphere" : "equalizer";
    window.dispatchEvent(new CustomEvent("config-dirty", { detail: kind }));
  });

  input.addEventListener("change", () => {
    const value = Number(input.value);
    options?.onFinishChange?.(value);
  });

  header.append(label, valueEl);
  wrapper.append(header, input);
  container.appendChild(wrapper);

  updateDisplay();

  const handle: SliderHandle = {
    setMin: (nextMin: number) => {
      input.min = String(nextMin);
    },
    setMax: (nextMax: number) => {
      input.max = String(nextMax);
    },
    setLabel: (nextLabel: string) => {
      label.textContent = nextLabel;
    },
    updateDisplay,
  };
  allControllers.push(handle);
  return handle;
};

// --- Esfera ---
let currentDetail = VISUAL.detail;
const rebuildSphereGeometry = (detail: number) => {
  const nextGeometry = new IcosahedronGeometry(1, detail);
  updateSphereColors(nextGeometry);
  sphere.geometry.dispose();
  sphere.geometry = nextGeometry;
  currentDetail = detail;
};

const addLocalizedSlider = <K extends string, T extends Record<K, number>>(
  container: HTMLElement,
  target: T,
  key: K,
  getLabel: () => string,
  min: number,
  max: number,
  step: number,
  options?: {
    onChange?: (value: number) => void;
    onFinishChange?: (value: number) => void;
  },
): SliderHandle => {
  const handle = addSlider(container, target, key, getLabel(), min, max, step, options);
  localeUpdaters.push(() => handle.setLabel(getLabel()));
  return handle;
};

const sphereSection = createSection(() => t().settings.sections.sphere);
addLocalizedSlider(sphereSection, VISUAL, "sphereSize", () => t().settings.controls.sphereSize, 0.5, 8, 0.1, {
  onChange: (size) => sphere.scale.setScalar(size),
});
addLocalizedSlider(sphereSection, VISUAL, "detail", () => t().settings.controls.detail, 1, 30, 1, {
  onFinishChange: (detail) => rebuildSphereGeometry(detail),
});
addLocalizedSlider(sphereSection, VISUAL, "wireOpacity", () => t().settings.controls.wireOpacity, 0, 1, 0.01, {
  onChange: (opacity) => {
    sphereMaterial.opacity = opacity;
  },
});
addLocalizedSlider(sphereSection, VISUAL, "colorHueStart", () => t().settings.controls.colorHueStart, 0, 1, 0.01, {
  onChange: () => updateSphereColors(sphere.geometry),
});
addLocalizedSlider(sphereSection, VISUAL, "colorHueRange", () => t().settings.controls.colorHueRange, -1, 1, 0.01, {
  onChange: () => updateSphereColors(sphere.geometry),
});
addLocalizedSlider(sphereSection, VISUAL, "colorSaturation", () => t().settings.controls.colorSaturation, 0, 1, 0.01, {
  onChange: () => updateSphereColors(sphere.geometry),
});
addLocalizedSlider(sphereSection, VISUAL, "colorLightness", () => t().settings.controls.colorLightness, 0, 1, 0.01, {
  onChange: () => updateSphereColors(sphere.geometry),
});

// --- Audio y deformación ---
const audioSection = createSection(() => t().settings.sections.audioDeformation);
addLocalizedSlider(audioSection, VISUAL, "audioDeformation", () => t().settings.controls.audioDeformation, 0, 5, 0.01, {
  onChange: (value) => {
    audioUniforms.uAudioDeformation.value = value;
  },
});
addLocalizedSlider(audioSection, VISUAL, "noiseScale", () => t().settings.controls.noiseScale, 0.1, 10, 0.1, {
  onChange: (value) => {
    audioUniforms.uNoiseScale.value = value;
  },
});
addLocalizedSlider(audioSection, VISUAL, "noiseSpeed", () => t().settings.controls.noiseSpeed, 0, 3, 0.01, {
  onChange: (value) => {
    audioUniforms.uNoiseSpeed.value = value;
  },
});
addLocalizedSlider(audioSection, VISUAL, "noiseInfluence", () => t().settings.controls.noiseInfluence, 0, 2, 0.01, {
  onChange: (value) => {
    audioUniforms.uNoiseInfluence.value = value;
  },
});
addLocalizedSlider(audioSection, VISUAL, "noiseAmount", () => t().settings.controls.noiseAmount, 0, 1, 0.01, {
  onChange: (value) => {
    audioUniforms.uNoiseAmount.value = value;
  },
});
addLocalizedSlider(audioSection, VISUAL, "sectorEdgeBlend", () => t().settings.controls.sectorEdgeBlend, 0, 1, 0.001, {
  onChange: (value) => {
    audioUniforms.uSectorEdgeBlend.value = value;
  },
});

// --- Polos y volumen global ---
const poleSection = createSection(() => t().settings.sections.polesGlobal);
addLocalizedSlider(poleSection, VISUAL, "poleInfluence", () => t().settings.controls.poleInfluence, 0, 1, 0.01, {
  onChange: (value) => {
    audioUniforms.uPoleInfluence.value = value;
  },
});
addLocalizedSlider(poleSection, VISUAL, "poleBlend", () => t().settings.controls.poleBlend, 0.25, 8, 0.05, {
  onChange: (value) => {
    audioUniforms.uPoleBlend.value = value;
  },
});
addLocalizedSlider(poleSection, VISUAL, "seamInfluence", () => t().settings.controls.seamInfluence, 0, 1, 0.01, {
  onChange: (value) => {
    audioUniforms.uSeamInfluence.value = value;
  },
});
addLocalizedSlider(poleSection, VISUAL, "seamWidth", () => t().settings.controls.seamWidth, 1, 90, 1, {
  onChange: (value) => {
    audioUniforms.uSeamWidth.value = value;
  },
});
addLocalizedSlider(poleSection, VISUAL, "globalScaleByAudio", () => t().settings.controls.globalScaleByAudio, 0, 2, 0.01);

// --- Ecualizador visual ---
const equalizerSection = createSection(() => t().settings.sections.visualEq);
const equalizerControllers = EQ_BAND_DEFINITIONS.map((band) => ({
  band,
  controller: addSlider(equalizerSection, FREQUENCY.equalizer, band.key, t().bands[band.key], 0, 8, 0.1, {
    onChange: () => refreshEqualizerOverlay(),
  }),
}));

// --- Rango de frecuencias ---
const frequencySection = createSection(() => t().settings.sections.frequencyRange);
const floorController = addLocalizedSlider(frequencySection, FREQUENCY, "floorHz", () => t().settings.controls.floorHz, 20, NYQUIST_HZ, 1, {
  onChange: () => refreshFrequencyControls(),
});
const ceilingController = addLocalizedSlider(frequencySection, FREQUENCY, "ceilingHz", () => t().settings.controls.ceilingHz, 20, NYQUIST_HZ, 1, {
  onChange: () => refreshFrequencyControls(),
});
const crossoverControllers = EQ_BAND_DEFINITIONS.slice(0, -1).map((band) => {
  const key = band.key as CrossoverKey;
  const controller = addSlider(
    frequencySection,
    FREQUENCY.crossovers,
    key,
    t().settings.controls.upToHz(t().bands[key]),
    20,
    NYQUIST_HZ,
    1,
    { onChange: () => refreshFrequencyControls() },
  );
  return { key, controller };
});

function refreshFrequencyControls() {
  const dict = t();
  const crossoverValues = crossoverControllers.map(({ key }) => FREQUENCY.crossovers[key]);
  floorController.setMin(20);
  floorController.setMax(crossoverValues[0] - MIN_CROSSOVER_GAP_HZ);
  ceilingController.setMin(crossoverValues[crossoverValues.length - 1] + MIN_CROSSOVER_GAP_HZ);
  ceilingController.setMax(NYQUIST_HZ);
  floorController.updateDisplay();
  ceilingController.updateDisplay();

  crossoverControllers.forEach(({ key, controller }, index) => {
    const previousHz = index === 0 ? FREQUENCY.floorHz : crossoverValues[index - 1];
    const nextHz = index === crossoverValues.length - 1
      ? FREQUENCY.ceilingHz
      : crossoverValues[index + 1];
    controller.setMin(previousHz + MIN_CROSSOVER_GAP_HZ);
    controller.setMax(nextHz - MIN_CROSSOVER_GAP_HZ);
    controller.setLabel(dict.settings.controls.upToHz(dict.bands[key]));
    controller.updateDisplay();
  });

  const ranges = getEqualizerRanges();
  equalizerControllers.forEach(({ band, controller }, index) => {
    controller.setLabel(`${dict.bands[band.key]} (${Math.round(ranges[index].minHz)}-${Math.round(ranges[index].maxHz)} Hz)`);
  });

  refreshFftBands();
  refreshEqualizerOverlay();
}
refreshFrequencyControls();

setOnEqualizerChange(() => {
  refreshFrequencyControls();
  for (const { controller } of equalizerControllers) {
    controller.updateDisplay();
  }
});

// --- Respuesta ---
const responseSection = createSection(() => t().settings.sections.response);
addLocalizedSlider(responseSection, VISUAL, "attackSpeed", () => t().settings.controls.attackSpeed, 1, 60, 1);
addLocalizedSlider(responseSection, VISUAL, "releaseSpeed", () => t().settings.controls.releaseSpeed, 1, 40, 1);

// --- Rotación ---
const rotationSection = createSection(() => t().settings.sections.rotation);
addLocalizedSlider(rotationSection, VISUAL, "rotationOffset", () => t().settings.controls.rotationOffset, -180, 180, 1);
addLocalizedSlider(rotationSection, VISUAL, "rotationSpeed", () => t().settings.controls.rotationSpeed, -2, 2, 0.01);

// --- Bloom ---
const bloomSection = createSection(() => t().settings.sections.bloom);
addLocalizedSlider(bloomSection, VISUAL, "bloomStrength", () => t().settings.controls.bloomStrength, 0, 3, 0.01, {
  onChange: (value) => {
    bloomPass.strength = value;
  },
});
addLocalizedSlider(bloomSection, VISUAL, "bloomRadius", () => t().settings.controls.bloomRadius, 0, 1, 0.01, {
  onChange: (value) => {
    bloomPass.radius = value;
  },
});
addLocalizedSlider(bloomSection, VISUAL, "bloomThreshold", () => t().settings.controls.bloomThreshold, 0, 1, 0.01, {
  onChange: (value) => {
    bloomPass.threshold = value;
  },
});

const applyGuiLocale = () => {
  const dict = t();
  panelTitleLong.textContent = dict.settings.titleLong;
  panelTitleShort.textContent = dict.settings.titleShort;
  for (const update of localeUpdaters) {
    update();
  }
  refreshFrequencyControls();
};

applyGuiLocale();
onLocaleChange(applyGuiLocale);

export function syncGuiAndSceneFromConfig() {
  sphere.scale.setScalar(VISUAL.sphereSize);
  if (VISUAL.detail !== currentDetail) {
    rebuildSphereGeometry(VISUAL.detail);
  } else {
    updateSphereColors(sphere.geometry);
  }
  sphereMaterial.opacity = VISUAL.wireOpacity;

  audioUniforms.uAudioDeformation.value = VISUAL.audioDeformation;
  audioUniforms.uPoleInfluence.value = VISUAL.poleInfluence;
  audioUniforms.uPoleBlend.value = VISUAL.poleBlend;
  audioUniforms.uSeamInfluence.value = VISUAL.seamInfluence;
  audioUniforms.uSeamWidth.value = VISUAL.seamWidth;
  audioUniforms.uNoiseScale.value = VISUAL.noiseScale;
  audioUniforms.uNoiseSpeed.value = VISUAL.noiseSpeed;
  audioUniforms.uNoiseInfluence.value = VISUAL.noiseInfluence;
  audioUniforms.uNoiseAmount.value = VISUAL.noiseAmount;
  audioUniforms.uSectorEdgeBlend.value = VISUAL.sectorEdgeBlend;

  bloomPass.strength = VISUAL.bloomStrength;
  bloomPass.radius = VISUAL.bloomRadius;
  bloomPass.threshold = VISUAL.bloomThreshold;

  refreshFrequencyControls();
  for (const controller of allControllers) {
    controller.updateDisplay();
  }
}
