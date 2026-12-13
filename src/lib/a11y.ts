// Accessibility preferences (high contrast, reduce motion) — on-device.
// Applied via data attributes on the app root and styled in globals.css.

import { createLocalStore } from "./localStore";

export interface Accessibility {
  highContrast: boolean;
  reduceMotion: boolean;
}

export const DEFAULT_A11Y: Accessibility = { highContrast: false, reduceMotion: false };

export const a11yStore = createLocalStore<Accessibility>(
  "lifebridge.a11y.v1",
  DEFAULT_A11Y,
  {
    isValid: (v): v is Accessibility =>
      !!v && typeof v === "object" && typeof (v as Accessibility).highContrast === "boolean" && typeof (v as Accessibility).reduceMotion === "boolean",
  },
);
