import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { cwd } from "node:process";

import { validateConfig } from "@voloux/ui/config";
import { auditTokenContrast, compileTokens } from "@voloux/ui/tokens";

export async function runAuditContrastCommand(args: readonly string[]): Promise<number> {
  const target = resolve(cwd(), args[0] ?? "voloux.config.json");
  const raw = await readFile(target, "utf8");
  const parsed: unknown = JSON.parse(raw);
  const validation = validateConfig(parsed);
  if (!validation.ok) {
    for (const issue of validation.issues) {
      console.error(`${issue.path}: ${issue.message}`);
    }
    return 1;
  }

  const tokens = compileTokens(validation.config);
  const entries = auditTokenContrast(tokens);
  const failed = entries.filter((entry) => !entry.passed);
  if (failed.length > 0) {
    for (const entry of failed) {
      console.error(
        `FAIL ${entry.scheme} ${entry.pair}: WCAG=${entry.wcagRatio}, APCA=${entry.apcaLc}`,
      );
    }
    return 1;
  }
  return 0;
}
