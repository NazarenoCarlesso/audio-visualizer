import { afterEach, describe, expect, it, vi } from "vitest";
import { mountDevBadge } from "../../../src/ui/devBadge";

describe("mountDevBadge", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    document.body.innerHTML = "";
  });

  it("renders the dev badge with version and author when VITE_APP_ENV is dev", () => {
    const badge = mountDevBadge("dev", "1.2.3");

    expect(badge).not.toBeNull();
    expect(badge?.className).toBe("dev-badge");
    expect(badge?.textContent).toContain("DEV · v1.2.3");
    expect(badge?.textContent).toContain("Nazareno Carlesso");
    expect(badge?.querySelector(".dev-badge-code")).not.toBeNull();
    expect(document.body.contains(badge)).toBe(true);
  });

  it("handles uppercase and whitespace in DEV env value", () => {
    const badge = mountDevBadge("  DEV  ", "0.1.0");

    expect(badge).not.toBeNull();
    expect(badge?.textContent).toContain("DEV · v0.1.0");
  });

  it("does not render anything in prd or when undefined", () => {
    vi.stubEnv("VITE_APP_ENV", "");
    expect(mountDevBadge("prd", "1.0.0")).toBeNull();
    expect(mountDevBadge(undefined, "1.0.0")).toBeNull();
    expect(document.querySelector(".dev-badge")).toBeNull();
  });
});
