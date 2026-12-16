import { create } from "storybook/theming/create";

import type { ThemeVars } from "storybook/theming/create";

export const volouxLightTheme: ThemeVars = create({
  base: "light",
  brandTitle: "Voloux Design System",
  brandUrl: "./",
  brandImage: "./voloux-wordmark-light.svg",
  brandTarget: "_self",
  colorPrimary: "#2563EB",
  colorSecondary: "#2563EB",
  appBg: "#F8FAFC",
  appContentBg: "#FFFFFF",
  appPreviewBg: "#FFFFFF",
  appBorderColor: "#E2E8F0",
  appBorderRadius: 10,
  fontBase: '"Inter", system-ui, -apple-system, sans-serif',
  fontCode: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
  textColor: "#0F172A",
  textMutedColor: "#475569",
  barBg: "#FFFFFF",
  barTextColor: "#475569",
  barSelectedColor: "#2563EB",
  barHoverColor: "#1D4ED8",
  inputBg: "#FFFFFF",
  inputBorder: "#CBD5E1",
  inputTextColor: "#0F172A",
  inputBorderRadius: 8,
});
