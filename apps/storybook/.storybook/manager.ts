import { addons } from "storybook/manager-api";
import { create } from "storybook/theming/create";

const volouxTheme = create({
  base: "light",
  brandTitle: "Voloux Design System",
  brandUrl: "./",
  colorPrimary: "#2563EB",
  colorSecondary: "#4F46E5",
  appBg: "#F8FAFC",
  appContentBg: "#FFFFFF",
  appBorderColor: "#E2E8F0",
  appBorderRadius: 10,
  fontBase: '"Inter", system-ui, -apple-system, sans-serif',
  fontCode: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
  textColor: "#0F172A",
  textMutedColor: "#475569",
  barTextColor: "#334155",
  barSelectedColor: "#2563EB",
  barHoverColor: "#1D4ED8",
});

addons.setConfig({ theme: volouxTheme, sidebar: { showRoots: true } });
