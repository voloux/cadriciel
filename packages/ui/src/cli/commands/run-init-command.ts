import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { cwd } from "node:process";

import { validPresets } from "@voloux/ui/config";

import { parseCliArgs } from "../utils/parse-cli-args.js";

function isAlreadyExistsError(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "EEXIST";
}

export async function runInitCommand(args: readonly string[]): Promise<number> {
  const { values, switches } = parseCliArgs(args, ["--preset", "--out"]);
  const requestedPreset = values.get("--preset") ?? "liquid-glass";
  const preset = validPresets.find((entry) => entry === requestedPreset);
  if (preset === undefined) {
    console.error(
      `Unknown preset "${requestedPreset}". Expected one of: ${validPresets.join(", ")}.`,
    );
    return 1;
  }
  const outPath = resolve(cwd(), values.get("--out") ?? "voloux.config.json");

  const payload = {
    $schema: "https://voloux.dev/schemas/config-v1.json",
    version: "1.0",
    preset,
    palette: { brand: "#2563EB", neutral: "#64748B" },
    typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 16 },
    geometry: { spacingUnit: 4, radiusBase: 10 },
  };
  try {
    // "wx" fails instead of silently replacing a configuration that already exists.
    await writeFile(outPath, `${JSON.stringify(payload, null, 2)}\n`, {
      encoding: "utf8",
      flag: switches.has("--force") ? "w" : "wx",
    });
  } catch (error) {
    if (isAlreadyExistsError(error)) {
      console.error(`${outPath} already exists. Pass --force to overwrite it.`);
      return 1;
    }
    throw error;
  }
  return 0;
}
