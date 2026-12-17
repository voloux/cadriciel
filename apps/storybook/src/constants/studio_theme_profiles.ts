import { welcomeShowcasePresets } from "./welcome_showcase_presets.ts";

import type { StudioThemeProfile } from "../types/studio_theme_profile.js";

export const studioThemeProfiles: readonly StudioThemeProfile[] = welcomeShowcasePresets.map(
  (preset) => ({ id: preset.id, label: preset.label, config: preset.config }),
);
