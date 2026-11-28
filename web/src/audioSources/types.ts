export interface AudioSource {
  start(): void;
  update(deltaSeconds: number): void;
  stop(): void;
}
