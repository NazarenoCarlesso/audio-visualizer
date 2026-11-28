import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FFT_BANDS, FFT_SIZE, SAMPLE_RATE } from "../../../src/config";
import {
  isTabCaptureActive,
  mapDbFrequencyDataToBands,
  resetWebAudioForTests,
  startTabAudioCapture,
  stopTabAudioCapture,
  TARGET_RMS,
  WebAutoGain,
} from "../../../src/audioSources/webAudioSource";

const sampleRms = (samples: Float32Array, gain: number) => {
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const scaled = samples[i] * gain;
    sum += scaled * scaled;
  }
  return Math.sqrt(sum / samples.length);
};

describe("webAudio.ts (equivalencia con Rust)", () => {
  beforeEach(() => {
    resetWebAudioForTests();
  });

  afterEach(() => {
    resetWebAudioForTests();
    vi.restoreAllMocks();
  });

  it("WebAutoGain converge al mismo TARGET_RMS (0.08) para señales con distinta amplitud, igual que Rust", () => {
    const quietGain = new WebAutoGain();
    const loudGain = new WebAutoGain();
    const frameDuration = FFT_SIZE / SAMPLE_RATE;

    const quietFrame = new Float32Array(FFT_SIZE);
    const loudFrame = new Float32Array(FFT_SIZE);
    for (let i = 0; i < FFT_SIZE; i += 1) {
      const s = 0.01 * Math.sin((2 * Math.PI * 1000 * i) / SAMPLE_RATE);
      quietFrame[i] = s;
      loudFrame[i] = s * 10;
    }

    for (let frame = 0; frame < 700; frame += 1) {
      quietGain.update(quietFrame, frameDuration);
      loudGain.update(loudFrame, frameDuration);
    }

    const quietRms = sampleRms(quietFrame, quietGain.gain);
    const loudRms = sampleRms(loudFrame, loudGain.gain);

    expect(Math.abs(quietRms - loudRms)).toBeLessThan(0.005);
    expect(Math.abs(quietRms - TARGET_RMS)).toBeLessThan(0.01);
    expect(Math.abs(loudRms - TARGET_RMS)).toBeLessThan(0.01);
  });

  it("WebAutoGain silencia por debajo del umbral de silencio y resetea la ganancia hacia 1.0", () => {
    const autoGain = new WebAutoGain();
    autoGain.gain = 10;
    const silence = new Float32Array(FFT_SIZE).fill(0.0001);

    for (let i = 0; i < 100; i += 1) {
      expect(autoGain.update(silence, FFT_SIZE / SAMPLE_RATE)).toBe(false);
    }
    expect(autoGain.gain).toBeCloseTo(1.0, 1);
  });

  it("mapDbFrequencyDataToBands aplica el escalado lineal calibrado para igualar a Rust", () => {
    const dbBins = new Float32Array(FFT_SIZE / 2 + 1).fill(-Infinity);
    const normalizedLinear = 20.0 / FFT_SIZE;
    dbBins[128] = 20 * Math.log10(normalizedLinear);

    const bands = mapDbFrequencyDataToBands(dbBins, 1.0);
    const expectedLevel = (20.0 * 8.0) / FFT_SIZE;

    expect(bands).toHaveLength(FFT_BANDS);
    expect(Array.from(bands).some((level) => Math.abs(level - expectedLevel) < 1e-5)).toBe(true);
  });

  it("startTabAudioCapture falla si getDisplayMedia no está disponible o si no se comparte audio", async () => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: {},
      configurable: true,
    });
    await expect(startTabAudioCapture()).rejects.toThrow("no soporta captura");

    const stopVideo = vi.fn();
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getDisplayMedia: vi.fn().mockResolvedValue({
          getVideoTracks: () => [{ stop: stopVideo }],
          getAudioTracks: () => [],
          getTracks: () => [{ stop: stopVideo }],
        }),
      },
      configurable: true,
    });

    await expect(startTabAudioCapture()).rejects.toThrow("No se compartió audio");
    expect(stopVideo).toHaveBeenCalled();
    expect(isTabCaptureActive()).toBe(false);
  });

  it("startTabAudioCapture conecta el audio de la pestaña, descarta video y limpia al terminar", async () => {
    const stopVideo = vi.fn();
    const stopAudio = vi.fn();
    let endedHandler: (() => void) | null = null;

    const audioTrack = {
      stop: stopAudio,
      addEventListener: vi.fn((event: string, cb: () => void) => {
        if (event === "ended") endedHandler = cb;
      }),
    };

    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getDisplayMedia: vi.fn().mockResolvedValue({
          getVideoTracks: () => [{ stop: stopVideo }],
          getAudioTracks: () => [audioTrack],
          getTracks: () => [audioTrack],
        }),
      },
      configurable: true,
    });

    vi.stubGlobal(
      "AudioContext",
      class MockAudioContext {
        state = "running";
        destination = {};
        resume = vi.fn();
        createAnalyser = vi.fn(() => ({
          fftSize: 2048,
          smoothingTimeConstant: 0.0,
          frequencyBinCount: 1024,
          getFloatFrequencyData: vi.fn(),
          getFloatTimeDomainData: vi.fn(),
          connect: vi.fn(),
        }));
        createMediaStreamSource = vi.fn(() => ({
          connect: vi.fn(),
          disconnect: vi.fn(),
        }));
      },
    );

    const onEnded = vi.fn();
    await startTabAudioCapture(onEnded);
    expect(stopVideo).toHaveBeenCalled();
    expect(isTabCaptureActive()).toBe(true);

    endedHandler!();
    expect(isTabCaptureActive()).toBe(false);
    expect(onEnded).toHaveBeenCalledTimes(1);

    stopTabAudioCapture();
    expect(stopAudio).toHaveBeenCalled();
  });
});
