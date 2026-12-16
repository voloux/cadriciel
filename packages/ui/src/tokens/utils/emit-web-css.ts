import { emitMotionCssVars } from "./emit-motion-css-vars.js";
import { emitRuntimeCss } from "./emit-runtime-css.js";

import type { CompiledTokenSet } from "../types/compiled-token-set.js";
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

function emitSchemeVars(scheme: SchemeTokenSet): string[] {
  const lines: string[] = [
    `  --vx-canvas: ${scheme.canvas};`,
    `  --vx-surface: ${scheme.surface};`,
    `  --vx-surface-recessed: ${scheme.surfaceRecessed};`,
    `  --vx-fg: ${scheme.foreground};`,
    `  --vx-fg-muted: ${scheme.foregroundMuted};`,
    `  --vx-brand: ${scheme.ramps.brand.step9};`,
    `  --vx-accent: ${scheme.ramps.accent.step9};`,
    `  --vx-border-subtle: ${scheme.borderSubtle};`,
    `  --vx-border-strong: ${scheme.borderStrong};`,
    `  --vx-focus-ring: ${scheme.focusRing};`,
    `  --vx-scrim: ${scheme.scrim};`,
  ];
  for (const tone of TONES) {
    const ramp = scheme.ramps[tone];
    lines.push(
      `  --vx-${tone}-1: ${ramp.step1};`,
      `  --vx-${tone}-2: ${ramp.step2};`,
      `  --vx-${tone}-3: ${ramp.step3};`,
      `  --vx-${tone}-4: ${ramp.step4};`,
      `  --vx-${tone}-5: ${ramp.step5};`,
      `  --vx-${tone}-6: ${ramp.step6};`,
      `  --vx-${tone}-7: ${ramp.step7};`,
      `  --vx-${tone}-8: ${ramp.step8};`,
      `  --vx-${tone}-9: ${ramp.step9};`,
      `  --vx-${tone}-10: ${ramp.step10};`,
      `  --vx-${tone}-11: ${ramp.step11};`,
      `  --vx-${tone}-12: ${ramp.step12};`,
      `  --vx-${tone}-on-solid: ${ramp.onSolid};`,
    );
  }
  return lines;
}

export function emitWebCss(tokens: CompiledTokenSet): string {
  const motionLines = Object.entries(emitMotionCssVars(tokens)).map(
    ([name, value]) => `  ${name}: ${value};`,
  );
  const spacingLines = Object.entries(tokens.spacing).map(
    ([step, value]) => `  --vx-space-${step.replace(".", "-")}: ${value}px;`,
  );
  const radiusLines = Object.entries(tokens.radii).map(
    ([name, value]) => `  --vx-radius-${name}: ${value}px;`,
  );
  const heightLines = Object.entries(tokens.controlHeights).map(
    ([name, value]) => `  --vx-height-${name}: ${value}px;`,
  );
  const zIndexLines = Object.entries(tokens.config.layout.zIndex).map(
    ([name, value]) => `  --vx-z-${name}: ${value};`,
  );
  const runtimeLines = emitRuntimeCss()
    .split("\n")
    .map((line) => `  ${line}`);

  return [
    "@layer voloux {",
    "  :root {",
    `    --vx-font-sans: ${tokens.config.typography.fontFamily.sans.join(", ")};`,
    `    --vx-font-display: ${tokens.config.typography.fontFamily.display.join(", ")};`,
    `    --vx-font-serif: ${tokens.config.typography.fontFamily.serif.join(", ")};`,
    `    --vx-font-mono: ${tokens.config.typography.fontFamily.mono.join(", ")};`,
    `    --vx-font-body: var(--vx-font-${tokens.config.typography.roles.body});`,
    `    --vx-font-heading: var(--vx-font-${tokens.config.typography.roles.heading});`,
    `    --vx-font-ui: var(--vx-font-${tokens.config.typography.roles.ui});`,
    `    --vx-font-base: ${tokens.config.typography.baseSize}px;`,
    `    --vx-max-font-scale: ${tokens.config.typography.maxFontScale};`,
    `    --vx-glass-blur: ${tokens.config.surface.translucency.blur}px;`,
    `    --vx-glass-opacity: ${tokens.config.surface.translucency.opacity};`,
    `    --vx-glass-saturation: ${tokens.config.surface.translucency.saturation};`,
    `    --vx-border-width: ${tokens.config.surface.border.width}px;`,
    `    --vx-focus-ring-width: ${tokens.config.interaction.focusRing.width}px;`,
    `    --vx-focus-ring-offset: ${tokens.config.interaction.focusRing.offset}px;`,
    ...motionLines.map((line) => `  ${line}`),
    ...spacingLines.map((line) => `  ${line}`),
    ...radiusLines.map((line) => `  ${line}`),
    ...heightLines.map((line) => `  ${line}`),
    ...zIndexLines.map((line) => `  ${line}`),
    ...emitSchemeVars(tokens.light).map((line) => `  ${line}`),
    "  }",
    '  [data-vx-scheme="light"] {',
    ...emitSchemeVars(tokens.light).map((line) => `  ${line}`),
    "  }",
    '  [data-vx-scheme="dark"] {',
    ...emitSchemeVars(tokens.dark).map((line) => `  ${line}`),
    "  }",
    "  @media (prefers-color-scheme: dark) {",
    '    :root:not([data-vx-scheme="light"]) {',
    ...emitSchemeVars(tokens.dark).map((line) => `    ${line}`),
    "    }",
    "  }",
    ...runtimeLines,
    "  @media (prefers-reduced-motion: reduce) {",
    "    :root { --vx-motion-scale: 0; --vx-motion-spring-micro-duration: 0ms; --vx-motion-spring-standard-duration: 0ms; --vx-motion-spring-expressive-duration: 0ms; --vx-motion-duration-fast: 0ms; --vx-motion-duration-base: 0ms; --vx-motion-duration-exit: 0ms; }",
    "    *, *::before, *::after {",
    "      animation-duration: 0.01ms !important;",
    "      animation-iteration-count: 1 !important;",
    "      transition-duration: 0.01ms !important;",
    "      scroll-behavior: auto !important;",
    "    }",
    "  }",
    "  @media (prefers-reduced-transparency: reduce) {",
    "    :root { --vx-glass-blur: 0px; --vx-glass-opacity: 1; --vx-glass-saturation: 1; }",
    "  }",
    "}",
    "",
  ].join("\n");
}
