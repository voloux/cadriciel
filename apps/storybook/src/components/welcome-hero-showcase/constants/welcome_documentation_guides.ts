import type { DocumentationGuideEntry } from "../types/documentation_guide_entry.js";

export const welcomeDocumentationGuides: readonly DocumentationGuideEntry[] = [
  {
    title: "Using the Library",
    badge: "Guide",
    description:
      "Installation, React Web/SSR, React Native, and Electron setup, provider scoping, composition, icons, i18n, and testing harnesses.",
    icon: "book",
    storyId: "getting-started-using-the-library--docs",
  },
  {
    title: "Foundations & Tokens",
    badge: "Voloux Uniform",
    description:
      "Light and Dark semantic color tokens, 8 × 12 OKLCH tonal ramps, typography scale, spacing grid, control heights, radii, and elevation.",
    icon: "layers",
    storyId: "getting-started-foundations-tokens--docs",
  },
  {
    title: "Configuration Reference",
    badge: "Schema v1.0",
    description:
      "Complete voloux.config.json specification across all 15 axes, precedence and merge rules, production recipes, and voloux-ui CLI commands.",
    icon: "file-code",
    storyId: "getting-started-configuration-reference--docs",
  },
  {
    title: "Architecture & Presets",
    badge: "16 Presets",
    description:
      "Three-layer decoupled architecture, complete 16-preset specification matrix, Top Layer overlays, and concentric radius geometry.",
    icon: "diagram-3",
    storyId: "getting-started-architecture-presets--docs",
  },
  {
    title: "Accessibility & Standards",
    badge: "WCAG 2.2 + APCA",
    description:
      "Automated ContrastGuard enforcement, roving tabindex, modal focus scopes, ARIA-to-Native mapping, OS media preferences, and RTL safety.",
    icon: "shield-check",
    storyId: "getting-started-accessibility-standards--docs",
  },
];
