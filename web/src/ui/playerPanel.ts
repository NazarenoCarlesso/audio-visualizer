import {
  isTabCaptureActive,
  loadAudioFile,
  setOutputVolume,
  startTabAudioCapture,
  stopTabAudioCapture,
} from "../audioSources/webAudioSource";

const PLAY_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`;
const PAUSE_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`;
const VOLUME_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>`;
const MUTE_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;
const UPLOAD_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>`;
const TAB_AUDIO_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>`;

const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
};

export function createPlayerPanel(): HTMLElement {
  let activeAudio: HTMLAudioElement | null = null;
  let activeTrackName = "";

  const panel = document.createElement("section");
  panel.className = "player-panel";
  panel.setAttribute("aria-label", "Reproductor de audio web");

  const playBtn = document.createElement("button");
  playBtn.type = "button";
  playBtn.className = "player-btn player-play-btn";
  playBtn.innerHTML = PLAY_SVG;
  playBtn.title = "Reproducir / Pausar";
  playBtn.disabled = true;

  const trackWrap = document.createElement("div");
  trackWrap.className = "player-track";

  const titleEl = document.createElement("span");
  titleEl.className = "player-title";
  titleEl.textContent = "Cargá un audio o escuchá una pestaña";

  const progressRow = document.createElement("div");
  progressRow.className = "player-progress-row";

  const currentTimeEl = document.createElement("span");
  currentTimeEl.className = "player-time";
  currentTimeEl.textContent = "0:00";

  const progressInput = document.createElement("input");
  progressInput.type = "range";
  progressInput.className = "setting-slider player-progress";
  progressInput.min = "0";
  progressInput.max = "100";
  progressInput.value = "0";
  progressInput.disabled = true;
  progressInput.style.setProperty("--percent", "0%");

  const durationEl = document.createElement("span");
  durationEl.className = "player-time";
  durationEl.textContent = "0:00";

  progressRow.append(currentTimeEl, progressInput, durationEl);
  trackWrap.append(titleEl, progressRow);

  const actionsWrap = document.createElement("div");
  actionsWrap.className = "player-actions";

  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "audio/*,.mp4,.m4a,.webm,video/mp4,video/webm";
  fileInput.hidden = true;

  const uploadBtn = document.createElement("button");
  uploadBtn.type = "button";
  uploadBtn.className = "player-btn";
  uploadBtn.innerHTML = `${UPLOAD_SVG}<span>Archivo</span>`;
  uploadBtn.title = "Cargar archivo de audio";

  const tabBtn = document.createElement("button");
  tabBtn.type = "button";
  tabBtn.className = "player-btn";
  tabBtn.innerHTML = `${TAB_AUDIO_SVG}<span>Pestaña</span>`;
  tabBtn.title = "Escuchar audio de una pestaña o del sistema";

  const syncPlayButton = () => {
    const fileMode = activeAudio !== null && !isTabCaptureActive();
    const playing = fileMode && !activeAudio!.paused;
    playBtn.innerHTML = playing ? PAUSE_SVG : PLAY_SVG;
    playBtn.disabled = !fileMode;
  };

  const volumeWrap = document.createElement("div");
  volumeWrap.className = "player-volume is-disabled";

  let lastVolume = 1;
  const muteBtn = document.createElement("button");
  muteBtn.type = "button";
  muteBtn.className = "player-volume-btn";
  muteBtn.innerHTML = VOLUME_SVG;
  muteBtn.title = "Silenciar / Activar sonido";
  muteBtn.disabled = true;

  const volumePopover = document.createElement("div");
  volumePopover.className = "player-volume-popover";

  const volumeInput = document.createElement("input");
  volumeInput.type = "range";
  volumeInput.className = "setting-slider player-volume-slider";
  volumeInput.min = "0";
  volumeInput.max = "1";
  volumeInput.step = "0.01";
  volumeInput.value = "1";
  volumeInput.disabled = true;
  volumeInput.setAttribute("aria-label", "Volumen de reproducción");
  volumeInput.style.setProperty("--percent", "100%");

  const syncFileControls = () => {
    const enabled = activeAudio !== null && !isTabCaptureActive();
    playBtn.disabled = !enabled;
    progressInput.disabled = !enabled;
    muteBtn.disabled = !enabled;
    volumeInput.disabled = !enabled;
    volumeWrap.classList.toggle("is-disabled", !enabled);
    if (!enabled && isTabCaptureActive()) {
      progressInput.value = "0";
      progressInput.style.setProperty("--percent", "0%");
      currentTimeEl.textContent = "0:00";
      durationEl.textContent = "0:00";
    }
  };

  const applyVolume = (vol: number) => {
    const clamped = Math.min(1, Math.max(0, vol));
    volumeInput.value = String(clamped);
    volumeInput.style.setProperty("--percent", `${clamped * 100}%`);
    muteBtn.innerHTML = clamped === 0 ? MUTE_SVG : VOLUME_SVG;
    setOutputVolume(clamped);
  };

  volumeInput.addEventListener("input", () => {
    const vol = Number(volumeInput.value);
    if (vol > 0) lastVolume = vol;
    applyVolume(vol);
  });

  muteBtn.addEventListener("click", () => {
    if (!activeAudio) return;
    const current = Number(volumeInput.value);
    applyVolume(current > 0 ? 0 : lastVolume || 1);
  });

  volumePopover.append(volumeInput);
  volumeWrap.append(muteBtn, volumePopover);

  const syncProgress = () => {
    if (!activeAudio || !Number.isFinite(activeAudio.duration) || activeAudio.duration <= 0) {
      return;
    }
    const pct = (activeAudio.currentTime / activeAudio.duration) * 100;
    progressInput.value = String(pct);
    progressInput.style.setProperty("--percent", `${pct}%`);
    currentTimeEl.textContent = formatTime(activeAudio.currentTime);
    durationEl.textContent = formatTime(activeAudio.duration);
  };

  const syncTabButton = () => {
    const active = isTabCaptureActive();
    tabBtn.classList.toggle("is-active", active);
    tabBtn.setAttribute("aria-pressed", String(active));
  };

  playBtn.addEventListener("click", async () => {
    if (!activeAudio) return;
    if (activeAudio.paused) {
      stopTabAudioCapture();
      syncTabButton();
      await activeAudio.play();
    } else {
      activeAudio.pause();
    }
    syncPlayButton();
  });

  progressInput.addEventListener("input", () => {
    if (!activeAudio || !Number.isFinite(activeAudio.duration)) return;
    const pct = Number(progressInput.value);
    activeAudio.currentTime = (pct / 100) * activeAudio.duration;
    progressInput.style.setProperty("--percent", `${pct}%`);
    currentTimeEl.textContent = formatTime(activeAudio.currentTime);
  });

  uploadBtn.addEventListener("click", () => {
    fileInput.click();
  });

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      const audio = await loadAudioFile(file);
      activeAudio = audio;
      activeTrackName = file.name.replace(/\.[^.]+$/, "");
      titleEl.textContent = activeTrackName;
      audio.ontimeupdate = syncProgress;
      audio.onloadedmetadata = syncProgress;
      audio.onplay = syncPlayButton;
      audio.onpause = syncPlayButton;
      audio.onended = syncPlayButton;
      if ("mediaSession" in navigator && typeof MediaMetadata !== "undefined") {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: activeTrackName,
          artist: "Visualizador de audio 3D",
          artwork: [
            { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
          ],
        });
      }
      syncTabButton();
      syncPlayButton();
      syncFileControls();
      syncProgress();
    } catch (error) {
      titleEl.textContent =
        error instanceof Error ? error.message : "No se pudo reproducir el archivo";
    }
  });

  tabBtn.addEventListener("click", async () => {
    if (isTabCaptureActive()) {
      stopTabAudioCapture();
      syncTabButton();
      syncPlayButton();
      syncFileControls();
      if (activeAudio) {
        titleEl.textContent = activeTrackName;
        syncProgress();
      } else {
        titleEl.textContent = "Cargá un audio o escuchá una pestaña";
      }
      return;
    }

    try {
      await startTabAudioCapture(() => {
        syncTabButton();
        syncPlayButton();
        syncFileControls();
        if (activeAudio) {
          titleEl.textContent = activeTrackName;
          syncProgress();
        } else {
          titleEl.textContent = "Captura finalizada";
        }
      });
      syncTabButton();
      syncPlayButton();
      syncFileControls();
      titleEl.textContent = "Escuchando audio de pestaña";
    } catch (error) {
      syncTabButton();
      syncPlayButton();
      syncFileControls();
      if (error instanceof Error && error.name !== "NotAllowedError") {
        titleEl.textContent = error.message;
      }
    }
  });

  actionsWrap.append(uploadBtn, tabBtn, fileInput);
  panel.append(playBtn, trackWrap, volumeWrap, actionsWrap);
  return panel;
}
