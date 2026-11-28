import { AudioSource } from "./types";
import { webAudioSource } from "./webAudioSource";
import { isWebDemoMode, wsAudioSource } from "./wsAudioSource";

export type { AudioSource };
export { webAudioSource, wsAudioSource };

export const createAudioSource = (): AudioSource =>
  isWebDemoMode() ? webAudioSource : wsAudioSource;
