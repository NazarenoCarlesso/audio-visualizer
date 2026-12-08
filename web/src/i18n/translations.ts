import type { EqualizerBandKey } from "../config";

export type Locale = "es" | "en";

export interface TranslationDictionary {
  app: {
    title: string;
    loading: string;
  };
  bands: Record<EqualizerBandKey, string>;
  eq: {
    titleLong: string;
    titleShort: string;
    subtitle: string;
    reset: string;
    legendGain: string;
    legendInput: string;
    legendOutput: string;
    legendBoundary: string;
  };
  settings: {
    titleLong: string;
    titleShort: string;
    sections: {
      sphere: string;
      audioDeformation: string;
      polesGlobal: string;
      visualEq: string;
      frequencyRange: string;
      response: string;
      rotation: string;
      bloom: string;
    };
    controls: {
      sphereSize: string;
      detail: string;
      wireOpacity: string;
      colorHueStart: string;
      colorHueRange: string;
      colorSaturation: string;
      colorLightness: string;
      audioDeformation: string;
      noiseScale: string;
      noiseSpeed: string;
      noiseInfluence: string;
      noiseAmount: string;
      sectorEdgeBlend: string;
      poleInfluence: string;
      poleBlend: string;
      seamInfluence: string;
      seamWidth: string;
      globalScaleByAudio: string;
      floorHz: string;
      ceilingHz: string;
      upToHz: (bandLabel: string) => string;
      attackSpeed: string;
      releaseSpeed: string;
      rotationOffset: string;
      rotationSpeed: string;
      bloomStrength: string;
      bloomRadius: string;
      bloomThreshold: string;
    };
  };
  presets: {
    title: string;
    sphere: string;
    equalizer: string;
    background: string;
    language: string;
    update: string;
    save: string;
    add: string;
    delete: string;
    namePlaceholder: string;
    bgNamePlaceholder: string;
    saveError: string;
    builtInCollision: string;
  };
  player: {
    emptyTitle: string;
    file: string;
    tab: string;
    fileTooltip: string;
    tabTooltip: string;
    volumeLabel: string;
    muteTooltip: string;
    playError: string;
    captureEnded: string;
    capturingTab: string;
    captureError: string;
  };
}

