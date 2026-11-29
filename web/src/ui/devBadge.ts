export function mountDevBadge(
  appEnv: string | undefined = import.meta.env.VITE_APP_ENV,
  version: string = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "0.0.0",
): HTMLDivElement | null {
  if (appEnv?.trim().toLowerCase() !== "dev") {
    return null;
  }

  const badge = document.createElement("div");
  badge.className = "dev-badge";
  badge.setAttribute("aria-label", `Development build v${version}`);
  badge.textContent = `DEV · v${version}`;
  document.body.appendChild(badge);
  return badge;
}
