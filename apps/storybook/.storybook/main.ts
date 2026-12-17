import react from "@vitejs/plugin-react";

import type { StorybookConfig } from "@storybook/react-vite";

const STORY_SORT_ORDER = [
  "Getting Started",
  [
    "Welcome",
    "Using the Library",
    "Foundations & Tokens",
    "Configuration Reference",
    "Architecture & Presets",
    "Accessibility & Standards",
  ],
  "Design Labs",
  [
    "Configuration Playground",
    "Design Tokens & Contrast Matrix",
    "Product Showcases",
    "Motion Physics Lab",
    "Advanced Interactions Lab",
    "All 126 Components Gallery",
  ],
  "Components",
  [
    "Layout",
    "Typography",
    "Actions",
    "Forms",
    "Selection",
    "Temporal",
    "Navigation",
    "Overlays",
    "Feedback",
    "Collections",
    "Media",
    "Surfaces",
  ],
];

const config: StorybookConfig & {
  readonly storySorts?: (existing: readonly unknown[]) => readonly unknown[];
} = {
  stories: ["../src/stories/**/*.mdx", "../src/stories/**/*.stories.tsx"],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y"],
  staticDirs: ["../public"],
  framework: { name: "@storybook/react-vite", options: {} },
  features: { docgenServer: false },
  // oxlint-disable-next-line typescript/no-deprecated -- Disables builder docgen cleanly under TS 7
  typescript: { reactDocgen: false },
  storySorts(existing: readonly unknown[] = []): readonly unknown[] {
    return [...existing, { method: "alphabetical", order: STORY_SORT_ORDER }];
  },
  viteFinal(viteConfig) {
    const existingPlugins = viteConfig.plugins ?? [];
    const existingResolve = viteConfig.resolve ?? {};
    const existingBuild = viteConfig.build ?? {};
    return {
      ...viteConfig,
      plugins: [...existingPlugins, react()],
      resolve: { ...existingResolve, conditions: ["browser", "module", "import", "default"] },
      build: { ...existingBuild, chunkSizeWarningLimit: 1500 },
    };
  },
};

export default config;
