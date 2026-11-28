import { FFT_BANDS, FFT_SIZE } from "../config";
import { createPlayerPanel } from "../ui/playerPanel";
import { AudioSource } from "./types";
import { clearBands, setBands } from "./wsAudioSource";

// Constantes equivalentes al backend Rust (src/main.rs)
export const TARGET_RMS = 0.08;
export const SILENCE_THRESHOLD_RMS = 0.0005;
export const MIN_AUTO_GAIN = 0.25;
export const MAX_AUTO_GAIN = 32.0;
const GAIN_UP_TIME_SECONDS = 5.0;
const GAIN_DOWN_TIME_SECONDS = 5.0;
const SILENCE_RESET_TIME_SECONDS = 0.25;
// AnalyserNode (Blackman) devuelve ~2x la magnitud de realfft+Hann; 8.0 equivale al 16.0 de Rust.
const FFT_LEVEL_SCALE = 8.0;

export class WebAutoGain {
  gain = 1.0;

  update(samples: Float32Array, frameDurationSeconds: number): boolean {
    if (samples.length === 0) return false;

    let sumSquares = 0;
    for (let i = 0; i < samples.length; i += 1) {
      sumSquares += samples[i] * samples[i];
    }
    const rms = Math.sqrt(sumSquares / samples.length);

    if (rms < SILENCE_THRESHOLD_RMS) {
      const smoothing = 1 - Math.exp(-frameDurationSeconds / SILENCE_RESET_TIME_SECONDS);
      this.gain += (1.0 - this.gain) * smoothing;
      return false;
    }

    const targetGain = Math.min(MAX_AUTO_GAIN, Math.max(MIN_AUTO_GAIN, TARGET_RMS / rms));
    const timeConstant = targetGain < this.gain ? GAIN_DOWN_TIME_SECONDS : GAIN_UP_TIME_SECONDS;
    const smoothing = 1 - Math.exp(-frameDurationSeconds / timeConstant);
    this.gain += (targetGain - this.gain) * smoothing;
    return true;
  }
}

let audioContext: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let dbFrequencyData: Float32Array<ArrayBuffer> | null = null;
let timeDomainData: Float32Array<ArrayBuffer> | null = null;
const autoGain = new WebAutoGain();

let audioElement: HTMLAudioElement | null = null;
let mediaElementSource: MediaElementAudioSourceNode | null = null;
let outputGain: GainNode | null = null;
let currentOutputVolume = 1.0;
let currentObjectUrl: string | null = null;

let captureStream: MediaStream | null = null;
let captureSource: MediaStreamAudioSourceNode | null = null;

const outputBands = new Float32Array(FFT_BANDS);

const ensureAudioContext = async () => {
  if (!audioContext) {
    audioContext = new AudioContext();
    analyser = audioContext.createAnalyser();
    analyser.fftSize = FFT_SIZE;
    analyser.smoothingTimeConstant = 0.0;
    dbFrequencyData = new Float32Array(new ArrayBuffer(analyser.frequencyBinCount * 4));
    timeDomainData = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
  }
  if (audioContext.state === "suspended") {
    await audioContext.resume();
  }
  return { audioContext, analyser: analyser! };
};

// Convierte dB de AnalyserNode (normalizados por FFT_SIZE) a magnitud lineal
// equivalente a `spectrum_to_bands` en Rust: clamp(peak * gain * 16.0, 0, 1).
export const mapDbFrequencyDataToBands = (
  dbBins: Float32Array,
  gain = 1.0,
  target = new Float32Array(FFT_BANDS),
): Float32Array => {
  const maxBin = Math.max(1, dbBins.length - 1);
  for (let band = 0; band < FFT_BANDS; band += 1) {
    const start = Math.max(1, Math.min(maxBin, Math.floor(maxBin ** (band / FFT_BANDS))));
    const end = Math.max(
      start + 1,
      Math.min(maxBin + 1, Math.ceil(maxBin ** ((band + 1) / FFT_BANDS))),
    );
    let peak = 0;
    for (let i = start; i < end; i += 1) {
      const db = dbBins[i];
      if (Number.isFinite(db)) {
        const linear = 10 ** (db / 20);
        if (linear > peak) peak = linear;
      }
    }
    target[band] = Math.min(1, Math.max(0, peak * gain * FFT_LEVEL_SCALE));
  }
  return target;
};

