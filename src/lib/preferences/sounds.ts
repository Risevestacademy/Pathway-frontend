// Whether Pathway plays sounds (the step-complete chime) on this device.
// On by default; stored per browser, like the analytics choice.
const KEY = "pathway.sounds.v1";

export function getSoundsEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(KEY, enabled ? "on" : "off");
  } catch {
    // Storage blocked: the choice lasts until the page is reloaded.
  }
}
