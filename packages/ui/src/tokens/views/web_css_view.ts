import { BaseView } from "../../core/mvc/index.js";
import { OklchColorModel } from "../models/oklch_color_model.js";
import { MotionCssVarsView } from "./motion_css_vars_view.js";
import { RuntimeCssView } from "./runtime_css_view.js";

import type { CompiledTokenSet } from "../types/compiled_token_set.js";
import type { SchemeTokenSet } from "../types/scheme_token_set.js";
import type { SemanticTone } from "../types/semantic_tone.js";

export class WebCssView extends BaseView<CompiledTokenSet, string> {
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

  static readonly #DENSITY_FACTORS: Readonly<
    Record<"compact" | "comfortable" | "spacious", number>
  > = { compact: 0.85, comfortable: 1, spacious: 1.2 };

  static render(tokens: CompiledTokenSet): string {
    return new WebCssView().render(tokens);
  }

  render(tokens: CompiledTokenSet): string {
    const rawLayer = tokens.config.layout.cssLayer.trim();
    const layerName = rawLayer.length > 0 ? rawLayer : "voloux";
    const densityFactor = WebCssView.#DENSITY_FACTORS[tokens.config.geometry.density];
    const motionLines = Object.entries(MotionCssVarsView.render(tokens)).map(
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
    const componentTokenLines = this.#emitComponentTokenVars(tokens);
    const runtimeLines = RuntimeCssView.render()
      .split("\n")
      .map((line) => `  ${line}`);
    const wideGamutLines = tokens.config.color.wideGamut ? this.#emitWideGamutBlock(tokens) : [];

    return [
      `@layer ${layerName}.tokens, ${layerName}.base, ${layerName}.runtime, ${layerName}.components;`,
      `@layer ${layerName} {`,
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
      `    --vx-density-factor: ${densityFactor};`,
      `    --vx-touch-target-min: ${tokens.config.geometry.touchTargetMin}px;`,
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
      ...this.#emitSchemeVars(tokens.light).map((line) => `  ${line}`),
      ...componentTokenLines.map((line) => `  ${line}`),
      "  }",
      '  [data-vx-scheme="light"] {',
      ...this.#emitSchemeVars(tokens.light).map((line) => `  ${line}`),
      "  }",
      '  [data-vx-scheme="dark"] {',
      ...this.#emitSchemeVars(tokens.dark).map((line) => `  ${line}`),
      "  }",
      "  @media (prefers-color-scheme: dark) {",
      '    :root:not([data-vx-scheme="light"]) {',
      ...this.#emitSchemeVars(tokens.dark).map((line) => `    ${line}`),
      "    }",
      "  }",
      ...wideGamutLines,
      "  @supports not (animation-timing-function: linear(0, 1)) {",
      "    :root {",
      "      --vx-motion-spring-micro: cubic-bezier(0.2, 0.8, 0.2, 1);",
      "      --vx-motion-spring-standard: cubic-bezier(0.2, 0.8, 0.2, 1);",
      "      --vx-motion-spring-expressive: cubic-bezier(0.16, 1, 0.3, 1);",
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
      "  @media (prefers-contrast: more) {",
      "    :root { --vx-border-subtle: var(--vx-border-strong); --vx-focus-ring-width: 3px; }",
      "  }",
      "}",
      "",
    ].join("\n");
  }

  #emitSchemeVars(scheme: SchemeTokenSet): string[] {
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
      // Tier-2 semantic alias tokens referencing primitive/scheme variables
      "  --vx-surface-elevated: var(--vx-surface);",
      "  --vx-ink-primary: var(--vx-fg);",
      "  --vx-ink-secondary: var(--vx-fg-muted);",
      "  --vx-action-primary: var(--vx-brand-9);",
      "  --vx-action-primary-hover: var(--vx-brand-10);",
      "  --vx-action-primary-fg: var(--vx-brand-on-solid);",
    ];
    for (const tone of WebCssView.TONES) {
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

  #emitComponentTokenVars(tokens: CompiledTokenSet): string[] {
    const comp = tokens.config.defaults.tokens;
    const lines: string[] = [];
    const entries: ReadonlyArray<readonly [string, string | undefined]> = [
      ["--vx-comp-button-bg", comp.buttonBg],
      ["--vx-comp-button-radius", comp.buttonRadius],
      ["--vx-comp-card-bg", comp.cardBg],
      ["--vx-comp-card-radius", comp.cardRadius],
      ["--vx-comp-input-bg", comp.inputBg],
      ["--vx-comp-input-radius", comp.inputRadius],
      ["--vx-comp-modal-radius", comp.modalRadius],
      ["--vx-comp-popover-radius", comp.popoverRadius],
      ["--vx-comp-toast-radius", comp.toastRadius],
    ];
    for (const [name, value] of entries) {
      if (value !== undefined) {
        lines.push(`  ${name}: ${value};`);
      }
    }
    return lines;
  }

  static #emitSchemeP3(scheme: SchemeTokenSet): string[] {
    const lines: string[] = [];
    for (const tone of ["brand", "accent", "success", "warning", "danger", "info"] as const) {
      const ramp = scheme.ramps[tone];
      const step9 = OklchColorModel.parseToOklch(ramp.step9);
      const step10 = OklchColorModel.parseToOklch(ramp.step10);
      lines.push(
        `        --vx-${tone}-9: ${OklchColorModel.oklchToDisplayP3Css(step9)};`,
        `        --vx-${tone}-10: ${OklchColorModel.oklchToDisplayP3Css(step10)};`,
      );
    }
    return lines;
  }

  #emitWideGamutBlock(tokens: CompiledTokenSet): string[] {
    return [
      "  @supports (color: oklch(0.5 0.1 180)) {",
      "    @media (color-gamut: p3) {",
      '      :root, [data-vx-scheme="light"] {',
      ...WebCssView.#emitSchemeP3(tokens.light),
      "      }",
      '      [data-vx-scheme="dark"] {',
      ...WebCssView.#emitSchemeP3(tokens.dark),
      "      }",
      "    }",
      "  }",
    ];
  }
}