export const updateWebAudioBands = (deltaSeconds = 1 / 60) => {
  if (!analyser || !dbFrequencyData || !timeDomainData) return;
  const isPlayingFile = audioElement !== null && !audioElement.paused;
  const isCapturing = captureStream !== null;
  if (!isPlayingFile && !isCapturing) {
    clearBands();
    return;
  }

  analyser.getFloatTimeDomainData(timeDomainData);
  const hasSignal = autoGain.update(timeDomainData, Math.max(0.001, deltaSeconds));
  if (!hasSignal) {
    clearBands();
    return;
  }

  analyser.getFloatFrequencyData(dbFrequencyData);
  mapDbFrequencyDataToBands(dbFrequencyData, autoGain.gain, outputBands);
  setBands(outputBands);
};

export const stopTabAudioCapture = () => {
  if (captureSource) {
    captureSource.disconnect();
    captureSource = null;
  }
  if (captureStream) {
    captureStream.getTracks().forEach((track) => track.stop());
    captureStream = null;
  }
  if (!audioElement || audioElement.paused) {
    clearBands();
  }
};

export const loadAudioFile = async (file: File): Promise<HTMLAudioElement> => {
  stopTabAudioCapture();
  const { audioContext: ctx, analyser: node } = await ensureAudioContext();

  if (!audioElement) {
    audioElement = new Audio();
    audioElement.crossOrigin = "anonymous";
    mediaElementSource = ctx.createMediaElementSource(audioElement);
    outputGain = ctx.createGain();
    outputGain.gain.value = currentOutputVolume;
    // Conectar en paralelo: analyser nunca va a destination para evitar audio doble en captura de pestaña.
    mediaElementSource.connect(node);
    mediaElementSource.connect(outputGain);
    outputGain.connect(ctx.destination);
  }

  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl);
  }
  currentObjectUrl = URL.createObjectURL(file);
  audioElement.src = currentObjectUrl;
  await audioElement.play();
  return audioElement;
};

export const startTabAudioCapture = async (onEnded?: () => void): Promise<void> => {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new Error("Tu navegador no soporta captura de audio de pestaña.");
  }

  if (audioElement && !audioElement.paused) {
    audioElement.pause();
  }
  stopTabAudioCapture();

  const stream = await navigator.mediaDevices.getDisplayMedia({
    audio: true,
    video: true,
  });

  // Descartamos el video inmediatamente: solo necesitamos el audio.
  stream.getVideoTracks().forEach((track) => track.stop());

  const audioTracks = stream.getAudioTracks();
  if (audioTracks.length === 0) {
    stream.getTracks().forEach((track) => track.stop());
    throw new Error("No se compartió audio. Marcá 'Compartir audio' al elegir la pestaña.");
  }

  const { audioContext: ctx, analyser: node } = await ensureAudioContext();
  captureStream = stream;
  captureSource = ctx.createMediaStreamSource(stream);
  captureSource.connect(node);

  audioTracks[0].addEventListener("ended", () => {
    stopTabAudioCapture();
    onEnded?.();
  });
};

export const setOutputVolume = (volume: number) => {
  currentOutputVolume = Math.min(1, Math.max(0, volume));
  if (outputGain) {
    outputGain.gain.value = currentOutputVolume;
  }
};

export const isTabCaptureActive = () => captureStream !== null;

export const resetWebAudioForTests = () => {
  stopTabAudioCapture();
  if (audioElement) {
    audioElement.pause();
    audioElement = null;
  }
  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl);
    currentObjectUrl = null;
  }
  mediaElementSource = null;
  outputGain = null;
  currentOutputVolume = 1.0;
  audioContext = null;
  analyser = null;
  dbFrequencyData = null;
  timeDomainData = null;
  autoGain.gain = 1.0;
  clearBands();
};

let playerPanel: HTMLElement | null = null;

export const webAudioSource: AudioSource = {
  start() {
    if (!playerPanel || !document.body.contains(playerPanel)) {
      playerPanel = createPlayerPanel();
      document.body.appendChild(playerPanel);
    }
  },
  update(deltaSeconds: number) {
    updateWebAudioBands(deltaSeconds);
  },
  stop() {
    playerPanel?.remove();
    playerPanel = null;
    clearBands();
  },
};
