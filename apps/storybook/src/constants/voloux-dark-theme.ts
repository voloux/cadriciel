import { create } from "storybook/theming/create";

import type { ThemeVars } from "storybook/theming/create";

export const volouxDarkTheme: ThemeVars = create({
  base: "dark",
  brandTitle: "Voloux Design System",
  colorPrimary: "#60A5FA",
  colorSecondary: "#3B82F6",
  appBg: "#0B1120",
  appContentBg: "#0F172A",
  appPreviewBg: "#0B1120",
  appBorderColor: "#1E293B",
  appBorderRadius: 10,
  fontBase: '"Inter", system-ui, -apple-system, sans-serif',
  fontCode: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
  textColor: "#F8FAFC",
  textMutedColor: "#94A3B8",
  barBg: "#0F172A",
  barTextColor: "#94A3B8",
  barSelectedColor: "#60A5FA",
  barHoverColor: "#93C5FD",
  inputBg: "#0F172A",
  inputBorder: "#334155",
  inputTextColor: "#F8FAFC",
  inputBorderRadius: 8,
});
