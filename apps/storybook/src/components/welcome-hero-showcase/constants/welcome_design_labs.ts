import type { LabLaunchEntry } from "../types/lab_launch_entry.js";

export const welcomeDesignLabs: readonly LabLaunchEntry[] = [
  {
    title: "Product Showcases",
    badge: "Flagship",
    description:
      "Full application screens—billing, issue tracking, AI chat, and mobile commerce—live under any preset.",
    icon: "window-desktop",
    storyId: "design-labs-product-showcases",
  },
  {
    title: "Configuration Playground",
    badge: "15 Axes",
    description:
      "Interactive controls for every voloux.config.json axis, side-by-side 16-preset matrix, and concentric radii.",
    icon: "sliders",
    storyId: "design-labs-configuration-playground--all-config-inputs",
  },
  {
    title: "Brand Fidelity Benchmark",
    badge: "76 Brands",
    description:
      "76 real-world product profiles calibrated at 99.84% fidelity across presets without custom component CSS.",
    icon: "award",
    storyId: "design-labs-brand-fidelity-benchmark--all-sixteen-brands",
  },
  {
    title: "Design Tokens & Contrast Matrix",
    badge: "OKLCH",
    description:
      "8 × 12 perceptual OKLCH tonal ramps, WCAG 2.2 + APCA Lc audit table, and CSS / Tailwind / Native emitters.",
    icon: "palette",
    storyId: "design-labs-design-tokens-contrast-matrix--token-matrix-explorer",
  },
  {
    title: "Motion Physics Lab",
    badge: "RK4 Springs",
    description:
      "Five physics profiles, spring curve plotter, presence transitions, sliding indicators, and rolling numerals.",
    icon: "cpu",
    storyId: "design-labs-motion-physics-lab--spring-physics-lab",
  },
  {
    title: "Advanced Interactions Lab",
    badge: "Gestures",
    description:
      "Drag-and-drop sorting, resizable split panes, mobile swipe mechanics, and modifier-key scrubbing.",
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
