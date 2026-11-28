import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  loadAudioFileMock,
  setOutputVolumeMock,
  startTabAudioCaptureMock,
  stopTabAudioCaptureMock,
  isTabCaptureActiveMock,
} = vi.hoisted(() => ({
  loadAudioFileMock: vi.fn(),
  setOutputVolumeMock: vi.fn(),
  startTabAudioCaptureMock: vi.fn(),
  stopTabAudioCaptureMock: vi.fn(),
  isTabCaptureActiveMock: vi.fn(() => false),
}));

vi.mock("../../../src/audioSources/webAudioSource", () => ({
  loadAudioFile: loadAudioFileMock,
  setOutputVolume: setOutputVolumeMock,
  startTabAudioCapture: startTabAudioCaptureMock,
  stopTabAudioCapture: stopTabAudioCaptureMock,
  isTabCaptureActive: isTabCaptureActiveMock,
}));

import { createPlayerPanel } from "../../../src/ui/playerPanel";

describe("playerPanel.ts", () => {
  beforeEach(() => {
    loadAudioFileMock.mockReset();
    startTabAudioCaptureMock.mockReset();
    stopTabAudioCaptureMock.mockReset();
    isTabCaptureActiveMock.mockReturnValue(false);
  });

  it("muestra estado inicial con Play y progreso deshabilitados", () => {
    const panel = createPlayerPanel();
    const playBtn = panel.querySelector<HTMLButtonElement>(".player-play-btn")!;
    const progress = panel.querySelector<HTMLInputElement>(".player-progress")!;
    const title = panel.querySelector(".player-title")!;

    expect(playBtn.disabled).toBe(true);
    expect(progress.disabled).toBe(true);
    expect(title.textContent).toContain("Cargá un audio");
  });

  it("carga un archivo de audio, habilita Play/Pause y actualiza progreso", async () => {
    const mockAudio = {
      paused: false,
      currentTime: 30,
      duration: 120,
      play: vi.fn(async () => {
        mockAudio.paused = false;
      }),
      pause: vi.fn(() => {
        mockAudio.paused = true;
      }),
      ontimeupdate: null as (() => void) | null,
      onloadedmetadata: null as (() => void) | null,
      onended: null as (() => void) | null,
    };
    loadAudioFileMock.mockResolvedValue(mockAudio);

    const panel = createPlayerPanel();
    const fileInput = panel.querySelector<HTMLInputElement>("input[type='file']")!;
    const playBtn = panel.querySelector<HTMLButtonElement>(".player-play-btn")!;
    const title = panel.querySelector(".player-title")!;

    const file = new File(["audio"], "mi-cancion.mp3", { type: "audio/mpeg" });
    Object.defineProperty(fileInput, "files", { value: [file] });
    fileInput.dispatchEvent(new Event("change"));

    await vi.waitFor(() => expect(title.textContent).toBe("mi-cancion"));
    expect(playBtn.disabled).toBe(false);

    // Pausar y reanudar
    playBtn.click();
    expect(mockAudio.pause).toHaveBeenCalledTimes(1);

    playBtn.click();
    await vi.waitFor(() => expect(mockAudio.play).toHaveBeenCalledTimes(1));
  });

  it("inicia y detiene la captura de audio de pestaña desde el botón Pestaña", async () => {
    startTabAudioCaptureMock.mockImplementation(async () => {
      isTabCaptureActiveMock.mockReturnValue(true);
    });
    stopTabAudioCaptureMock.mockImplementation(() => {
      isTabCaptureActiveMock.mockReturnValue(false);
    });

    const panel = createPlayerPanel();
    const buttons = Array.from(panel.querySelectorAll<HTMLButtonElement>(".player-btn"));
    const tabBtn = buttons.find((b) => b.textContent?.includes("Pestaña"))!;
    const title = panel.querySelector(".player-title")!;

    tabBtn.click();
    await vi.waitFor(() => expect(title.textContent).toBe("Escuchando audio de pestaña"));
    expect(tabBtn.classList.contains("is-active")).toBe(true);

    tabBtn.click();
    expect(stopTabAudioCaptureMock).toHaveBeenCalled();
    expect(tabBtn.classList.contains("is-active")).toBe(false);
  });

  it("el volumen inicia deshabilitado y solo se habilita al cargar un archivo", async () => {
    setOutputVolumeMock.mockClear();
    const mockAudio = {
      paused: false,
      currentTime: 0,
      duration: 60,
      play: vi.fn(),
      pause: vi.fn(),
      ontimeupdate: null,
      onloadedmetadata: null,
      onended: null,
    };
    loadAudioFileMock.mockResolvedValue(mockAudio);

    const panel = createPlayerPanel();
    const volumeWrap = panel.querySelector<HTMLElement>(".player-volume")!;
    const volumeSlider = panel.querySelector<HTMLInputElement>(".player-volume-slider")!;
    const muteBtn = panel.querySelector<HTMLButtonElement>(".player-volume-btn")!;

    // Sin archivo cargado: deshabilitado
    expect(volumeWrap.classList.contains("is-disabled")).toBe(true);
    expect(volumeSlider.disabled).toBe(true);
    expect(muteBtn.disabled).toBe(true);

    // Cargar archivo -> se habilita
    const fileInput = panel.querySelector<HTMLInputElement>("input[type='file']")!;
    const file = new File(["audio"], "track.mp3", { type: "audio/mpeg" });
    Object.defineProperty(fileInput, "files", { value: [file] });
    fileInput.dispatchEvent(new Event("change"));

    await vi.waitFor(() => expect(volumeSlider.disabled).toBe(false));
    expect(volumeWrap.classList.contains("is-disabled")).toBe(false);
    expect(muteBtn.disabled).toBe(false);

    volumeSlider.value = "0.4";
    volumeSlider.dispatchEvent(new Event("input"));
    expect(setOutputVolumeMock).toHaveBeenLastCalledWith(0.4);

    // Mute y unmute
    muteBtn.click();
    expect(setOutputVolumeMock).toHaveBeenLastCalledWith(0);

    muteBtn.click();
    expect(setOutputVolumeMock).toHaveBeenLastCalledWith(0.4);
  });

  it("al cambiar de Archivo a Pestaña deshabilita play, progreso y volumen, y los restaura al detener Pestaña", async () => {
    const mockAudio = {
      paused: false,
      currentTime: 45,
      duration: 180,
      play: vi.fn(),
      pause: vi.fn(),
      ontimeupdate: null,
      onloadedmetadata: null,
      onended: null,
    };
    loadAudioFileMock.mockResolvedValue(mockAudio);
    startTabAudioCaptureMock.mockImplementation(async () => {
      isTabCaptureActiveMock.mockReturnValue(true);
    });
    stopTabAudioCaptureMock.mockImplementation(() => {
      isTabCaptureActiveMock.mockReturnValue(false);
    });

    const panel = createPlayerPanel();
    const fileInput = panel.querySelector<HTMLInputElement>("input[type='file']")!;
    const playBtn = panel.querySelector<HTMLButtonElement>(".player-play-btn")!;
    const progress = panel.querySelector<HTMLInputElement>(".player-progress")!;
    const volumeWrap = panel.querySelector<HTMLElement>(".player-volume")!;
    const volumeSlider = panel.querySelector<HTMLInputElement>(".player-volume-slider")!;
    const muteBtn = panel.querySelector<HTMLButtonElement>(".player-volume-btn")!;
    const tabBtn = Array.from(panel.querySelectorAll<HTMLButtonElement>(".player-btn")).find((b) =>
      b.textContent?.includes("Pestaña"),
    )!;

    // Cargar archivo
    const file = new File(["audio"], "cancion.mp3", { type: "audio/mpeg" });
    Object.defineProperty(fileInput, "files", { value: [file] });
    fileInput.dispatchEvent(new Event("change"));
    await vi.waitFor(() => expect(playBtn.disabled).toBe(false));

    // Cambiar a Pestaña -> deshabilita todos los controles de archivo
    tabBtn.click();
    await vi.waitFor(() => expect(tabBtn.classList.contains("is-active")).toBe(true));
    expect(playBtn.disabled).toBe(true);
    expect(progress.disabled).toBe(true);
    expect(muteBtn.disabled).toBe(true);
    expect(volumeSlider.disabled).toBe(true);
    expect(volumeWrap.classList.contains("is-disabled")).toBe(true);

    // Detener Pestaña -> rehabilita controles del archivo cargado
    tabBtn.click();
    expect(playBtn.disabled).toBe(false);
    expect(progress.disabled).toBe(false);
    expect(muteBtn.disabled).toBe(false);
    expect(volumeSlider.disabled).toBe(false);
    expect(volumeWrap.classList.contains("is-disabled")).toBe(false);
  });
});
