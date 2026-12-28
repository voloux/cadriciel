import { BaseView } from "../../core/mvc/index.js";

import type { CompiledTokenSet } from "../types/compiled_token_set.js";
import type { SemanticTone } from "../types/semantic_tone.js";

/**
 * Emits a Tailwind CSS v4 `@theme` block that maps Tailwind's design tokens onto the Voloux custom
 * properties written by `WebCssView`. Colors reference the `--vx-*` variables, so utilities such as
 * `bg-brand`, `text-danger-foreground`, or `border-border` follow the active scheme. Text sizes,
 * weights, spacing, and breakpoints replace Tailwind's own, so `text-sm` or `p-4` match the
 * components next to them.
 */
export class TailwindThemeCssView extends BaseView<CompiledTokenSet, string> {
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

  /** Tailwind's name for each step of the type scale. */
  static readonly #TEXT_SIZES: ReadonlyArray<
    readonly [string, keyof CompiledTokenSet["typography"]]
  > = [
    ["xs", "xs"],
    ["sm", "sm"],
    ["base", "md"],
    ["lg", "lg"],
    ["xl", "xl"],
    ["2xl", "displaySm"],
    ["3xl", "displayMd"],
    ["4xl", "displayLg"],
  ];

  static render(tokens: CompiledTokenSet): string {
    return new TailwindThemeCssView().render(tokens);
  }

  render(tokens: CompiledTokenSet): string {
    const toneLines = TailwindThemeCssView.TONES.flatMap((tone) => [
      `  --color-${tone}: var(--vx-${tone}-9);`,
      `  --color-${tone}-hover: var(--vx-${tone}-10);`,
      `  --color-${tone}-subtle: var(--vx-${tone}-3);`,
      `  --color-${tone}-text: var(--vx-${tone}-11);`,
      `  --color-${tone}-foreground: var(--vx-${tone}-on-solid);`,
    ]);
    const textLines = TailwindThemeCssView.#TEXT_SIZES.flatMap(([name, step]) => {
      const { fontSize, lineHeight, letterSpacing } = tokens.typography[step];
      return [
        `  --text-${name}: ${fontSize}px;`,
        `  --text-${name}--line-height: ${lineHeight}px;`,
        `  --text-${name}--letter-spacing: ${letterSpacing}em;`,
      ];
    });
    const { weights } = tokens.config.typography;
    const { breakpoints } = tokens.config.layout;
    // Tailwind multiplies this unit, so it has to carry the density that `tokens.spacing` includes.
    const spacingUnit = Number(((tokens.spacing["20"] ?? 80) / 20).toFixed(3));
    return [
      "@theme {",
      ...toneLines,
      `  --color-canvas: var(--vx-canvas);`,
      `  --color-surface: var(--vx-surface);`,
      `  --color-surface-recessed: var(--vx-surface-recessed);`,
      `  --color-fill-subtle: var(--vx-fill-subtle);`,
      `  --color-fill-medium: var(--vx-fill-medium);`,
      `  --color-fill-strong: var(--vx-fill-strong);`,
      `  --color-fill-brand-subtle: var(--vx-fill-brand-subtle);`,
      `  --color-fill-brand-medium: var(--vx-fill-brand-medium);`,
      `  --color-fill-brand-strong: var(--vx-fill-brand-strong);`,
      `  --color-foreground: var(--vx-fg);`,
      `  --color-muted-foreground: var(--vx-fg-muted);`,
      `  --color-border: var(--vx-border-subtle);`,
      `  --color-border-strong: var(--vx-border-strong);`,
      `  --color-ring: var(--vx-focus-ring);`,
      `  --color-scrim: var(--vx-scrim);`,
      `  --radius-xs: ${tokens.radii.xs}px;`,
      `  --radius-sm: ${tokens.radii.sm}px;`,
      `  --radius-md: ${tokens.radii.md}px;`,
      `  --radius-lg: ${tokens.radii.lg}px;`,
      `  --radius-xl: ${tokens.radii.xl}px;`,
      `  --spacing: ${spacingUnit}px;`,
      `  --breakpoint-sm: ${breakpoints.sm}px;`,
      `  --breakpoint-md: ${breakpoints.md}px;`,
      `  --breakpoint-lg: ${breakpoints.lg}px;`,
      `  --breakpoint-xl: ${breakpoints.xl}px;`,
      `  --breakpoint-2xl: ${breakpoints.xxl}px;`,
      ...textLines,
      `  --font-weight-normal: ${weights.regular};`,
      `  --font-weight-medium: ${weights.medium};`,
      `  --font-weight-semibold: ${weights.semibold};`,
      `  --font-weight-bold: ${weights.bold};`,
      `  --font-sans: var(--vx-font-sans);`,
      `  --font-serif: var(--vx-font-serif);`,
      `  --font-mono: var(--vx-font-mono);`,
      `  --font-display: var(--vx-font-display);`,
      `  --ease-standard: var(--vx-motion-ease-standard);`,
      `  --ease-enter: var(--vx-motion-ease-enter);`,
      `  --ease-exit: var(--vx-motion-ease-exit);`,
      `  --ease-spring: var(--vx-motion-spring-standard-ease);`,
      "}",
      "",
    ].join("\n");
  }
}
