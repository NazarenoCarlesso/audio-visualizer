import {
  isTabCaptureActive,
  loadAudioFile,
  setOutputVolume,
  startTabAudioCapture,
  stopTabAudioCapture,
} from "../audioSources/webAudioSource";
import {
  MUTE_SVG,
  PAUSE_SVG,
  PLAY_SVG,
  TAB_AUDIO_SVG,
  UPLOAD_SVG,
  VOLUME_SVG,
} from "./constants";
import { onLocaleChange, t } from "../i18n";

const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
};

export function createPlayerPanel(): HTMLElement {
  let activeAudio: HTMLAudioElement | null = null;
  let activeTrackName = "";
  let titleMode: "empty" | "track" | "capturing" | "ended" | "error" = "empty";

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
  titleEl.textContent = t().player.emptyTitle;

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
  const uploadLabel = document.createElement("span");
  uploadBtn.insertAdjacentHTML("beforeend", UPLOAD_SVG);
  uploadBtn.append(uploadLabel);

  const tabBtn = document.createElement("button");
  tabBtn.type = "button";
  tabBtn.className = "player-btn";
  const tabLabel = document.createElement("span");
  tabBtn.insertAdjacentHTML("beforeend", TAB_AUDIO_SVG);
  tabBtn.append(tabLabel);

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
      titleMode = "track";
      titleEl.textContent = activeTrackName;
      audio.ontimeupdate = syncProgress;
      audio.onloadedmetadata = syncProgress;
      audio.onplay = syncPlayButton;
      audio.onpause = syncPlayButton;
      audio.onended = syncPlayButton;
      if ("mediaSession" in navigator && typeof MediaMetadata !== "undefined") {
        const baseUrl = import.meta.env.BASE_URL || "/";
        const assetBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
        navigator.mediaSession.metadata = new MediaMetadata({
          title: activeTrackName,
          artist: t().app.title,
          artwork: [
            { src: `${assetBase}icon-192.png`, sizes: "192x192", type: "image/png" },
            { src: `${assetBase}icon-512.png`, sizes: "512x512", type: "image/png" },
          ],
        });
      }
      syncTabButton();
      syncPlayButton();
      syncFileControls();
      syncProgress();
    } catch (error) {
      titleMode = "error";
      titleEl.textContent =
        error instanceof Error ? error.message : t().player.playError;
    }
  });

  tabBtn.addEventListener("click", async () => {
    if (isTabCaptureActive()) {
      stopTabAudioCapture();
      syncTabButton();
      syncPlayButton();
      syncFileControls();
      if (activeAudio) {
        titleMode = "track";
        titleEl.textContent = activeTrackName;
        syncProgress();
      } else {
        titleMode = "empty";
        titleEl.textContent = t().player.emptyTitle;
      }
      return;
    }

    try {
      await startTabAudioCapture(() => {
        syncTabButton();
        syncPlayButton();
        syncFileControls();
        if (activeAudio) {
          titleMode = "track";
          titleEl.textContent = activeTrackName;
          syncProgress();
        } else {
          titleMode = "ended";
          titleEl.textContent = t().player.captureEnded;
        }
      });
      syncTabButton();
      syncPlayButton();
      syncFileControls();
      titleMode = "capturing";
      titleEl.textContent = t().player.capturingTab;
    } catch (error) {
      syncTabButton();
      syncPlayButton();
      syncFileControls();
      if (error instanceof Error && error.name !== "NotAllowedError") {
        titleMode = "error";
        titleEl.textContent = error.message;
      }
    }
  });

  const applyPlayerLocale = () => {
    const dict = t().player;
    uploadLabel.textContent = dict.file;
    uploadBtn.title = dict.fileTooltip;
    tabLabel.textContent = dict.tab;
    tabBtn.title = dict.tabTooltip;
    muteBtn.title = dict.muteTooltip;
    volumeInput.setAttribute("aria-label", dict.volumeLabel);
    if (titleMode === "empty") {
      titleEl.textContent = dict.emptyTitle;
    } else if (titleMode === "capturing") {
      titleEl.textContent = dict.capturingTab;
    } else if (titleMode === "ended") {
      titleEl.textContent = dict.captureEnded;
    }
  };
  applyPlayerLocale();
  onLocaleChange(applyPlayerLocale);

  actionsWrap.append(uploadBtn, tabBtn, fileInput);
  panel.append(playBtn, trackWrap, volumeWrap, actionsWrap);
  return panel;
}
