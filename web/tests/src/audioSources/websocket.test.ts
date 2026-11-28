import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FFT_BANDS } from "../../../src/config";

type Listener = (event: unknown) => void;

class MockWebSocket {
  static instances: MockWebSocket[] = [];
  url: string;
  closed = false;
  private listeners = new Map<string, Listener[]>();

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  addEventListener(type: string, cb: Listener) {
    const list = this.listeners.get(type) ?? [];
    list.push(cb);
    this.listeners.set(type, list);
  }

  emit(type: string, event: unknown = {}) {
    for (const cb of this.listeners.get(type) ?? []) {
      cb(event);
    }
  }

  close() {
    this.closed = true;
  }
}

describe("websocket.ts", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    MockWebSocket.instances = [];
    vi.stubGlobal("WebSocket", MockWebSocket);
    // Simular entorno Tauri para activar la conexión automática
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
  });

  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("actualiza bands al recibir un array válido de 64 números finitos e ignora mensajes inválidos", async () => {
    const mod = await import("../../../src/audioSources/wsAudioSource");
    expect(MockWebSocket.instances).toHaveLength(1);
    const ws = MockWebSocket.instances[0];
    expect(ws.url).toBe("ws://127.0.0.1:9001");

    const validPayload = Array.from({ length: FFT_BANDS }, (_, i) => i / FFT_BANDS);
    ws.emit("message", { data: JSON.stringify(validPayload) });
    expect(mod.bands[10]).toBeCloseTo(10 / FFT_BANDS, 5);

    // Mensajes inválidos no deben pisar bands
    ws.emit("message", { data: JSON.stringify([1, 2, 3]) });
    ws.emit("message", { data: JSON.stringify({ not: "array" }) });
    ws.emit("message", {
      data: JSON.stringify(Array.from({ length: FFT_BANDS }, () => "bad")),
    });
    expect(mod.bands[10]).toBeCloseTo(10 / FFT_BANDS, 5);
  });

  it("cierra el socket ante error y reconecta automáticamente tras 1000ms al cerrarse", async () => {
    await import("../../../src/audioSources/wsAudioSource");
    expect(MockWebSocket.instances).toHaveLength(1);
    const first = MockWebSocket.instances[0];

    first.emit("error");
    expect(first.closed).toBe(true);

    first.emit("close");
    expect(MockWebSocket.instances).toHaveLength(1);

    vi.advanceTimersByTime(1000);
    expect(MockWebSocket.instances).toHaveLength(2);
  });
});
