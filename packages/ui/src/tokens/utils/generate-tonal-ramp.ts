import { ContrastGuard } from "../classes/contrast-guard.js";
import { oklchToSrgbHex } from "./oklch-to-srgb-hex.js";
import { parseColorToOklch } from "./parse-color-to-oklch.js";

import type { OklchColor } from "../types/oklch-color.js";
import type { TonalRamp } from "../types/tonal-ramp.js";

const LIGHT_SURFACE_STEPS: ReadonlyArray<readonly [number, number]> = [
  [0.985, 0.08],
  [0.965, 0.14],
  [0.935, 0.24],
  [0.895, 0.36],
  [0.845, 0.48],
  [0.785, 0.62],
  [0.71, 0.76],
  [0.62, 0.9],
];

const DARK_NEUTRAL_SURFACE_STEPS: ReadonlyArray<readonly [number, number]> = [
  [0.135, 0.12],
  [0.168, 0.18],
  [0.205, 0.28],
  [0.245, 0.4],
  [0.29, 0.52],
  [0.39, 0.64],
  [0.465, 0.78],
  [0.55, 0.9],
];

const DARK_CHROMATIC_SURFACE_STEPS: ReadonlyArray<readonly [number, number]> = [
  [0.14, 0.12],
  [0.175, 0.18],
  [0.245, 0.28],
  [0.29, 0.4],
  [0.34, 0.52],
  [0.39, 0.64],
  [0.465, 0.78],
  [0.55, 0.9],
];

interface SolidCandidate {
  readonly step9: string;
  readonly onSolid: string;
  readonly score: number;
}

function searchSolidDirection(
  seed: OklchColor,
  scaledChroma: number,
  direction: "darken" | "lighten",
  guard: ContrastGuard,
): SolidCandidate | undefined {
  let l = direction === "darken" ? Math.min(seed.l, 0.65) : Math.max(seed.l, 0.52);
  let c = scaledChroma;
  const targetInk = direction === "darken" ? "#ffffff" : "#000000";

  for (let attempt = 0; attempt <= 36; attempt += 1) {
    const step9 = oklchToSrgbHex({ l, c, h: seed.h, alpha: 1 });
    if (guard.passes(targetInk, step9, "text")) {
      const onSolid = guard.selectOnSolidForeground(step9, "text");
      if (guard.passes(onSolid, step9, "text")) {
        const actual = parseColorToOklch(step9);
        const deltaL = Math.abs(actual.l - seed.l);
        const chromaLoss = Math.max(0, scaledChroma - actual.c);
        return { step9, onSolid, score: deltaL + chromaLoss * 0.75 };
      }
    }
    const nextL = direction === "darken" ? Math.max(0.12, l - 0.02) : Math.min(0.95, l + 0.02);
    if (nextL === l) {
      c *= 0.85;
    }
    l = nextL;
  }

  return undefined;
}

function resolveSolidHoverStep(step9Hex: string, onSolidHex: string, guard: ContrastGuard): string {
  const step9Oklch = parseColorToOklch(step9Hex);
  const onSolidOklch = parseColorToOklch(onSolidHex);
  const onSolidIsLight = onSolidOklch.l > 0.5;
  let l = onSolidIsLight
    ? Math.max(0.06, step9Oklch.l - 0.05)
    : Math.min(0.96, step9Oklch.l + 0.05);
  let c = step9Oklch.c;

  for (let attempt = 0; attempt <= 20; attempt += 1) {
    const candidate = oklchToSrgbHex({ l, c, h: step9Oklch.h, alpha: 1 });
    if (guard.passes(onSolidHex, candidate, "text")) {
      return candidate;
    }
    const nextL = onSolidIsLight ? Math.max(0.06, l - 0.03) : Math.min(0.96, l + 0.03);
    if (nextL === l) {
      c *= 0.85;
    }
    l = nextL;
  }

  return step9Hex;
}

function resolveAccessibleSolidStep(
  seed: OklchColor,
  scheme: "light" | "dark",
  scaledChroma: number,
  guard: ContrastGuard,
): { readonly step9: string; readonly step10: string; readonly onSolid: string } {
  const darkened = searchSolidDirection(seed, scaledChroma, "darken", guard);
  const lightened = searchSolidDirection(seed, scaledChroma, "lighten", guard);

  let best: SolidCandidate | undefined;
  if (darkened !== undefined && lightened !== undefined) {
    best = darkened.score <= lightened.score ? darkened : lightened;
  } else {
    best = darkened ?? lightened;
  }

  if (best !== undefined) {
    return {
      step9: best.step9,
      step10: resolveSolidHoverStep(best.step9, best.onSolid, guard),
      onSolid: best.onSolid,
    };
  }

  const fallbackStep9 = oklchToSrgbHex({
    l: scheme === "light" ? 0.2 : 0.9,
    c: scaledChroma * 0.4,
    h: seed.h,
    alpha: 1,
  });
  const fallbackOnSolid = guard.selectOnSolidForeground(fallbackStep9, "text");
  return {
    step9: fallbackStep9,
    step10: resolveSolidHoverStep(fallbackStep9, fallbackOnSolid, guard),
    onSolid: fallbackOnSolid,
  };
}

