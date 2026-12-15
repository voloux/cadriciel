import { ContrastGuard } from "../classes/contrast-guard.js";
import { oklchToSrgbHex } from "./oklch-to-srgb-hex.js";

import type { OklchColor } from "../types/oklch-color.js";
import type { TonalRamp } from "../types/tonal-ramp.js";

const LIGHT_STEPS: ReadonlyArray<readonly [number, number]> = [
  [0.985, 0.08],
  [0.965, 0.14],
  [0.935, 0.24],
  [0.895, 0.36],
  [0.845, 0.48],
  [0.785, 0.62],
  [0.71, 0.76],
  [0.62, 0.9],
  [0.54, 1],
  [0.48, 0.98],
  [0.4, 0.88],
  [0.24, 0.55],
];

const DARK_STEPS: ReadonlyArray<readonly [number, number]> = [
  [0.14, 0.12],
  [0.175, 0.18],
  [0.22, 0.28],
  [0.27, 0.4],
  [0.325, 0.52],
  [0.39, 0.64],
  [0.465, 0.78],
  [0.55, 0.9],
  [0.62, 1],
  [0.68, 0.96],
  [0.79, 0.78],
  [0.93, 0.25],
];

function resolveAccessibleSolidStep(
  seed: OklchColor,
  scheme: "light" | "dark",
  scaledChroma: number,
  guard: ContrastGuard,
): { readonly step9: string; readonly onSolid: string } {
  const thresholds = guard.getThresholds("text");
  const requireBoth = guard.contrastMode === "apca-strict";
  let l =
    scheme === "light"
      ? Math.max(0.32, Math.min(0.62, seed.l))
      : Math.max(0.56, Math.min(0.84, seed.l));
  let c = scaledChroma;

  for (let attempt = 0; attempt <= 24; attempt += 1) {
    const step9 = oklchToSrgbHex({ l, c, h: seed.h, alpha: 1 });
    const onSolid = guard.ensureAccessibleForeground(step9, undefined, "text");
    const wcag = guard.computeWcagRatio(onSolid, step9);
    const apca = guard.computeApcaLc(onSolid, step9);
    const passed = requireBoth
      ? wcag >= thresholds.minWcag && apca >= thresholds.minApca
      : wcag >= thresholds.minWcag || apca >= thresholds.minApca;
    if (passed) {
      return { step9, onSolid };
    }
    const nextL = scheme === "light" ? Math.max(0.18, l - 0.03) : Math.min(0.94, l + 0.03);
    if (nextL === l) {
      c *= 0.85;
    }
    l = nextL;
  }

  const fallbackStep9 = oklchToSrgbHex({
    l: scheme === "light" ? 0.24 : 0.88,
    c: scaledChroma * 0.5,
    h: seed.h,
    alpha: 1,
  });
  return {
    step9: fallbackStep9,
    onSolid: guard.ensureAccessibleForeground(fallbackStep9, undefined, "text"),
  };
}

export function generateTonalRamp(
  seed: OklchColor,
  scheme: "light" | "dark",
  chromaScale: number,
  contrastMode: "standard" | "high" | "apca-strict",
): TonalRamp {
  const curve = scheme === "light" ? LIGHT_STEPS : DARK_STEPS;
  const guard = new ContrastGuard(contrastMode);
  const scaledChroma = Math.min(0.32, seed.c * chromaScale);

  const hexSteps = curve.map(([lightness, chromaMult]) =>
    oklchToSrgbHex({ l: lightness, c: scaledChroma * chromaMult, h: seed.h, alpha: 1 }),
  );

  const solid = resolveAccessibleSolidStep(seed, scheme, scaledChroma, guard);

  return {
    step1: hexSteps[0] ?? "#ffffff",
    step2: hexSteps[1] ?? "#f8fafc",
    step3: hexSteps[2] ?? "#f1f5f9",
    step4: hexSteps[3] ?? "#e2e8f0",
    step5: hexSteps[4] ?? "#cbd5e1",
    step6: hexSteps[5] ?? "#94a3b8",
    step7: hexSteps[6] ?? "#64748b",
    step8: hexSteps[7] ?? "#475569",
    step9: solid.step9,
    step10: hexSteps[9] ?? "#1d4ed8",
    step11: hexSteps[10] ?? "#1e40af",
    step12: hexSteps[11] ?? "#0f172a",
    onSolid: solid.onSolid,
  };
}
