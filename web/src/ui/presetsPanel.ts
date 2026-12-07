import {
  applyBackgroundPreset,
  BACKGROUND_PRESETS,
  BackgroundPresetId,
  createCustomBackgroundPreset,
  createCustomEqualizerPreset,
  createCustomSpherePreset,
  EQUALIZER_PRESETS,
  EqualizerPresetId,
  loadEqualizerPreset,
  loadSpherePreset,
  PresetItem,
  removeCustomPreset,
  SPHERE_PRESETS,
  SpherePresetId,
} from "../presets";
import { syncGuiAndSceneFromConfig } from "./gui";
import { setOnEqualizerReset } from "./equalizerChart";
import { PresetSelection, savePresets, UserPresetKind } from "../storage";
import {
  CHEVRON_UP_SVG as CHEVRON_SVG,
  collapseOtherPanelsOnCompact,
} from "./constants";
import { getLocale, Locale, onLocaleChange, setLocale, t } from "../i18n";

export function createPresetsPanel(initialSelection: PresetSelection): HTMLElement {
  const current: PresetSelection = { ...initialSelection };

  const panel = document.createElement("aside");
  panel.className = "presets-panel is-collapsed";

  const header = document.createElement("button");
  header.type = "button";
  header.className = "presets-panel-header";
  header.setAttribute("aria-expanded", "false");
  const headerTitle = document.createElement("span");
  headerTitle.textContent = t().presets.title;
  header.append(headerTitle);
  header.insertAdjacentHTML("beforeend", CHEVRON_SVG);
  header.addEventListener("click", () => {
    const isCollapsed = panel.classList.toggle("is-collapsed");
    header.setAttribute("aria-expanded", String(!isCollapsed));
    if (!isCollapsed) {
      collapseOtherPanelsOnCompact(panel);
    }
  });

  const body = document.createElement("div");
  body.className = "presets-panel-body";

  const localeUpdaters: Array<() => void> = [
    () => {
      headerTitle.textContent = t().presets.title;
    },
  ];

  const createPresetGroup = <T extends string>(options: {
    kind: UserPresetKind;
    getTitle: () => string;
    presets: ReadonlyArray<PresetItem>;
    getActiveId: () => T;
    isDirty?: () => boolean;
    onSelect: (id: T) => Promise<void>;
    onSave?: (name: string) => Promise<PresetItem>;
    onAddFile?: (name: string, file: File) => Promise<PresetItem>;
    onAfterDeleteActive: () => Promise<void>;
  }) => {
    const group = document.createElement("div");
    group.className = "presets-group";

    const groupTitle = document.createElement("span");
    groupTitle.className = "presets-group-title";
    groupTitle.textContent = options.getTitle();
    localeUpdaters.push(() => {
      groupTitle.textContent = options.getTitle();
    });

    const optionsWrap = document.createElement("div");
    optionsWrap.className = "presets-options";
    optionsWrap.addEventListener(
      "wheel",
      (event) => {
        if (optionsWrap.scrollWidth <= optionsWrap.clientWidth) return;
        if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
          event.preventDefault();
          optionsWrap.scrollLeft += event.deltaY;
        }
      },
      { passive: false },
    );

    const actionsWrap = document.createElement("div");
    actionsWrap.className = "presets-group-actions";

    const buttons = new Map<string, HTMLButtonElement>();
    let updateBtn: HTMLButtonElement | null = null;
    let deleteBtn: HTMLButtonElement | null = null;

    const getActivePreset = () =>
      options.presets.find((preset) => preset.id === options.getActiveId());

    const updateActive = () => {
      const activeId = options.getActiveId();
      buttons.forEach((button, id) => {
        button.classList.toggle("is-active", id === activeId);
        button.setAttribute("aria-pressed", String(id === activeId));
      });
      const isCustomActive = Boolean(getActivePreset()?.isCustom);
      if (updateBtn) {
        updateBtn.disabled = !(isCustomActive && (options.isDirty?.() ?? false));
      }
      if (deleteBtn) deleteBtn.disabled = !isCustomActive;
    };

    const renderOptions = () => {
      optionsWrap.innerHTML = "";
      buttons.clear();

      for (const preset of options.presets) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "preset-chip";
        button.textContent = preset.label;
        button.title = preset.label;
        button.addEventListener("click", async () => {
          if (options.getActiveId() === preset.id) return;
          await options.onSelect(preset.id as T);
          updateActive();
        });
        buttons.set(preset.id, button);
        optionsWrap.appendChild(button);
      }

      updateActive();
    };

    const openNameForm = (
      triggerBtn: HTMLButtonElement,
      placeholder: string,
      initialValue: string,
      onSubmitName: (name: string) => Promise<PresetItem>,
    ) => {
      const existingForm = group.querySelector(".preset-save-row");
      if (existingForm) {
        existingForm.remove();
        group.querySelector(".preset-save-error")?.remove();
        if (!initialValue) return;
      }

      const row = document.createElement("form");
      row.className = "preset-save-row";

      const input = document.createElement("input");
      input.type = "text";
      input.className = "preset-save-input";
      input.placeholder = placeholder;
      input.maxLength = 18;
      input.value = initialValue;

      const confirmBtn = document.createElement("button");
      confirmBtn.type = "submit";
      confirmBtn.className = "preset-action-btn preset-save-confirm";
      confirmBtn.textContent = "OK";

      const errorText = document.createElement("span");
      errorText.className = "preset-save-error";
      errorText.hidden = true;

      const handleOutsidePointerDown = (event: PointerEvent) => {
        const target = event.target as Node | null;
        if (!target) return;
        if (row.contains(target) || triggerBtn.contains(target)) return;
        closeForm();
      };

      const closeForm = () => {
        document.removeEventListener("pointerdown", handleOutsidePointerDown, true);
        errorText.remove();
        row.remove();
      };

      document.addEventListener("pointerdown", handleOutsidePointerDown, true);

      input.addEventListener("input", () => {
        input.classList.remove("is-invalid");
        errorText.hidden = true;
      });

      input.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          closeForm();
        }
      });

      row.addEventListener("submit", async (event) => {
        event.preventDefault();
        const name = input.value.trim();
        if (!name) return;
        try {
          const created = await onSubmitName(name);
          closeForm();
          await options.onSelect(created.id as T);
          renderOptions();
        } catch (error) {
          input.classList.add("is-invalid");
          errorText.textContent =
            error instanceof Error ? error.message : t().presets.saveError;
          errorText.hidden = false;
          input.focus();
        }
      });

      row.append(input, confirmBtn);
      group.append(row, errorText);
      input.focus();
      if (initialValue) input.select();
    };

    if (options.onSave) {
      updateBtn = document.createElement("button");
      updateBtn.type = "button";
      updateBtn.className = "preset-action-btn";
      updateBtn.textContent = t().presets.update;
      const currentUpdateBtn = updateBtn;
      localeUpdaters.push(() => {
        currentUpdateBtn.textContent = t().presets.update;
      });
      updateBtn.addEventListener("click", async () => {
        const active = getActivePreset();
        if (!active?.isCustom) return;
        await options.onSave!(active.label);
        renderOptions();
      });

      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "preset-action-btn";
      saveBtn.textContent = t().presets.save;
      localeUpdaters.push(() => {
        saveBtn.textContent = t().presets.save;
      });
      saveBtn.addEventListener("click", () => {
        openNameForm(saveBtn, t().presets.namePlaceholder, "", (name) => options.onSave!(name));
      });

      actionsWrap.append(updateBtn, saveBtn);
    }

    if (options.onAddFile) {
      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = "image/jpeg,image/png,image/webp";
      fileInput.className = "preset-file-input";

      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "preset-action-btn";
      addBtn.textContent = t().presets.add;
      localeUpdaters.push(() => {
        addBtn.textContent = t().presets.add;
      });
      addBtn.addEventListener("click", () => fileInput.click());

      fileInput.addEventListener("change", () => {
        const file = fileInput.files?.[0];
        fileInput.value = "";
        if (!file) return;
        const suggestedName = file.name.replace(/\.[^.]+$/, "").slice(0, 18);
        openNameForm(addBtn, t().presets.bgNamePlaceholder, suggestedName, (name) =>
          options.onAddFile!(name, file),
        );
      });

      actionsWrap.append(addBtn, fileInput);
    }

    deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "preset-action-btn preset-action-danger";
    deleteBtn.textContent = t().presets.delete;
    const currentDeleteBtn = deleteBtn;
    localeUpdaters.push(() => {
      currentDeleteBtn.textContent = t().presets.delete;
    });
    deleteBtn.addEventListener("click", async () => {
      const active = getActivePreset();
      if (!active?.isCustom) return;
      await removeCustomPreset(options.kind, active.id);
      await options.onAfterDeleteActive();
      renderOptions();
    });
    actionsWrap.appendChild(deleteBtn);

    renderOptions();
    group.append(groupTitle, optionsWrap, actionsWrap);
    return { group, updateActive, renderOptions };
  };

  let sphereDirty = false;
  let equalizerDirty = false;

  const sphereGroup = createPresetGroup<SpherePresetId>({
    kind: "sphere",
    getTitle: () => t().presets.sphere,
    presets: SPHERE_PRESETS,
    getActiveId: () => current.sphere,
    isDirty: () => sphereDirty,
    onSelect: async (id) => {
      current.sphere = id;
      sphereDirty = false;
      savePresets(current);
      await loadSpherePreset(id);
      syncGuiAndSceneFromConfig();
    },
    onSave: async (name) => {
      const saved = await createCustomSpherePreset(name);
      sphereDirty = false;
      return saved;
    },
    onAfterDeleteActive: async () => {
      current.sphere = "default";
      sphereDirty = false;
      savePresets(current);
      await loadSpherePreset("default");
      syncGuiAndSceneFromConfig();
    },
  });

  const equalizerGroup = createPresetGroup<EqualizerPresetId>({
    kind: "equalizer",
    getTitle: () => t().presets.equalizer,
    presets: EQUALIZER_PRESETS,
    getActiveId: () => current.equalizer,
    isDirty: () => equalizerDirty,
    onSelect: async (id) => {
      current.equalizer = id;
      equalizerDirty = false;
      savePresets(current);
      await loadEqualizerPreset(id);
      syncGuiAndSceneFromConfig();
    },
    onSave: async (name) => {
      const saved = await createCustomEqualizerPreset(name);
      equalizerDirty = false;
      return saved;
    },
    onAfterDeleteActive: async () => {
      current.equalizer = "default";
      equalizerDirty = false;
      savePresets(current);
      await loadEqualizerPreset("default");
      syncGuiAndSceneFromConfig();
    },
  });

  const backgroundGroup = createPresetGroup<BackgroundPresetId>({
    kind: "background",
    getTitle: () => t().presets.background,
    presets: BACKGROUND_PRESETS,
    getActiveId: () => current.background,
    onSelect: async (id) => {
      current.background = id;
      savePresets(current);
      applyBackgroundPreset(id);
    },
    onAddFile: (name, file) => createCustomBackgroundPreset(name, file),
    onAfterDeleteActive: async () => {
      current.background = "default";
      savePresets(current);
      applyBackgroundPreset("default");
    },
  });

  window.addEventListener("config-dirty", (event) => {
    const kind = (event as CustomEvent<string>).detail;
    if (kind === "sphere" && !sphereDirty) {
      sphereDirty = true;
      sphereGroup.updateActive();
    } else if (kind === "equalizer" && !equalizerDirty) {
      equalizerDirty = true;
      equalizerGroup.updateActive();
    }
  });

  setOnEqualizerReset(() => {
    current.equalizer = "default";
    equalizerDirty = false;
    savePresets(current);
    equalizerGroup.updateActive();
  });

  // Selector de idioma (ES / EN)
  const languageGroup = document.createElement("div");
  languageGroup.className = "presets-group";

  const languageTitle = document.createElement("span");
  languageTitle.className = "presets-group-title";
  languageTitle.textContent = t().presets.language;

  const languageOptions = document.createElement("div");
  languageOptions.className = "presets-options";

  const localeButtons = (
    [
      ["es", "Español"],
      ["en", "English"],
    ] as ReadonlyArray<readonly [Locale, string]>
  ).map(([code, label]) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-chip";
    btn.textContent = label;
    btn.dataset.locale = code;
    btn.addEventListener("click", () => setLocale(code));
    languageOptions.appendChild(btn);
    return { code, btn };
  });

  const syncLocaleButtons = () => {
    const activeLocale = getLocale();
    languageTitle.textContent = t().presets.language;
    for (const { code, btn } of localeButtons) {
      btn.classList.toggle("is-active", code === activeLocale);
      btn.setAttribute("aria-pressed", String(code === activeLocale));
    }
  };
  syncLocaleButtons();
  localeUpdaters.push(syncLocaleButtons);
  languageGroup.append(languageTitle, languageOptions);

  onLocaleChange(() => {
    for (const update of localeUpdaters) {
      update();
    }
  });

  body.append(sphereGroup.group, equalizerGroup.group, backgroundGroup.group, languageGroup);
  panel.append(body, header);
  return panel;
}