export const TRANSLATIONS: Record<Locale, TranslationDictionary> = {
  es: {
    app: {
      title: "Visualizador de audio 3D",
      loading: "Cargando...",
    },
    bands: {
      subBass: "Subgraves",
      bass: "Graves",
      lowMids: "Medios graves",
      mids: "Medios",
      upperMids: "Medios altos",
      presence: "Presencia",
      brilliance: "Brillo",
      air: "Aire",
    },
    eq: {
      titleLong: "Ecualizador y espectro",
      titleShort: "Ecualizador",
      subtitle:
        "Arrastrá las líneas verticales para definir las bandas y los puntos para ajustar la ganancia.",
      reset: "Restablecer",
      legendGain: "Ganancia por banda",
      legendInput: "Audio de entrada",
      legendOutput: "Salida ecualizada",
      legendBoundary: "Límite de banda",
    },
    settings: {
      titleLong: "Ajustes del visualizador",
      titleShort: "Ajustes",
      sections: {
        sphere: "Esfera",
        audioDeformation: "Audio y deformación",
        polesGlobal: "Polos y volumen global",
        visualEq: "Ecualizador visual",
        frequencyRange: "Rango de frecuencias",
        response: "Respuesta",
        rotation: "Rotación",
        bloom: "Bloom",
      },
      controls: {
        sphereSize: "Tamaño",
        detail: "Detalle",
        wireOpacity: "Opacidad",
        colorHueStart: "Tono inicial",
        colorHueRange: "Rango de tono",
        colorSaturation: "Saturación",
        colorLightness: "Luminosidad",
        audioDeformation: "Fuerza de audio",
        noiseScale: "Escala del ruido",
        noiseSpeed: "Velocidad del ruido",
        noiseInfluence: "Influencia del ruido",
        noiseAmount: "Relieve sin audio",
        sectorEdgeBlend: "Suavizado bordes sector",
        poleInfluence: "Influencia en polos",
        poleBlend: "Concentración en polos",
        seamInfluence: "Influencia en costura",
        seamWidth: "Ancho costura (grados)",
        globalScaleByAudio: "Escala global por audio",
        floorHz: "Piso (Hz)",
        ceilingHz: "Techo (Hz)",
        upToHz: (bandLabel) => `${bandLabel} hasta (Hz)`,
        attackSpeed: "Ataque",
        releaseSpeed: "Relajación",
        rotationOffset: "Offset (grados)",
        rotationSpeed: "Velocidad",
        bloomStrength: "Intensidad",
        bloomRadius: "Radio",
        bloomThreshold: "Umbral",
      },
    },
    presets: {
      title: "Configuraciones",
      sphere: "Esfera",
      equalizer: "Ecualizador",
      background: "Fondo",
      language: "Idioma",
      update: "Actualizar",
      save: "Guardar",
      add: "Agregar",
      delete: "Borrar",
      namePlaceholder: "Nombre del preset...",
      bgNamePlaceholder: "Nombre del fondo...",
      saveError: "No se pudo guardar el preset.",
      builtInCollision: "Ese nombre pertenece a un preset base.",
    },
    player: {
      emptyTitle: "Cargá un audio o escuchá una pestaña",
      file: "Archivo",
      tab: "Pestaña",
      fileTooltip: "Cargar archivo de audio",
      tabTooltip: "Escuchar audio de una pestaña o del sistema",
      volumeLabel: "Volumen de reproducción",
      muteTooltip: "Silenciar / Activar sonido",
      playError: "No se pudo reproducir el archivo",
      captureEnded: "Captura finalizada",
      capturingTab: "Escuchando audio de pestaña",
      captureError: "No se pudo capturar el audio",
    },
  },
  en: {
    app: {
      title: "3D Audio Visualizer",
      loading: "Loading...",
    },
    bands: {
      subBass: "Sub-bass",
      bass: "Bass",
      lowMids: "Low mids",
      mids: "Mids",
      upperMids: "Upper mids",
      presence: "Presence",
      brilliance: "Brilliance",
      air: "Air",
    },
    eq: {
      titleLong: "Equalizer & spectrum",
      titleShort: "Equalizer",
      subtitle:
        "Drag the vertical lines to set band boundaries and the dots to adjust gain.",
      reset: "Reset",
      legendGain: "Band gain",
      legendInput: "Input audio",
      legendOutput: "Equalized output",
      legendBoundary: "Band boundary",
    },
    settings: {
      titleLong: "Visualizer settings",
      titleShort: "Settings",
      sections: {
        sphere: "Sphere",
        audioDeformation: "Audio & deformation",
        polesGlobal: "Poles & global volume",
        visualEq: "Visual equalizer",
        frequencyRange: "Frequency range",
        response: "Response",
        rotation: "Rotation",
        bloom: "Bloom",
      },
      controls: {
        sphereSize: "Size",
        detail: "Detail",
        wireOpacity: "Opacity",
        colorHueStart: "Base hue",
        colorHueRange: "Hue range",
        colorSaturation: "Saturation",
        colorLightness: "Lightness",
        audioDeformation: "Audio strength",
        noiseScale: "Noise scale",
        noiseSpeed: "Noise speed",
        noiseInfluence: "Noise influence",
        noiseAmount: "Idle relief",
        sectorEdgeBlend: "Sector edge blend",
        poleInfluence: "Pole influence",
        poleBlend: "Pole focus",
        seamInfluence: "Seam influence",
        seamWidth: "Seam width (deg)",
        globalScaleByAudio: "Global audio scale",
        floorHz: "Floor (Hz)",
        ceilingHz: "Ceiling (Hz)",
        upToHz: (bandLabel) => `${bandLabel} max (Hz)`,
        attackSpeed: "Attack",
        releaseSpeed: "Release",
        rotationOffset: "Offset (deg)",
        rotationSpeed: "Speed",
        bloomStrength: "Strength",
        bloomRadius: "Radius",
        bloomThreshold: "Threshold",
      },
    },
    presets: {
      title: "Presets",
      sphere: "Sphere",
      equalizer: "Equalizer",
      background: "Background",
      language: "Language",
      update: "Update",
      save: "Save",
      add: "Add",
      delete: "Delete",
      namePlaceholder: "Preset name...",
      bgNamePlaceholder: "Background name...",
      saveError: "Could not save preset.",
      builtInCollision: "That name belongs to a built-in preset.",
    },
    player: {
      emptyTitle: "Load an audio file or capture a tab",
      file: "File",
      tab: "Tab",
      fileTooltip: "Load audio file",
      tabTooltip: "Capture tab or system audio",
      volumeLabel: "Playback volume",
      muteTooltip: "Mute / Unmute",
      playError: "Could not play audio file",
      captureEnded: "Capture ended",
      capturingTab: "Listening to tab audio",
      captureError: "Could not capture audio",
    },
  },
};
