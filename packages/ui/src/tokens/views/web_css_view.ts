import { BaseView } from "../../core/mvc/index.js";
import { OklchColorModel } from "../models/oklch_color_model.js";
import { TonalFillResolver } from "../utils/tonal_fill_resolver.js";
import { FocusRingCssVarsView } from "./focus_ring_css_vars_view.js";
import { MotionCssVarsView } from "./motion_css_vars_view.js";
import { RuntimeCssView } from "./runtime_css_view.js";

import type { CompiledTokenSet } from "../types/compiled_token_set.js";
import type { OklchColor } from "../types/oklch_color.js";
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
    const {
      contrast,
      scheme: configuredScheme,
      wideGamut,
      respectSystemContrast,
    } = tokens.config.color;
    const rootScheme = configuredScheme === "dark" ? tokens.dark : tokens.light;
    // A forced scheme never follows the operating system.
    const systemDarkLines =
      configuredScheme === "system"
        ? [
            "  @media (prefers-color-scheme: dark) {",
            '    :root:not([data-vx-scheme="light"]) {',
            ...this.#emitSchemeVars(tokens.dark, contrast).map((line) => `    ${line}`),
            "    }",
            "  }",
          ]
        : [];
    const wideGamutLines = wideGamut ? this.#emitWideGamutBlock(tokens) : [];
    const systemContrastLines = respectSystemContrast
      ? [
          "  @media (prefers-contrast: more) {",
          `    :root { --vx-focus-ring-width: ${Math.max(3, tokens.config.interaction.focusRing.width)}px; }`,
          "    :root, [data-vx-scheme] { --vx-border-subtle: var(--vx-border-strong); }",
          "  }",
        ]
      : [];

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
      `    --vx-font-quote: var(--vx-font-${tokens.config.typography.roles.quote});`,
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
      ...Object.entries(FocusRingCssVarsView.render(tokens)).map(
        ([name, value]) => `    ${name}: ${value};`,
      ),
      ...motionLines.map((line) => `  ${line}`),
      ...spacingLines.map((line) => `  ${line}`),
      ...radiusLines.map((line) => `  ${line}`),
      ...heightLines.map((line) => `  ${line}`),
      ...zIndexLines.map((line) => `  ${line}`),
      ...this.#emitSchemeVars(rootScheme, contrast).map((line) => `  ${line}`),
      ...componentTokenLines.map((line) => `  ${line}`),
      "  }",
      '  [data-vx-scheme="light"] {',
      ...this.#emitSchemeVars(tokens.light, contrast).map((line) => `  ${line}`),
      "  }",
      '  [data-vx-scheme="dark"] {',
      ...this.#emitSchemeVars(tokens.dark, contrast).map((line) => `  ${line}`),
      "  }",
      ...systemDarkLines,
      ...wideGamutLines,
      "  @supports not (animation-timing-function: linear(0, 1)) {",
      "    :root {",
      "      --vx-motion-spring-micro-ease: cubic-bezier(0.2, 0.8, 0.2, 1);",
      "      --vx-motion-spring-standard-ease: cubic-bezier(0.2, 0.8, 0.2, 1);",
      "      --vx-motion-spring-expressive-ease: cubic-bezier(0.16, 1, 0.3, 1);",
      "    }",
      "  }",
      ...runtimeLines,
      "  @media (prefers-reduced-motion: reduce) {",
      "    :root { --vx-motion-scale: 0; --vx-motion-spring-micro-duration: 0ms; --vx-motion-spring-standard-duration: 0ms; --vx-motion-spring-expressive-duration: 0ms; --vx-motion-duration-fast: 0ms; --vx-motion-duration-base: 0ms; --vx-motion-duration-exit: 0ms; }",
      '    *:not([data-motion-mode="fade"]), *::before, *::after {',
      "      animation-duration: 0.01ms !important;",
      "      animation-iteration-count: 1 !important;",
      "      transition-duration: 0.01ms !important;",
      "      scroll-behavior: auto !important;",
      "    }",
      "  }",
      "  @media (prefers-reduced-transparency: reduce) {",
      "    :root { --vx-glass-blur: 0px; --vx-glass-opacity: 1; --vx-glass-saturation: 1; }",
      "  }",
      ...systemContrastLines,
      "}",
      "",
    ].join("\n");
  }

  #emitSchemeVars(
    scheme: SchemeTokenSet,
    contrast: CompiledTokenSet["config"]["color"]["contrast"],
  ): string[] {
    const lines: string[] = [
      `  --vx-canvas: ${scheme.canvas};`,
      `  --vx-surface: ${scheme.surface};`,
      `  --vx-surface-recessed: ${scheme.surfaceRecessed};`,
      ...Object.entries(TonalFillResolver.buildCssVars(scheme, scheme.canvas, contrast)).map(
        ([name, value]) => `  ${name}: ${value};`,
      ),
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

  /**
   * Display-P3 values for the solid steps. Colors configured in sRGB keep their exact value. A seed
   * written in `oklch()` beyond sRGB is clipped for the regular variables, and gets its full chroma
   * back here on screens that can show it.
   */
  static #emitSchemeP3(tokens: CompiledTokenSet, schemeName: "light" | "dark"): string[] {
    const scheme = tokens[schemeName];
    const { color } = tokens.config;
    const lines: string[] = [];
    for (const tone of WebCssView.TONES) {
      if (tone === "neutral") {
        continue;
      }
      const ramp = scheme.ramps[tone];
      const seed =
        tone === "brand"
          ? (color.brand[schemeName] ?? tokens.config.palette.brand)
          : color.semantic[tone];
      const wideSeed = WebCssView.#resolveWideSeed(seed, ramp.step9);
      const solid = OklchColorModel.parseToOklch(ramp.step9);
      const hover = OklchColorModel.parseToOklch(ramp.step10);
      const chromaBoost = wideSeed === null || solid.c === 0 ? 1 : wideSeed.c / solid.c;
      const step9 = OklchColorModel.oklchToDisplayP3Css(wideSeed ?? solid);
      const step10 = OklchColorModel.oklchToDisplayP3Css({ ...hover, c: hover.c * chromaBoost });
      lines.push(`  --vx-${tone}-9: ${step9};`, `  --vx-${tone}-10: ${step10};`);
      if (tone === "brand" || tone === "accent") {
        lines.push(`  --vx-${tone}: ${step9};`);
      }
    }
    return lines;
  }

  /**
   * Returns the configured seed when sRGB clipped its chroma and `step9` is still that color. A
   * step that was moved for contrast is a different color and keeps its sRGB value.
   */
  static #resolveWideSeed(seed: string | undefined, step9: string): OklchColor | null {
    if (seed === undefined) {
      return null;
    }
    const configured = { ...OklchColorModel.parseToOklch(seed), alpha: 1 };
    const clippedHex = OklchColorModel.oklchToSrgbHex(configured);
    const isClipped = configured.c - OklchColorModel.parseToOklch(clippedHex).c > 0.005;
    return isClipped && clippedHex === step9 ? configured : null;
  }

  static #indent(lines: readonly string[], spaces: number): string[] {
    return lines.map((line) => `${" ".repeat(spaces)}${line}`);
  }

  #emitWideGamutBlock(tokens: CompiledTokenSet): string[] {
    const { scheme } = tokens.config.color;
    const light = WebCssView.#emitSchemeP3(tokens, "light");
    const dark = WebCssView.#emitSchemeP3(tokens, "dark");
    return [
      "  @supports (color: oklch(0.5 0.1 180)) {",
      "    @media (color-gamut: p3) {",
      "      :root {",
      ...WebCssView.#indent(scheme === "dark" ? dark : light, 6),
      "      }",
      '      [data-vx-scheme="light"] {',
      ...WebCssView.#indent(light, 6),
      "      }",
      '      [data-vx-scheme="dark"] {',
      ...WebCssView.#indent(dark, 6),
      "      }",
      "    }",
      // Mirrors the selector of the sRGB system-dark block, which would otherwise win.
      ...(scheme === "system"
        ? [
            "    @media (color-gamut: p3) and (prefers-color-scheme: dark) {",
            '      :root:not([data-vx-scheme="light"]) {',
            ...WebCssView.#indent(dark, 6),
            "      }",
            "    }",
          ]
        : []),
      "  }",
    ];
  }
}
