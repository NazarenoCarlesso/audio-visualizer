import { beforeEach, describe, expect, it, vi } from "vitest";
import { FFT_BANDS, FREQUENCY, MIN_CROSSOVER_GAP_HZ } from "../../../src/config";
import { chartPanel, drawEqSpectrumChart, refreshEqualizerOverlay } from "../../../src/ui/equalizerChart";

describe("equalizerChart.ts (Gráfico interactivo)", () => {
  beforeEach(() => {
    if (!document.body.contains(chartPanel)) {
      document.body.appendChild(chartPanel);
    }
    FREQUENCY.floorHz = 30;
    FREQUENCY.ceilingHz = 16_000;
    FREQUENCY.crossovers.subBass = 60;
    FREQUENCY.crossovers.bass = 150;
    FREQUENCY.equalizer.subBass = 1;
    refreshEqualizerOverlay();
  });

  it("la cabecera alterna is-collapsed y aria-expanded", () => {
    const header = chartPanel.querySelector<HTMLButtonElement>(".eq-chart-header")!;
    chartPanel.classList.add("is-collapsed");
    header.setAttribute("aria-expanded", "false");

    header.click();
    expect(chartPanel.classList.contains("is-collapsed")).toBe(false);
    expect(header.getAttribute("aria-expanded")).toBe("true");

    header.click();
    expect(chartPanel.classList.contains("is-collapsed")).toBe(true);
    expect(header.getAttribute("aria-expanded")).toBe("false");
  });

  it("arrastrar un punto de ganancia actualiza FREQUENCY.equalizer y clamplea en bordes [0, 8]", () => {
    const plotBox = chartPanel.querySelector<HTMLElement>(".eq-plot-box")!;
    vi.spyOn(plotBox, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 400,
      height: 200,
      right: 400,
      bottom: 200,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    const firstGainHit = chartPanel.querySelector<HTMLButtonElement>(".eq-gain-hit")!;
    firstGainHit.setPointerCapture = vi.fn();
    firstGainHit.hasPointerCapture = vi.fn(() => true);

    // Iniciar drag y mover a la mitad vertical (y = 100 -> 50% -> ganancia 4.0)
    firstGainHit.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, clientY: 100 }));
    firstGainHit.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientY: 100 }));
    expect(FREQUENCY.equalizer.subBass).toBe(4);

    // Caso borde superior: y negativo -> clamplea a 8
    firstGainHit.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientY: -50 }));
    expect(FREQUENCY.equalizer.subBass).toBe(8);

    // Caso borde inferior: y mayor a height -> clamplea a 0
    firstGainHit.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientY: 500 }));
    expect(FREQUENCY.equalizer.subBass).toBe(0);

    firstGainHit.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, clientY: 500 }));
  });

  it("arrastrar una línea divisoria clamplea respetando vecinos (floorHz y bass)", () => {
    const plotBox = chartPanel.querySelector<HTMLElement>(".eq-plot-box")!;
    vi.spyOn(plotBox, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 200,
      right: 1000,
      bottom: 200,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    const firstDividerHit = chartPanel.querySelector<HTMLButtonElement>(".eq-divider-hit")!;
    firstDividerHit.setPointerCapture = vi.fn();
    firstDividerHit.hasPointerCapture = vi.fn(() => true);

    // Arrastrar al extremo izquierdo -> no puede bajar de floorHz + MIN_CROSSOVER_GAP_HZ
    firstDividerHit.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 2, clientX: 0 }));
    firstDividerHit.dispatchEvent(new PointerEvent("pointermove", { pointerId: 2, clientX: -100 }));
    expect(FREQUENCY.crossovers.subBass).toBe(FREQUENCY.floorHz + MIN_CROSSOVER_GAP_HZ);

    // Arrastrar al extremo derecho -> no puede superar bass - MIN_CROSSOVER_GAP_HZ
    firstDividerHit.dispatchEvent(new PointerEvent("pointermove", { pointerId: 2, clientX: 2000 }));
    expect(FREQUENCY.crossovers.subBass).toBe(FREQUENCY.crossovers.bass - MIN_CROSSOVER_GAP_HZ);

    firstDividerHit.dispatchEvent(new PointerEvent("pointerup", { pointerId: 2, clientX: 2000 }));
  });

  it("drawEqSpectrumChart renderiza sin errores con un contexto 2D mockeado", () => {
    const canvas = chartPanel.querySelector<HTMLCanvasElement>(".eq-chart-canvas")!;
    const ctxMock = {
      save: vi.fn(),
      restore: vi.fn(),
      rect: vi.fn(),
      clip: vi.fn(),
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      closePath: vi.fn(),
      stroke: vi.fn(),
      fill: vi.fn(),
      setLineDash: vi.fn(),
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    } as unknown as CanvasRenderingContext2D;

    vi.spyOn(canvas, "getContext").mockReturnValue(ctxMock);
    chartPanel.classList.remove("is-collapsed");

    expect(() => drawEqSpectrumChart(new Float32Array(FFT_BANDS).fill(0.5))).not.toThrow();
    expect(ctxMock.clearRect).toHaveBeenCalled();

    // Branch: spectrum en 0 cubre drawRoundedBar (h <= 0.5)
    // y floorHz=20 / ceilingHz=24000 cubre floorX === 0 y ceilX === w
    FREQUENCY.floorHz = 20;
    FREQUENCY.ceilingHz = 24_000;
    expect(() => drawEqSpectrumChart(new Float32Array(FFT_BANDS).fill(0))).not.toThrow();

    // Branch: panel colapsado no dibuja
    ctxMock.clearRect = vi.fn();
    chartPanel.classList.add("is-collapsed");
    drawEqSpectrumChart(new Float32Array(FFT_BANDS).fill(0.5));
    expect(ctxMock.clearRect).not.toHaveBeenCalled();

    // Branch: getContext("2d") devuelve null
    chartPanel.classList.remove("is-collapsed");
    vi.spyOn(canvas, "getContext").mockReturnValue(null);
    expect(() => drawEqSpectrumChart(new Float32Array(FFT_BANDS).fill(0.5))).not.toThrow();
  });

  it("cubre branches de pointermove sin captura y divisores intermedio y final", () => {
    const plotBox = chartPanel.querySelector<HTMLElement>(".eq-plot-box")!;
    vi.spyOn(plotBox, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 200,
      right: 1000,
      bottom: 200,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    // Sin captura de pointer no modifica valores
    const firstGainHit = chartPanel.querySelector<HTMLButtonElement>(".eq-gain-hit")!;
    firstGainHit.hasPointerCapture = vi.fn(() => false);
    FREQUENCY.equalizer.subBass = 1;
    firstGainHit.dispatchEvent(new PointerEvent("pointermove", { pointerId: 9, clientY: 0 }));
    expect(FREQUENCY.equalizer.subBass).toBe(1);

    const dividers = Array.from(chartPanel.querySelectorAll<HTMLButtonElement>(".eq-divider-hit"));
    dividers[0].hasPointerCapture = vi.fn(() => false);
    dividers[0].dispatchEvent(new PointerEvent("pointermove", { pointerId: 9, clientX: 500 }));
    expect(FREQUENCY.crossovers.subBass).toBe(60);

    // Divisor intermedio (bass, index 1) y último divisor (brilliance, index 6)
    const bassDivider = dividers[1];
    bassDivider.setPointerCapture = vi.fn();
    bassDivider.hasPointerCapture = vi.fn(() => true);
    bassDivider.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 3, clientX: 300 }));
    bassDivider.dispatchEvent(new PointerEvent("pointermove", { pointerId: 3, clientX: 300 }));
    expect(FREQUENCY.crossovers.bass).toBeGreaterThan(FREQUENCY.crossovers.subBass);

    const lastDivider = dividers[dividers.length - 1];
    lastDivider.setPointerCapture = vi.fn();
    lastDivider.hasPointerCapture = vi.fn(() => true);
    lastDivider.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 4, clientX: 9999 }));
    lastDivider.dispatchEvent(new PointerEvent("pointermove", { pointerId: 4, clientX: 9999 }));
    expect(FREQUENCY.crossovers.brilliance).toBe(FREQUENCY.ceilingHz - MIN_CROSSOVER_GAP_HZ);
  });
});
