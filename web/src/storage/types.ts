export type UserPresetKind = "sphere" | "equalizer" | "background";

export interface UserDataPreset {
  id: string;
  label: string;
  data: Record<string, unknown>;
}

export interface UserBackgroundPreset {
  id: string;
  label: string;
  file: string;
}

export interface UserPresetsBundle {
  sphere: UserDataPreset[];
  equalizer: UserDataPreset[];
  background: UserBackgroundPreset[];
}

export interface UserPresetRepository {
  list(): Promise<UserPresetsBundle>;
  saveDataPreset(
    kind: "sphere" | "equalizer",
    name: string,
    data: Record<string, unknown>,
  ): Promise<UserDataPreset>;
  saveBackground(name: string, file: File): Promise<UserBackgroundPreset>;
  remove(kind: UserPresetKind, id: string): Promise<void>;
}

export function sanitizePresetId(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]+/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "custom";
}

export const emptyUserPresetsBundle = (): UserPresetsBundle => ({
  sphere: [],
  equalizer: [],
  background: [],
});
