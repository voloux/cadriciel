import type { LabLaunchEntry } from "../types/lab_launch_entry.js";

export const welcomeDesignLabs: readonly LabLaunchEntry[] = [
  {
    title: "Configuration Playground",
    badge: "15 Axes",
    description:
      "Interactive controls for every voloux.config.json axis, 16-preset comparison matrix, and concentric radii visualizer.",
    icon: "sliders",
    storyId: "design-labs-configuration-playground--all-config-inputs",
  },
  {
    title: "Design Tokens & Contrast Matrix",
    badge: "OKLCH",
    description:
      "8 × 12 perceptual OKLCH tonal ramps, WCAG 2.2 + APCA Lc audit table, and CSS, Tailwind v4, and React Native emitters.",
    icon: "palette",
    storyId: "design-labs-design-tokens-contrast-matrix--token-matrix-explorer",
  },
  {
    title: "Product Showcases",
    badge: "Reference Apps",
    description:
      "Complete enterprise screens—analytics, AI engineering copilot, and billing—rendered live under any configuration.",
    icon: "window-desktop",
    storyId: "design-labs-product-showcases",
  },
  {
    title: "Motion Physics Lab",
    badge: "RK4 Springs",
    description:
      "Five physics profiles, live spring curve plotter, presence transitions, sliding indicators, and rolling numerals.",
    icon: "cpu",
    storyId: "design-labs-motion-physics-lab--spring-physics-lab",
  },
  {
    title: "Advanced Interactions Lab",
    badge: "Gestures",
    description:
      "Drag-and-drop sorting, resizable split panes, touch swipe mechanics, and modifier-key numeric scrubbing.",
    icon: "hand-index-thumb",
    storyId: "design-labs-advanced-interactions-lab--drag-and-drop-showcase",
  },
  {
    title: "All 126 Components Gallery",
    badge: "Catalog",
    description:
      "Searchable, domain-filterable catalog rendering all 126 components live under your active configuration.",
    icon: "collection",
    storyId: "design-labs-all-126-components-gallery--complete-catalog",
  },
];
