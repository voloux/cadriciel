import { ContrastGuard } from "../classes/contrast-guard.js";

import type { CompiledTokenSet } from "../types/compiled-token-set.js";
import type { ContrastAuditEntry } from "../types/contrast-audit-entry.js";
import type { SchemeTokenSet } from "../types/scheme-token-set.js";
import type { SemanticTone } from "../types/semantic-tone.js";

const TONES: readonly SemanticTone[] = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
];

function auditScheme(schemeTokens: SchemeTokenSet, guard: ContrastGuard): ContrastAuditEntry[] {
  const entries: ContrastAuditEntry[] = [];
  const check = (pair: string, fg: string, bg: string): void => {
    const wcagRatio = guard.computeWcagRatio(fg, bg);
    const apcaLc = guard.computeApcaLc(fg, bg);
    const passed = guard.passes(fg, bg, "text");
    entries.push({
      pair,
      scheme: schemeTokens.scheme,
      foreground: fg,
      background: bg,
      wcagRatio,
      apcaLc,
      passed,
    });
  };

  check("foreground/canvas", schemeTokens.foreground, schemeTokens.canvas);
  check("foregroundMuted/canvas", schemeTokens.foregroundMuted, schemeTokens.canvas);
  for (const tone of TONES) {
    const ramp = schemeTokens.ramps[tone];
    check(`${tone}.onSolid/${tone}.step9`, ramp.onSolid, ramp.step9);
    check(`${tone}.onSolid/${tone}.step10`, ramp.onSolid, ramp.step10);
  }
  return entries;
}

export function auditTokenContrast(tokens: CompiledTokenSet): readonly ContrastAuditEntry[] {
  const guard = new ContrastGuard(tokens.config.color.contrast);
  return [...auditScheme(tokens.light, guard), ...auditScheme(tokens.dark, guard)];
}
