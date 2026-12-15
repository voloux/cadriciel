import react from "@vitejs/plugin-react";

import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  stories: ["../src/stories/**/*.mdx", "../src/stories/**/*.stories.tsx"],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y"],
  framework: { name: "@storybook/react-vite", options: {} },
  features: { docgenServer: false },
  // oxlint-disable-next-line typescript/no-deprecated -- Disables builder docgen cleanly under TS 7
  typescript: { reactDocgen: false },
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
