import type { VolouxConfig } from "@voloux/ui/config";

export const defaultStorybookConfig: VolouxConfig = {
  $schema: "https://voloux.dev/schemas/config-v1.json",
  version: "1.0",
  preset: "elevated",
  palette: { brand: "#2563EB", neutral: "#64748B" },
  typography: {
    fontFamily: { sans: ["Inter", "SF Pro Text", "system-ui", "sans-serif"] },
    baseSize: 16,
  },
  geometry: { spacingUnit: 4, radiusBase: 10 },
  color: { scheme: "light", contrast: "standard" },
};
