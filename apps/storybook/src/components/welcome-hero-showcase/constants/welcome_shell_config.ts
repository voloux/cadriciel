import type { VolouxConfig } from "@voloux/ui/config";

export const welcomeShellConfig: VolouxConfig = {
  $schema: "https://voloux.dev/schemas/config-v1.json",
  version: "1.0",
  preset: "elevated",
  palette: { brand: "#2563EB", neutral: "#64748B" },
  typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 15 },
  geometry: { spacingUnit: 4, radiusBase: 12 },
  color: { scheme: "light", contrast: "standard" },
};
