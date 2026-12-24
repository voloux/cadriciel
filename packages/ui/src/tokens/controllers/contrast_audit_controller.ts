import { ContrastGuardModel } from "../models/contrast_guard_model.js";

import type { CompiledTokenSet } from "../types/compiled_token_set.js";
import type { ContrastAuditEntry } from "../types/contrast_audit_entry.js";
import type { SchemeTokenSet } from "../types/scheme_token_set.js";
import type { SemanticTone } from "../types/semantic_tone.js";

export class ContrastAuditController {
  static readonly TONES: readonly SemanticTone[] = [
    "neutral",
    "brand",
    "secondary",
    "accent",
    "success",
    "warning",
    "danger",
    "info",
  ];

  readonly #contrastMode: "standard" | "high" | "apca-strict" | undefined;

  constructor(contrastMode?: "standard" | "high" | "apca-strict") {
    this.#contrastMode = contrastMode;
  }

  static audit(
    tokens: CompiledTokenSet,
    contrastMode?: "standard" | "high" | "apca-strict",
  ): readonly ContrastAuditEntry[] {
    return new ContrastAuditController(contrastMode).audit(tokens, contrastMode);
  }

  audit(
    tokens: CompiledTokenSet,
    contrastMode?: "standard" | "high" | "apca-strict",
  ): readonly ContrastAuditEntry[] {
    const mode = contrastMode ?? this.#contrastMode ?? tokens.config.color.contrast;
    const guard = new ContrastGuardModel(mode);
    return [...this.#auditScheme(tokens.light, guard), ...this.#auditScheme(tokens.dark, guard)];
  }

  #auditScheme(schemeTokens: SchemeTokenSet, guard: ContrastGuardModel): ContrastAuditEntry[] {
    const entries: ContrastAuditEntry[] = [];
    const check = (pair: string, fg: string, bg: string, kind: "text" | "ui" = "text"): void => {
      const wcagRatio = guard.computeWcagRatio(fg, bg);
      const apcaLc = guard.computeApcaLc(fg, bg);
      const passed = guard.passes(fg, bg, kind);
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

    // Text is drawn on every one of these fills: page, cards and overlays, and recessed fields.
    const textFills = [
      ["canvas", schemeTokens.canvas],
      ["surface", schemeTokens.surface],
      ["surfaceRecessed", schemeTokens.surfaceRecessed],
    ] as const;
    for (const [fillName, fill] of textFills) {
      check(`foreground/${fillName}`, schemeTokens.foreground, fill, "text");
      check(`foregroundMuted/${fillName}`, schemeTokens.foregroundMuted, fill, "text");
    }
    check("focusRing/canvas", schemeTokens.focusRing, schemeTokens.canvas, "ui");
    for (const tone of ContrastAuditController.TONES) {
      const ramp = schemeTokens.ramps[tone];
      for (const [fillName, fill] of textFills) {
        check(`${tone}.step11/${fillName}`, ramp.step11, fill, "text");
      }
      check(`${tone}.onSolid/${tone}.step9`, ramp.onSolid, ramp.step9, "text");
      check(`${tone}.onSolid/${tone}.step10`, ramp.onSolid, ramp.step10, "text");
    }
    return entries;
  }
}
