const CODE_ICON_SVG = `<svg class="dev-badge-code" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>`;

export function mountDevBadge(
  appEnv: string | undefined = import.meta.env.VITE_APP_ENV,
  version: string = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "0.0.0",
): HTMLDivElement | null {
  if (appEnv?.trim().toLowerCase() !== "dev") {
    return null;
  }

  const badge = document.createElement("div");
  badge.className = "dev-badge";
  badge.setAttribute("aria-label", `Development build v${version} — Nazareno Carlesso`);
  badge.innerHTML = `<span class="dev-badge-dot" aria-hidden="true"></span><span class="dev-badge-version">DEV · v${version}</span><span class="dev-badge-sep" aria-hidden="true">·</span>${CODE_ICON_SVG}<span class="dev-badge-author">Nazareno Carlesso</span>`;
  document.body.appendChild(badge);
  return badge;
}
