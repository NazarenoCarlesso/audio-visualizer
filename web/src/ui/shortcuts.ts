export function registerShortcuts(): () => void {
  const handleKeydown = (event: KeyboardEvent) => {
    if (event.key === "F11") {
      event.preventDefault();
      if (document.fullscreenElement) {
        void document.exitFullscreen?.();
      } else {
        void document.documentElement.requestFullscreen?.();
      }
      return;
    }

    if (
      (event.ctrlKey || event.metaKey) &&
      !event.shiftKey &&
      !event.altKey &&
      event.key.toLowerCase() === "i"
    ) {
      event.preventDefault();
      document.body.classList.toggle("ui-hidden");
    }
  };

  window.addEventListener("keydown", handleKeydown);
  return () => window.removeEventListener("keydown", handleKeydown);
}
