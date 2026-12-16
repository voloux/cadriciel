import { resolve } from "node:path";
import { cwd } from "node:process";

import { auditTokenContrast, compileTokens, findAdjustedSeedColors } from "@voloux/ui/tokens";

import { loadConfigFile } from "../utils/load-config-file.js";
import { parseCliArgs } from "../utils/parse-cli-args.js";

export async function runAuditContrastCommand(args: readonly string[]): Promise<number> {
  const { positionals } = parseCliArgs(args, []);
  const config = await loadConfigFile(resolve(cwd(), positionals[0] ?? "voloux.config.json"));
  if (config === null) {
    return 1;
  }

  const tokens = compileTokens(config);
  const entries = auditTokenContrast(tokens);
  const failed = entries.filter((entry) => !entry.passed);
  for (const entry of failed) {
    console.error(
      `FAIL ${entry.scheme} ${entry.pair}: WCAG=${entry.wcagRatio}, APCA=${entry.apcaLc}`,
    );
  }

  // Not a failure: the rendered colors are accessible. But a brand color that renders differently
  // from the configured hex is exactly what a brand-matching config needs to know about.
  for (const adjustment of findAdjustedSeedColors(tokens)) {
    const hint =
      adjustment.contrast === "standard"
        ? "Choose a seed with more contrast against black or white to keep it exact."
        : 'Set color.contrast to "standard" to keep it exact if it passes there.';
    console.warn(
      `NOTE ${adjustment.scheme} ${adjustment.tone}: configured ${adjustment.requested} renders as ${adjustment.resolved}, because no readable foreground exists on it under color.contrast "${adjustment.contrast}". ${hint}`,
    );
  }
  return failed.length > 0 ? 1 : 0;
}
