![Audio Visualizer Banner](docs/banner.png)

# 3D Audio Visualizer

Native Windows desktop application and decoupled standalone web app built with **Rust, Tauri v2, TypeScript, Three.js, and custom GLSL shaders**. Captures real-time system audio via **WASAPI loopback** (or Web Audio API in the browser), computes a **64-band FFT** with automatic gain control, and animates a reactive 3D sphere with a live visual equalizer, bilingual UI (EN/ES), responsive layout, and persistent user presets.

[![CI](https://github.com/NazarenoCarlesso/audio-visualizer/actions/workflows/ci.yml/badge.svg)](https://github.com/NazarenoCarlesso/audio-visualizer/actions/workflows/ci.yml)
[![CodeQL](https://github.com/NazarenoCarlesso/audio-visualizer/actions/workflows/codeql.yml/badge.svg)](https://github.com/NazarenoCarlesso/audio-visualizer/actions/workflows/codeql.yml)
[![Netlify Status](https://api.netlify.com/api/v1/badges/041e16e7-d045-4202-8308-8318aac64ec2/deploy-status)](https://app.netlify.com/projects/audio-visualizer-jet/deploys)
[![Release](https://img.shields.io/github/v/release/NazarenoCarlesso/audio-visualizer?label=Release)](https://github.com/NazarenoCarlesso/audio-visualizer/releases/latest)
[![License: MIT](https://img.shields.io/github/license/NazarenoCarlesso/audio-visualizer?label=License)](./LICENSE)
![Rust](https://img.shields.io/badge/Rust-1.85%2B-000000?logo=rust&logoColor=white)
![Tauri](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-WebGL%20%2B%20GLSL-000000?logo=threedotjs&logoColor=white)

> **Quick Links**
> - **Live Web Demo (Vercel):** https://audio-visualizer-jet.vercel.app
> - **Live Web Demo (Netlify):** https://audio-visualizer-jet.netlify.app/
> - **Live Web Demo (GitHub Pages):** https://nazarenocarlesso.github.io/audio-visualizer/
> - **Download for Windows (`.msi` / portable `.exe`):** [Latest GitHub Release](https://github.com/NazarenoCarlesso/audio-visualizer/releases/latest)
> - **Language:** English · [Español](./README.es.md)

## Preview

| Full Controls (Equalizer, Presets & Settings) | Collapsed Panels | Clean Mode (`Ctrl + I`) |
| :---: | :---: | :---: |
| ![Full Controls](screenshots/screenshot_1.png) | ![Collapsed Panels](screenshots/screenshot_2.png) | ![Clean Mode](screenshots/screenshot_3.png) |

---

## Key Features

- **Zero-microphone Windows system audio capture:** captures the default Windows output device directly through **WASAPI loopback** inside a native Rust process—no virtual audio cables or microphone required.
- **Standalone browser mode (Web Audio API):** runs completely without the Rust backend in modern browsers, supporting local audio files and live browser tab audio capture.
- **Custom 3D GLSL shader pipeline:** procedural vertex displacement combining 3D classic Perlin noise (`classicnoise3D.glsl`), angular sector reactivity (`sphereDisplacement.glsl`), and Three.js *Unreal Bloom* post-processing.
- **Live 8-band visual equalizer:** interactive real-time adjustment of per-band gain (`0–8x`), floor/ceiling bounds, and 7 draggable crossover frequencies on a logarithmic spectrum canvas—purely visual without altering system audio.
- **Live bilingual localization (EN / ES) & responsive design:** defaults to English with instant zero-reload switching between English and Spanish (persisted in `localStorage`), plus responsive collapsible panels and adaptive camera framing for desktop, tablet, and mobile.
- **Persistent user presets:** built-in and custom presets for **sphere**, **equalizer**, and **custom background images**, stored safely on disk via Tauri IPC commands on desktop or via `IndexedDB`/`localStorage` in web mode.
- **Live-viewing shortcuts:** fullscreen toggle (`F11`) and clean HUD-less overlay toggle (`Ctrl + I`).

---

## Architecture & Technical Decisions

The project cleanly decouples **native audio capture & DSP** (Rust) from the **3D rendering engine and UI** (TypeScript + Three.js). Through unified abstractions for audio sources (`audioSources/`) and preset storage (`storage/`), the exact same frontend codebase runs embedded inside Tauri or deployed as a static web app.

```mermaid
flowchart LR
  subgraph Desktop["Desktop Mode (Windows · Tauri v2)"]
    WASAPI["WASAPI Loopback\n(48 kHz · Stereo)"]:::rust --> AG["AutoGain\n(RMS 0.08 · Noise Gate)"]:::rust
    AG --> FFT["RealFFT 2048\n(50% overlap · 64 bands)"]:::rust
    FFT --> WS["Local WebSocket\nws://127.0.0.1:9001"]:::rust
  end

  subgraph Web["Standalone Web Mode"]
    WA["Web Audio API\n(Local file / Tab capture)"]:::web --> WFFT["AnalyserNode\n(64 bands)"]:::web
  end

  subgraph Frontend["Frontend (TypeScript · Vite · Three.js)"]
    SRC["AudioSource\n(wsAudioSource / webAudioSource)"]:::fe --> EQ["Visual Equalizer\n8 bands + smoothing"]:::fe
    EQ --> SHADER["GLSL Shaders\n(3D Noise + Displacement)"]:::gpu
    EQ --> CHART["Logarithmic Spectrum\nChart (Canvas 2D)"]:::fe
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

### Key Engineering Decisions

- **Why native Rust instead of WASM for desktop audio?**  
  Browser WASM sandboxes cannot access WASAPI or open the OS output device directly, and `cpal` does not expose a public WASAPI loopback API. The backend uses `cpal` to query the default output device and the `wasapi` crate for native loopback capture, streaming only the 64 normalized FFT bands over local WebSocket.
- **Latency vs. frequency resolution trade-off (50% overlap):**  
  A 2048-sample FFT at 48 kHz yields ~23.4 Hz bin resolution. Advancing the window by 1024 samples (50% hop overlap) doubles the update rate to ~46.9 analyses/s (~21.3 ms) without sacrificing low-end frequency resolution.
- **Decoupled, optimized web frontend:**  
  Keeping `web/` as an independent Vite app (with declarative `netlify.toml`, `web/vercel.json`, and GitHub Pages workflow) allows multi-host static deployment with a single runtime dependency (`three`), Three.js chunk code-splitting (`three-core` + `three-postprocessing`), automatic render-loop pause on hidden tabs (`visibilitychange`), and compressed Full HD backgrounds (~460 KB total).
- **Lightweight footprint vs. Electron:**  
  Tauri v2 leverages Windows' built-in WebView2 runtime instead of bundling Chromium, keeping both the `.msi` installer and portable `.exe` to just a few megabytes with low memory overhead.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend & DSP** | Rust (2021), `wasapi`, `cpal`, `realfft`, `tokio`, `tokio-tungstenite`, `serde_json` |
| **Desktop** | Tauri v2 (IPC commands for disk preset persistence, MSI installer & portable binary) |
| **Frontend & 3D** | TypeScript 5.7, Vite 6, Three.js (WebGL + UnrealBloomPass), GLSL (`vite-plugin-glsl`), custom glassmorphic UI + EN/ES i18n |
| **Testing** | Cargo test (Rust), Vitest 5 + `happy-dom` + `@vitest/coverage-v8` (TypeScript) |
| **Security & CI/CD** | GitHub Actions (`CI`, `CodeQL`, `GitHub Pages`, `Windows Release`), Vercel (`vercel.json`), Netlify (`netlify.toml`) |

---

## DSP & Performance Specifications

| Parameter | Value | Purpose |
| --- | --- | --- |
| Sample rate | `48,000 Hz` (stereo downmixed to mono) | Native Windows WASAPI loopback rate |
| FFT window / Hop size | `2048` samples / `1024` samples (`50%` overlap) | `~23.4 Hz/bin` resolution at `~46.9 analyses/s` (`~21.3 ms`) |
| Streamed bands | `64` normalized bands (JSON over WebSocket) | Minimal serialization and IPC overhead |
| AutoGain target | RMS `0.08` (`0.25x` – `32x` range, `5 s` time constant) | Consistent visual response across system volumes |
| Silence noise gate | RMS `< 0.0005` (`0.25 s` smooth reset) | Prevents amplifying background noise during silence |
| Web app bundle | `~58.5 kB` (`19.2 kB` gzip) + cacheable `three-core` | Fast initial load with immutable `/assets/*` caching |

---

## Quality, Testing, Security & CI/CD

The repository enforces **105 automated tests**, **GitHub CodeQL** static security analysis, strict linters, and **GitHub Branch Rulesets** on `main`:

- **Rust Backend (`16` tests):** unit tests for FFT sliding window, sine detection and silence muting, AutoGain bounds/reset, little-endian PCM decoding, WebSocket streaming, preset ID sanitization, corrupt JSON recovery, and **path-traversal prevention** on preset deletion.
- **TypeScript Frontend (`89` tests across 20 suites):** V8 measured coverage of **93.3% lines** (every module >85%: **100%** in `src/i18n/`, **96.1%** in `src/audioSources/`, **95.9%** in `src/visualizer/`, **92.8%** in `src/ui/`, and **91.9%** in `src/storage/`).
- **Automated workflows in `.github/workflows/`:**
  - [ci.yml](.github/workflows/ci.yml): runs Vitest + `tsc --noEmit` + `vite build` on Ubuntu, and `cargo fmt --all -- --check` + `cargo clippy --all-targets -- -D warnings` + `cargo test` on Windows.
  - [codeql.yml](.github/workflows/codeql.yml): runs **GitHub CodeQL v4** security scanning for both `javascript-typescript` and `rust` on pushes, PRs, and weekly schedules.
  - [pages.yml](.github/workflows/pages.yml): builds and deploys the standalone web demo to GitHub Pages with `VITE_BASE_PATH` and `VITE_WEB_DEMO=true`.
  - [release.yml](.github/workflows/release.yml): triggered on `v*` tags to compile the Windows `.msi` installer and portable executable (`audio-visualizer-portable.exe`) into a Draft GitHub Release.

### Verification Commands

```powershell
# Run full test suite (Rust + Frontend)
npm test

# Full Rust quality checks
cargo fmt --all -- --check
cargo clippy --all-targets -- -D warnings
cargo test

# Frontend tests, coverage report, and production build
npm --prefix web run test
npm --prefix web run test:coverage
npm --prefix web run build
```

---

## Download & Installation

### For Windows Users (No Build Required)

Download the latest release from **[GitHub Releases](https://github.com/NazarenoCarlesso/audio-visualizer/releases/latest)**:

- **MSI Installer (`.msi`):** installs the desktop app in Windows with a Start Menu shortcut.
- **Portable (`audio-visualizer-portable.exe`):** run directly with no installation; user presets are automatically stored under `%APPDATA%`.

> **Windows SmartScreen Note:** Because this is an open-source project without a paid commercial code-signing certificate, Windows may display *"Windows protected your PC / Unknown publisher"*. Click **More info → Run anyway** to launch. All binaries are built transparently in GitHub Actions directly from the public source code in this repository.

### For Developers

**Requirements:** Windows 10/11 (WebView2 included), Rust 1.85+ (`rustup`), Node.js 22 LTS, and npm.

```powershell
# 1. Install dependencies (root + web)
npm install
npm --prefix web install

# 2. Run native desktop app (Tauri + Vite + Rust)
npm run dev

# 3. Build production binary and Windows installers
npm run build
# Output: target\release\audio-visualizer.exe and target\release\bundle\

# 4. Run web frontend standalone (without Rust backend)
cd web
npm run dev
```

### Environment Variables (`web/`)

Configure locally in `web/.env.local` (see [web/.env.example](web/.env.example)) or in your hosting provider:

| Variable | Values | Effect |
| --- | --- | --- |
| `VITE_WEB_DEMO` | `true` / unset | Enables the browser audio player (local files & tab capture without Rust backend). |
| `VITE_APP_ENV` | `dev` / `prd` *(default)* | In `dev`, renders a subtle `DEV · vX.Y.Z` build watermark in the bottom-right corner. Renders nothing in `prd` or when unset. |
| `VITE_BASE_PATH` | `/` *(default)* or `/repo/` | Configures Vite's `base` path and public asset URLs (used automatically by GitHub Pages). |

---

## Real-Time Controls & Shortcuts

| Panel / Shortcut | Description |
| --- | --- |
| **Visualizer Settings (top-right)** | Custom collapsible glassmorphic panel to live-tune sphere geometry, colors, audio deformation, 3D noise, Y-axis rotation, attack/release response, and bloom. |
| **Equalizer & Spectrum (top-left)** | 8 frequency bands mapped to equal angular sectors of the sphere, with draggable crossover lines in Hz and live logarithmic spectrum (`0–8x` gain, `0–1` level). |
| **Poles, Seam & Global Scale** | `Pole influence` and `Pole focus` blend global RMS near the poles; `Seam influence` and `Seam width` smooth the angular wrap seam; `Global audio scale` pulses overall sphere size. |
| **Presets (bottom-left)** | Switch, save, update, and delete custom sphere, equalizer, and background image presets, plus live **English / Español** language switcher. |
| **`F11`** | Toggle fullscreen mode. |
| **`Ctrl + I`** *(or `Cmd + I`)* | Hide or show all UI overlays for distraction-free viewing. |

---

## Project Structure

```text
audio-visualizer/
├── .github/
│   └── workflows/
│       ├── ci.yml                  # Tests, formatting, Clippy, and build (Ubuntu + Windows)
│       ├── codeql.yml              # CodeQL v4 security scanning (TypeScript + Rust)
│       ├── pages.yml               # Automated GitHub Pages deployment
│       └── release.yml             # Automated Windows Draft Release (.msi + portable .exe)
├── docs/
│   └── banner.png                  # Repository & README banner (1280×640)
├── screenshots/                    # Application preview screenshots
├── src/
│   ├── main.rs                     # WASAPI loopback capture, AutoGain, FFT, and WebSocket server
│   └── user_presets.rs             # Tauri IPC commands for safe disk preset persistence
├── web/
│   ├── public/                     # presets.json catalog, optimized backgrounds, og-banner.jpg
│   ├── src/
│   │   ├── audioSources/           # WebSocket (Tauri) vs Web Audio API (Browser) abstraction
│   │   ├── i18n/                   # Typed EN/ES dictionaries and reactive locale store
│   │   ├── shaders/                # classicnoise3D.glsl and sphereDisplacement.glsl
│   │   ├── storage/                # Tauri IPC and IndexedDB/localStorage repositories
│   │   ├── styles/                 # Glassmorphic UI, responsive layouts, and dev watermark
│   │   ├── ui/                     # Settings panel, EQ chart, player, presets, shortcuts
│   │   ├── visualizer/             # Three.js scene, sphere mesh, shaders, and audio smoothing
│   │   ├── config.ts               # Reactive visual and frequency configuration
│   │   ├── presets.ts              # Built-in and custom preset catalog management
│   │   └── main.ts                 # Entry point and visibility-aware render loop
│   ├── tests/                      # 20 Vitest test suites (89 tests)
│   ├── .env.example
│   ├── THIRD_PARTY_NOTICES.txt
│   ├── vercel.json                 # Declarative Vercel deployment config
│   ├── vite.config.js
│   └── vitest.config.ts
├── capabilities/                   # Tauri v2 permissions
├── icons/                          # Cross-platform app icons
├── Cargo.toml
├── LICENSE
├── netlify.toml                    # Declarative Netlify deployment config
├── package.json
└── tauri.conf.json
```

---

## License & Credits

Distributed under the **[MIT License](./LICENSE)**.

`web/src/shaders/classicnoise3D.glsl` incorporates the classic 3D noise (`cnoise`) implementation from [ashima/webgl-noise](https://github.com/ashima/webgl-noise), licensed under the MIT License (see [web/THIRD_PARTY_NOTICES.txt](web/THIRD_PARTY_NOTICES.txt)).