function resolveAccessibleTextStep(
  hue: number,
  startL: number,
  startC: number,
  backgroundHex: string,
  scheme: "light" | "dark",
  guard: ContrastGuard,
): string {
  let l = startL;
  let c = startC;
  for (let attempt = 0; attempt <= 24; attempt += 1) {
    const candidate = oklchToSrgbHex({ l, c, h: hue, alpha: 1 });
    if (guard.passes(candidate, backgroundHex, "text")) {
      return candidate;
    }
    const nextL = scheme === "light" ? Math.max(0.08, l - 0.025) : Math.min(0.96, l + 0.025);
    if (nextL === l) {
      c *= 0.85;
    }
    l = nextL;
  }
  return guard.ensureAccessibleForeground(
    backgroundHex,
    { l: startL, c: startC, h: hue, alpha: 1 },
    "text",
  );
}

function buildCanvasAnchoredDarkNeutralSteps(
  canvasLightness: number,
): ReadonlyArray<readonly [number, number]> {
  const step1 = Math.max(0.02, canvasLightness - 0.025);
  const step2 = Math.min(0.45, canvasLightness + 0.03);
  const step3 = Math.min(0.5, canvasLightness + 0.065);
  const step4 = Math.min(0.56, canvasLightness + 0.105);
  const step5 = Math.min(0.62, canvasLightness + 0.15);
  const step6 = Math.min(0.75, Math.max(0.39, step5 + 0.08));
  const step7 = Math.min(0.84, Math.max(0.465, step5 + 0.15));
  const step8 = Math.min(0.92, Math.max(0.55, step5 + 0.22));
  return [
    [step1, 0.12],
    [step2, 0.18],
    [step3, 0.28],
    [step4, 0.4],
    [step5, 0.52],
    [step6, 0.64],
    [step7, 0.78],
    [step8, 0.9],
  ];
}

function resolvePreservedSolidStep(
  seed: OklchColor,
  guard: ContrastGuard,
): { readonly step9: string; readonly step10: string; readonly onSolid: string } | undefined {
  const exactHex = oklchToSrgbHex({ l: seed.l, c: seed.c, h: seed.h, alpha: 1 });
  const onSolid = guard.selectOnSolidForeground(exactHex, "text");
  if (!guard.passes(onSolid, exactHex, "text")) {
    return undefined;
  }
  return { step9: exactHex, step10: resolveSolidHoverStep(exactHex, onSolid, guard), onSolid };
}

export function generateTonalRamp(
  seed: OklchColor,
  scheme: "light" | "dark",
  chromaScale: number,
  contrastMode: "standard" | "high" | "apca-strict",
  isNeutral = false,
  options?: {
    readonly canvasLightness?: number | undefined;
    readonly preserveExactSeed?: boolean | undefined;
  },
): TonalRamp {
  const neutralMode = isNeutral || seed.c <= 0.045;
  let surfaceCurve = DARK_CHROMATIC_SURFACE_STEPS;
  if (scheme === "light") {
    surfaceCurve = LIGHT_SURFACE_STEPS;
  } else if (isNeutral && options?.canvasLightness !== undefined) {
    surfaceCurve = buildCanvasAnchoredDarkNeutralSteps(options.canvasLightness);
  } else if (neutralMode) {
    surfaceCurve = DARK_NEUTRAL_SURFACE_STEPS;
  }
  const guard = new ContrastGuard(contrastMode);
  const scaledChroma = Math.min(0.32, seed.c * chromaScale);
  const neutralSurfaceCap = Math.min(0.012, seed.c * chromaScale * 0.35);

  const hexSteps = surfaceCurve.map(([lightness, chromaMult], index) => {
    const rawC = scaledChroma * chromaMult;
    let c = rawC;
    if (neutralMode) {
      c = index < 6 ? Math.min(neutralSurfaceCap, rawC) : Math.min(0.018, rawC);
    }
    return oklchToSrgbHex({ l: lightness, c, h: seed.h, alpha: 1 });
  });

  const step1 = hexSteps[0] ?? "#ffffff";
  const exactHex =
    options?.preserveExactSeed === true
      ? oklchToSrgbHex({ l: seed.l, c: seed.c, h: seed.h, alpha: 1 })
      : undefined;
  const step11BaseL = scheme === "light" ? 0.4 : 0.79;
  const step11BaseC = neutralMode
    ? Math.min(0.018, scaledChroma * (scheme === "light" ? 0.88 : 0.78))
    : scaledChroma * (scheme === "light" ? 0.88 : 0.78);
  const step11 =
    exactHex !== undefined && guard.passes(exactHex, step1, "text")
      ? exactHex
      : resolveAccessibleTextStep(seed.h, step11BaseL, step11BaseC, step1, scheme, guard);

  const step12L = scheme === "light" ? 0.175 : 0.93;
  const step12C = neutralMode
    ? Math.min(0.014, scaledChroma * (scheme === "light" ? 0.55 : 0.25))
    : scaledChroma * (scheme === "light" ? 0.55 : 0.25);
  const step12 = oklchToSrgbHex({ l: step12L, c: step12C, h: seed.h, alpha: 1 });

  const preserved =
    options?.preserveExactSeed === true ? resolvePreservedSolidStep(seed, guard) : undefined;
  const solid = preserved ?? resolveAccessibleSolidStep(seed, scheme, scaledChroma, guard);

  return {
    step1,
    step2: hexSteps[1] ?? "#f8fafc",
    step3: hexSteps[2] ?? "#f1f5f9",
    step4: hexSteps[3] ?? "#e2e8f0",
    step5: hexSteps[4] ?? "#cbd5e1",
    step6: hexSteps[5] ?? "#94a3b8",
    step7: hexSteps[6] ?? "#64748b",
    step8: hexSteps[7] ?? "#475569",
    step9: solid.step9,
    step10: solid.step10,
    step11,
    step12,
    onSolid: solid.onSolid,
  };
}
