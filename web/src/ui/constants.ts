import { NYQUIST_HZ } from "../config";

export const MIN_HZ = 20;
export const MAX_HZ = NYQUIST_HZ;
export const LOG_MIN = Math.log(MIN_HZ);
export const LOG_RANGE = Math.log(MAX_HZ) - LOG_MIN;

export const BAND_FILLS = [
  "rgba(120,200,255,.08)",
  "rgba(130,230,225,.06)",
  "rgba(180,240,255,.08)",
  "rgba(150,185,255,.06)",
  "rgba(210,225,255,.08)",
  "rgba(140,210,245,.06)",
  "rgba(170,230,255,.08)",
  "rgba(190,210,255,.06)",
];

export const TICKS: ReadonlyArray<readonly [number, string]> = [
  [31, "31"],
  [63, "63"],
  [125, "125"],
  [250, "250"],
  [500, "500"],
  [1_000, "1k"],
  [2_000, "2k"],
  [4_000, "4k"],
  [8_000, "8k"],
  [16_000, "16k"],
];

export const CHEVRON_DOWN_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg>`;
export const CHEVRON_UP_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"></path></svg>`;

export const PLAY_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`;
export const PAUSE_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`;
export const VOLUME_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>`;
export const MUTE_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;
export const UPLOAD_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>`;
export const TAB_AUDIO_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>`;

export const COMPACT_VIEWPORT_MAX_WIDTH = 1024;

export function collapseOtherPanelsOnCompact(activePanel: HTMLElement): void {
  if (window.innerWidth > COMPACT_VIEWPORT_MAX_WIDTH) return;
  const selectors = [".eq-chart-panel", ".settings-panel", ".presets-panel"];
  for (const selector of selectors) {
    const el = document.querySelector<HTMLElement>(selector);
    if (el && el !== activePanel && !el.classList.contains("is-collapsed")) {
      el.classList.add("is-collapsed");
      el.querySelector<HTMLElement>("[aria-expanded]")?.setAttribute("aria-expanded", "false");
    }
  }
}
