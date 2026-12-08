![Audio Visualizer Banner](docs/banner.png)

# Visualizador de Audio 3D

Aplicación de escritorio nativa para Windows y aplicación web desacoplada construida con **Rust, Tauri v2, TypeScript, Three.js y shaders GLSL**. Captura audio del sistema en tiempo real mediante **WASAPI loopback** (o Web Audio API en navegador), ejecuta análisis **FFT de 64 bandas** con ganancia automática y anima una esfera 3D reactiva con ecualizador visual, interfaz bilingüe (ES/EN), diseño responsive y presets persistentes.

[![CI](https://github.com/NazarenoCarlesso/audio-visualizer/actions/workflows/ci.yml/badge.svg)](https://github.com/NazarenoCarlesso/audio-visualizer/actions/workflows/ci.yml)
[![CodeQL](https://github.com/NazarenoCarlesso/audio-visualizer/actions/workflows/codeql.yml/badge.svg)](https://github.com/NazarenoCarlesso/audio-visualizer/actions/workflows/codeql.yml)
[![Netlify Status](https://api.netlify.com/api/v1/badges/041e16e7-d045-4202-8308-8318aac64ec2/deploy-status)](https://app.netlify.com/projects/audio-visualizer-jet/deploys)
[![Release](https://img.shields.io/github/v/release/NazarenoCarlesso/audio-visualizer?label=Release)](https://github.com/NazarenoCarlesso/audio-visualizer/releases/latest)
[![License: MIT](https://img.shields.io/github/license/NazarenoCarlesso/audio-visualizer?label=License)](./LICENSE)
![Rust](https://img.shields.io/badge/Rust-1.85%2B-000000?logo=rust&logoColor=white)
![Tauri](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-WebGL%20%2B%20GLSL-000000?logo=threedotjs&logoColor=white)

> **Accesos rápidos**
> - **Demo Web (Vercel):** https://audio-visualizer-jet.vercel.app
> - **Demo Web (Netlify):** https://audio-visualizer-jet.netlify.app/
> - **Demo Web (GitHub Pages):** https://nazarenocarlesso.github.io/audio-visualizer/
> - **Descargar para Windows (`.msi` / portable `.exe`):** [Último Release en GitHub](https://github.com/NazarenoCarlesso/audio-visualizer/releases/latest)
> - **Idioma:** [English](./README.md) · Español

## Vista previa

| Panel completo (Ecualizador, presets y controles) | Paneles colapsados | Modo limpio (`Ctrl + I`) |
| :---: | :---: | :---: |
| ![Panel completo](screenshots/screenshot_1.png) | ![Paneles colapsados](screenshots/screenshot_2.png) | ![Modo limpio](screenshots/screenshot_3.png) |

---

## Características principales

- **Captura de audio del sistema sin micrófono ni drivers virtuales (Windows):** utiliza WASAPI loopback en un proceso nativo de Rust para leer directamente el dispositivo de salida predeterminado.
- **Modo web independiente (Web Audio API):** el frontend funciona sin backend nativo en navegadores modernos, permitiendo reproducir archivos de audio locales o capturar el audio de una pestaña.
- **Motor 3D con shaders GLSL propios:** deformación procedural de vértices combinando ruido 3D clásico (`classicnoise3D.glsl`), desplazamiento reactivo por sectores angulares (`sphereDisplacement.glsl`) y post-procesamiento *Unreal Bloom*.
- **Ecualizador visual de 8 bandas en vivo:** ajuste en tiempo real de ganancia (0–8x), frecuencias piso/techo y 7 cruces editables en Hz con gráfico de espectro logarítmico en vivo. No altera el audio del sistema.
- **Interfaz bilingüe en vivo (EN / ES) y responsive:** inglés por defecto con cambio instantáneo English/Español sin recargar (persistido en `localStorage`), más adaptación a escritorio, tablet y móvil con paneles colapsables y cámara adaptable.
- **Sistema de presets persistentes:** presets incluidos y personalizados de **esfera**, **ecualizador** y **fondos** (con soporte de imágenes de usuario), almacenados en disco mediante comandos Tauri en escritorio o en el navegador (`IndexedDB`/`localStorage`) en modo web.
- **Interfaz pensada para uso en vivo:** atajos de teclado para pantalla completa (`F11`) y modo limpio sin controles (`Ctrl+I`).

---

## Arquitectura y decisiones técnicas

El proyecto separa estrictamente la **adquisición y procesamiento DSP nativo** (Rust) del **motor de renderizado 3D y UI** (TypeScript + Three.js). Gracias a la abstracción de fuentes de audio (`audioSources/`) y almacenamiento (`storage/`), exactamente el mismo código frontend corre embebido en Tauri o desplegado como sitio estático.

```mermaid
flowchart LR
  subgraph Desktop["Modo Escritorio (Windows · Tauri v2)"]
    WASAPI["WASAPI Loopback\n(48 kHz · Estéreo)"]:::rust --> AG["AutoGain\n(RMS 0.08 · Noise Gate)"]:::rust
    AG --> FFT["RealFFT 2048\n(50% overlap · 64 bandas)"]:::rust
    FFT --> WS["WebSocket local\nws://127.0.0.1:9001"]:::rust
  end

  subgraph Web["Modo Web Standalone"]
    WA["Web Audio API\n(Archivo local / Pestaña)"]:::web --> WFFT["AnalyserNode\n(64 bandas)"]:::web
  end

  subgraph Frontend["Frontend (TypeScript · Vite · Three.js)"]
    SRC["AudioSource\n(wsAudioSource / webAudioSource)"]:::fe --> EQ["Ecualizador visual\n8 bandas + suavizado"]:::fe
    EQ --> SHADER["Shaders GLSL\n(Ruido 3D + Deformación)"]:::gpu
    EQ --> CHART["Gráfico de espectro\nlogarítmico (Canvas 2D)"]:::fe
    SHADER --> BLOOM["Three.js WebGL\n+ Unreal Bloom"]:::gpu
  end

  WS --> SRC
  WFFT --> SRC

  classDef rust fill:#2b1b12,stroke:#f97316,stroke-width:1.5px,color:#ffedd5
  classDef web fill:#0c2430,stroke:#06b6d4,stroke-width:1.5px,color:#cffafe
  classDef fe fill:#172038,stroke:#60a5fa,stroke-width:1.5px,color:#dbeafe
  classDef gpu fill:#26163b,stroke:#a855f7,stroke-width:1.5px,color:#f3e8ff

  style Desktop fill:#1a1412,stroke:#f97316,stroke-width:1px,color:#fdba74
  style Web fill:#0e1c24,stroke:#06b6d4,stroke-width:1px,color:#67e8f9
  style Frontend fill:#12172a,stroke:#6366f1,stroke-width:1px,color:#c7d2fe
```

### Decisiones de diseño clave

- **¿Por qué el audio de escritorio se procesa en Rust nativo y no en WASM?**  
  Un módulo WASM en el navegador no tiene acceso directo a WASAPI ni al dispositivo de salida del sistema, y `cpal` no expone una API pública de WASAPI loopback. Por eso el backend usa `cpal` para consultar el dispositivo predeterminado y `wasapi` para capturarlo de forma nativa, enviando únicamente las 64 bandas ya procesadas por WebSocket local.
- **Compromiso latencia vs. resolución frecuencial (50 % de solapamiento):**  
  Una FFT de 2048 muestras a 48 kHz aporta ~23,4 Hz de resolución por bin. Deslizando la ventana cada 1024 muestras (*hop size* de 50 %), la tasa de actualización se duplica a ~46,9 análisis/s (~21,3 ms) sin sacrificar resolución en graves.
- **Frontend desacoplado y optimizado:**  
  Mantener `web/` como aplicación Vite independiente (con `netlify.toml`, `web/vercel.json` y `pages.yml`) permite desplegar el visualizador en Vercel, Netlify y GitHub Pages con una sola dependencia en runtime (`three`), code-splitting de Three.js (`three-core` + `three-postprocessing`), pausa automática del render loop cuando la pestaña está oculta y fondos Full HD comprimidos (~460 KB en total).
- **Huella liviana frente a Electron:**  
  Tauri v2 reutiliza el motor WebView2 nativo de Windows en lugar de empaquetar Chromium completo, logrando un instalador `.msi` y un ejecutable portable de pocos megabytes con bajo consumo de memoria.

---

## Stack tecnológico

| Capa | Tecnologías |
| --- | --- |
| **Backend & DSP** | Rust (2021), `wasapi`, `cpal`, `realfft`, `tokio`, `tokio-tungstenite`, `serde_json` |
| **Escritorio** | Tauri v2 (comandos IPC para presets en disco, bundle MSI y binario portable) |
| **Frontend & 3D** | TypeScript 5.7, Vite 6, Three.js (WebGL + UnrealBloomPass), GLSL (`vite-plugin-glsl`), UI glassmorphic propia + i18n ES/EN |
| **Testing** | Cargo test (Rust), Vitest 5 + `happy-dom` + `@vitest/coverage-v8` (TypeScript) |
| **Seguridad & CI/CD** | GitHub Actions (`CI`, `CodeQL`, `GitHub Pages`, `Release Windows`), Vercel (`vercel.json`), Netlify (`netlify.toml`) |

---

## Especificaciones DSP y rendimiento

| Parámetro | Valor | Propósito |
| --- | --- | --- |
| Frecuencia de muestreo | `48 000 Hz` (estéreo mezclado a mono) | Estándar nativo WASAPI en Windows |
| Ventana FFT / Salto | `2048` muestras / `1024` muestras (`50 %` overlap) | `~23,4 Hz/bin` y `~46,9 análisis/s` (`~21,3 ms`) |
| Bandas transmitidas | `64` bandas normalizadas (JSON vía WebSocket) | Bajo overhead de serialización y transporte |
| AutoGain objetivo | RMS `0.08` (rango `0.25x` – `32x`, constante `5 s`) | Nivel visual estable ante distinto volumen del sistema |
| Noise gate (silencio) | RMS `< 0.0005` (reset suave `0.25 s`) | Evita amplificar ruido de fondo en silencio |
| Bundle app web | `~58,5 kB` (`19,2 kB` gzip) + `three-core` cacheable | Carga rápida con caché inmutable en `/assets/*` |

---

## Calidad, testing, seguridad y CI/CD

El repositorio cuenta con **105 tests automatizados**, análisis estático de seguridad con **CodeQL**, linters estrictos y rama `main` protegida mediante **GitHub Rulesets**:

- **Backend Rust (`16` tests):** pruebas unitarias de FFT, ventana deslizante, detección de seno y silencio, AutoGain (límites y reset), decodificación PCM little-endian, streaming WebSocket, sanitización de nombres, manejo de JSON corrupto y **prevención de *path traversal*** al eliminar presets.
- **Frontend TypeScript (`89` tests en 20 suites):** cobertura medida con V8 de **93,3 % de líneas** (todos los módulos >85 %: **100 %** en `src/i18n/`, **96,1 %** en `src/audioSources/`, **95,9 %** en `src/visualizer/`, **92,8 %** en `src/ui/` y **91,9 %** en `src/storage/`).
- **Pipelines en `.github/workflows/`:**
  - [ci.yml](.github/workflows/ci.yml): tests + `tsc --noEmit` + `vite build` en Ubuntu, y `cargo fmt --all -- --check` + `cargo clippy --all-targets -- -D warnings` + `cargo test` en Windows.
  - [codeql.yml](.github/workflows/codeql.yml): análisis estático de seguridad con **GitHub CodeQL v4** para `javascript-typescript` y `rust` en cada push, PR y de forma semanal.
  - [pages.yml](.github/workflows/pages.yml): despliegue automático en GitHub Pages con `VITE_BASE_PATH` y `VITE_WEB_DEMO=true`.
  - [release.yml](.github/workflows/release.yml): ante cada tag `v*`, compila el instalador `.msi` y el ejecutable portable (`audio-visualizer-portable.exe`) en Windows y crea un *Draft Release*.

### Comandos de verificación

```powershell
# Ejecutar toda la suite (Rust + Frontend)
npm test

# Verificación completa de calidad en Rust
cargo fmt --all -- --check
cargo clippy --all-targets -- -D warnings
cargo test

# Tests, cobertura y build del frontend
npm --prefix web run test
npm --prefix web run test:coverage
npm --prefix web run build
```

---

## Descarga e instalación

### Para usuarios de Windows (sin compilar)

Descargá la última versión desde **[GitHub Releases](https://github.com/NazarenoCarlesso/audio-visualizer/releases/latest)**:

- **Instalador (`.msi`):** instala la aplicación en Windows con acceso directo en el menú inicio.
- **Portable (`audio-visualizer-portable.exe`):** ejecutalo directamente sin instalación; los presets de usuario se guardan automáticamente en `%APPDATA%`.

> **Nota sobre Windows SmartScreen:** Al ser un proyecto open-source sin certificado comercial de firma de código, Windows puede mostrar el aviso *"Windows protegió su PC / Editor desconocido"*. Podés ejecutarlo desde **Más información → Ejecutar de todas formas**. Todos los binarios son compilados de forma transparente en GitHub Actions directamente desde el código fuente público de este repositorio.

### Para desarrolladores

**Requisitos:** Windows 10/11 (WebView2 incluido), Rust 1.85+ (`rustup`), Node.js 22 LTS y npm.

```powershell
# 1. Instalar dependencias (raíz y frontend)
npm install
npm --prefix web install

# 2. Ejecutar app de escritorio nativa (Tauri + Vite + Rust)
npm run dev

# 3. Compilar ejecutable e instaladores de producción
npm run build
# Salida: target\release\audio-visualizer.exe y target\release\bundle\

# 4. Ejecutar solo el frontend web (desarrollo sin Rust)
cd web
npm run dev
```

### Variables de entorno (`web/`)

Podés configurarlas localmente en `web/.env.local` (ver [web/.env.example](web/.env.example)) o en tu proveedor de hosting:

| Variable | Valores | Efecto |
| --- | --- | --- |
| `VITE_WEB_DEMO` | `true` / vacío | Activa el reproductor web (archivos locales y captura de pestaña sin backend Rust). |
| `VITE_APP_ENV` | `dev` / `prd` *(default)* | En `dev` muestra un badge discreto `DEV · vX.Y.Z` en la esquina inferior derecha. En `prd` o sin definir no renderiza nada en el DOM. |
| `VITE_BASE_PATH` | `/` *(default)* o `/repo/` | Ajusta el `base` de Vite y las rutas de assets públicos (usado automáticamente por GitHub Pages). |

---

## Controles en tiempo real y atajos

| Sección / Atajo | Descripción |
| --- | --- |
| **Ajustes del visualizador (arriba derecha)** | Panel colapsable propio que ajusta en vivo esfera, colores, deformación, ruido 3D, rotación (velocidad y offset en eje Y), respuesta y bloom sin recargar. |
| **Ecualizador y espectro (arriba izquierda)** | 8 bandas que controlan sectores angulares iguales de la esfera. Permite editar piso, techo y 7 cruces en Hz con gráfico logarítmico en vivo (`0–8x` ganancia, `0–1` nivel). |
| **Polos, costura y escala global** | `Influencia en polos` y `Concentración en polos` mezclan el nivel global RMS cerca de los polos; `Influencia en costura` y `Ancho costura` suavizan el cierre angular; `Escala global por audio` modula el tamaño base. |
| **Configuraciones (abajo izquierda)** | Selección, guardado y eliminación de presets propios de esfera, ecualizador y fondos de imagen, más selector de idioma **Español / English** en vivo. |
| **`F11`** | Alterna pantalla completa. |
| **`Ctrl + I`** *(o `Cmd + I`)* | Oculta o muestra toda la interfaz superpuesta para visualización limpia. |

---

## Estructura del proyecto

```text
audio-visualizer/
├── .github/
│   └── workflows/
│       ├── ci.yml                  # Tests, formato, Clippy y build (Ubuntu + Windows)
│       ├── codeql.yml              # Análisis de seguridad CodeQL v4 (TS + Rust)
│       ├── pages.yml               # Deploy automático a GitHub Pages
│       └── release.yml             # Compilación y Draft Release (.msi + portable .exe)
├── docs/
│   └── banner.png                  # Banner del repositorio (1280×640)
├── screenshots/                    # Capturas de la aplicación
├── src/
│   ├── main.rs                     # Captura WASAPI loopback, AutoGain, FFT y WebSocket
│   └── user_presets.rs             # Comandos Tauri para persistencia segura de presets
├── web/
│   ├── public/                     # Catálogo presets.json, fondos optimizados y og-banner.jpg
│   ├── src/
│   │   ├── audioSources/           # Abstracción WebSocket (Tauri) vs Web Audio (Web)
│   │   ├── i18n/                   # Diccionarios tipados ES/EN y estado reactivo
│   │   ├── shaders/                # classicnoise3D.glsl y sphereDisplacement.glsl
│   │   ├── storage/                # Persistencia en Tauri IPC y navegador
│   │   ├── styles/                 # Estilos glassmorphic, responsive y dev badge
│   │   ├── ui/                     # Panel de ajustes, gráfico EQ, reproductor, presets, atajos
│   │   ├── visualizer/             # Escena Three.js, esfera, shaders y suavizado de audio
│   │   ├── config.ts               # Configuración reactiva visual y de frecuencias
│   │   ├── presets.ts              # Carga y fusión de presets integrados y de usuario
│   │   └── main.ts                 # Punto de entrada y loop de renderizado con pausa en background
│   ├── tests/                      # 20 suites Vitest (89 tests)
│   ├── .env.example
│   ├── THIRD_PARTY_NOTICES.txt
│   ├── vercel.json                 # Configuración declarativa de deploy en Vercel
│   ├── vite.config.js
│   └── vitest.config.ts
├── capabilities/                   # Permisos Tauri v2
├── icons/                          # Íconos multiplataforma
├── Cargo.toml
├── LICENSE
├── netlify.toml                    # Configuración declarativa de deploy en Netlify
├── package.json
└── tauri.conf.json
```

---

## Licencia y reconocimientos

Distribuido bajo la **[Licencia MIT](./LICENSE)**.

El shader `web/src/shaders/classicnoise3D.glsl` utiliza la implementación de ruido 3D clásico (`cnoise`) de [ashima/webgl-noise](https://github.com/ashima/webgl-noise), bajo licencia MIT (ver [web/THIRD_PARTY_NOTICES.txt](web/THIRD_PARTY_NOTICES.txt)).
