import {
  applyBackgroundPreset,
  BACKGROUND_PRESETS,
  BackgroundPresetId,
  EQUALIZER_PRESETS,
  EqualizerPresetId,
  loadEqualizerPreset,
  loadSpherePreset,
  SPHERE_PRESETS,
  SpherePresetId,
} from "./presets";
import { syncGuiAndSceneFromConfig } from "./gui";
import { setOnEqualizerReset } from "./equalizerChart";
import { PresetSelection, savePresets } from "./storage";

const CHEVRON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"></path></svg>`;

export function createPresetsPanel(initialSelection: PresetSelection): HTMLElement {
  const current: PresetSelection = { ...initialSelection };

  const panel = document.createElement("aside");
  panel.className = "presets-panel is-collapsed";

  const header = document.createElement("button");
  header.type = "button";
  header.className = "presets-panel-header";
  header.innerHTML = `<span>Configuraciones</span>${CHEVRON_SVG}`;
  header.addEventListener("click", () => {
    panel.classList.toggle("is-collapsed");
  });

  const body = document.createElement("div");
  body.className = "presets-panel-body";

  const createPresetGroup = <T extends string>(
    title: string,
    presets: ReadonlyArray<{ readonly id: T; readonly label: string }>,
    getActiveId: () => T,
    onSelect: (id: T) => Promise<void>,
  ) => {
    const group = document.createElement("div");
    group.className = "presets-group";

    const groupTitle = document.createElement("span");
    groupTitle.className = "presets-group-title";
    groupTitle.textContent = title;

    const optionsWrap = document.createElement("div");
    optionsWrap.className = "presets-options";

    const buttons = new Map<T, HTMLButtonElement>();

    const updateActive = () => {
      const activeId = getActiveId();
      buttons.forEach((button, id) => {
        button.classList.toggle("is-active", id === activeId);
        button.setAttribute("aria-pressed", String(id === activeId));
      });
    };

    for (const preset of presets) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "preset-chip";
      button.textContent = preset.label;
      button.addEventListener("click", async () => {
        if (getActiveId() === preset.id) return;
        await onSelect(preset.id);
        updateActive();
      });
      buttons.set(preset.id, button);
      optionsWrap.appendChild(button);
    }

    updateActive();
    group.append(groupTitle, optionsWrap);
    return { group, updateActive };
  };

  const sphereGroup = createPresetGroup<SpherePresetId>(
    "Esfera",
    SPHERE_PRESETS,
    () => current.sphere,
    async (id) => {
      current.sphere = id;
      savePresets(current);
      await loadSpherePreset(id);
      syncGuiAndSceneFromConfig();
    },
  );

  const equalizerGroup = createPresetGroup<EqualizerPresetId>(
    "Ecualizador",
    EQUALIZER_PRESETS,
    () => current.equalizer,
    async (id) => {
      current.equalizer = id;
      savePresets(current);
      await loadEqualizerPreset(id);
      syncGuiAndSceneFromConfig();
    },
  );

  const backgroundGroup = createPresetGroup<BackgroundPresetId>(
    "Fondo",
    BACKGROUND_PRESETS,
    () => current.background,
    async (id) => {
      current.background = id;
      savePresets(current);
      applyBackgroundPreset(id);
    },
  );

  setOnEqualizerReset(() => {
    current.equalizer = "default";
    savePresets(current);
    equalizerGroup.updateActive();
  });

  body.append(sphereGroup.group, equalizerGroup.group, backgroundGroup.group);
  panel.append(body, header);
  return panel;
}
