import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { cwd } from "node:process";

import { validPresets } from "@voloux/ui/config";

import type { VolouxPreset } from "@voloux/ui/config";

export async function runInitCommand(args: readonly string[]): Promise<number> {
  const presetIndex = args.indexOf("--preset");
  const outIndex = args.indexOf("--out");
  const rawPreset = presetIndex !== -1 ? args[presetIndex + 1] : "liquid-glass";
  const preset: VolouxPreset =
    rawPreset !== undefined && validPresets.some((entry) => entry === rawPreset)
      ? (validPresets.find((entry) => entry === rawPreset) ?? "liquid-glass")
      : "liquid-glass";
  const outPath = resolve(
    cwd(),
    (outIndex !== -1 ? args[outIndex + 1] : undefined) ?? "voloux.config.json",
  );

  const payload = {
    $schema: "https://voloux.dev/schemas/config-v1.json",
    version: "1.0",
    preset,
    palette: { brand: "#2563EB", neutral: "#64748B" },
    typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 16 },
    geometry: { spacingUnit: 4, radiusBase: 10 },
  };
  await writeFile(outPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  return 0;
}
