import { t } from "../i18n";

export interface AppLoader {
  element: HTMLDivElement;
  hide: () => void;
}

export function mountAppLoader(): AppLoader {
  const element = document.createElement("div");
  element.className = "app-loader";
  element.setAttribute("role", "status");
  element.setAttribute("aria-live", "polite");
  element.innerHTML = `<div class="app-loader-spinner" aria-hidden="true"></div><span class="app-loader-text">${t().app.loading}</span>`;

  document.body.appendChild(element);

  const hide = () => {
    element.classList.add("is-hidden");
    element.addEventListener("transitionend", () => element.remove(), { once: true });
  };

  return { element, hide };
}
