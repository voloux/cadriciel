import { ConfigController } from "@voloux/ui/config";
import { BaseController } from "@voloux/ui/core";
import { TokenCompilerController } from "@voloux/ui/tokens";

import { ThemeModel } from "../models/theme_model.js";

import type {
  ConfigValidationIssue,
  PartialVolouxConfig,
  ResolvedVolouxConfig,
  VolouxConfig,
} from "@voloux/ui/config";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ProviderTheme } from "../types/provider_theme.js";

export class ThemeController extends BaseController<ProviderTheme, ThemeModel> {
  static readonly #MAX_SANITIZE_PASSES = 6;
  static readonly #MAX_REPORTED_MESSAGES = 64;
  static readonly #HIGH_CONTRAST_RING_WIDTH = 3;
  static readonly #REPORTED_MESSAGES = new Set<string>();
  static readonly #DARK_SCHEME_QUERY = "(prefers-color-scheme: dark)";
  static readonly #REDUCED_TRANSPARENCY_QUERY = "(prefers-reduced-transparency: reduce)";
  static readonly #HIGH_CONTRAST_QUERY = "(prefers-contrast: more)";

  constructor(modelOrTheme?: ThemeModel | ProviderTheme) {
    if (modelOrTheme instanceof ThemeModel) {
      super(modelOrTheme);
      return;
    }
    super(new ThemeModel(modelOrTheme ?? ThemeController.resolveTheme(null, null, null, null)));
  }

  /**
   * Parses the serialized `config` prop of a provider into a safe value. A valid full or partial
   * config is returned as is. Otherwise every issue is reported once (with its JSON Pointer path):
   * values that are merely outside the supported range are kept, while unusable ones (wrong type,
   * unknown enum literal, invalid color, unknown key) are stripped so the subtree keeps rendering
   * with inherited or preset defaults instead of throwing during token compilation.
   */
  static parseProviderConfig(serialized: string): VolouxConfig | PartialVolouxConfig | undefined {
    const value: unknown = JSON.parse(serialized);
    if (!ThemeController.#isRecord(value)) {
      ThemeController.#reportIssues(ConfigController.collectIssues(value, "partial"));
      return undefined;
    }
    const mode = "version" in value ? "full" : "partial";
    const initialIssues = ConfigController.collectIssues(value, mode);
    ThemeController.#reportIssues(initialIssues);
    if (ThemeController.#isAcceptedConfig(value, initialIssues)) {
      return value;
    }
    ThemeController.#sanitize(value);
    if (ThemeController.#isAcceptedConfig(value, ConfigController.collectIssues(value, mode))) {
      return value;
    }
    // A full config that lost a required member can no longer replace the subtree configuration,
    // so what is left is applied as a partial override of the inherited one.
    Reflect.deleteProperty(value, "version");
    return ThemeController.#isAcceptedConfig(
      value,
      ConfigController.collectIssues(value, "partial"),
    )
      ? value
      : undefined;
  }

  /**
   * Computes the explicit (unresolved) configuration a provider contributes to its subtree. Nested
   * providers merge their partial override into the parent's _source_ config rather than into its
   * resolved config, so derived values (such as the preset-scaled radius) are always recomputed
   * from the exact values the application supplied.
   */
  static resolveProviderSource(
    input: VolouxConfig | PartialVolouxConfig | undefined,
    parentSource: VolouxConfig | null,
  ): VolouxConfig {
    if (input === undefined) {
      return parentSource ?? ThemeModel.DEFAULT_BASE_CONFIG;
    }
    if (ThemeModel.isFullVolouxConfig(input)) {
      return input;
    }
    if (parentSource === null) {
      return ConfigController.merge(ThemeModel.DEFAULT_BASE_CONFIG, input);
    }
    if (input.preset !== undefined && input.preset !== parentSource.preset) {
      return ConfigController.merge(
        ThemeModel.toPresetSwitchSource(parentSource, input.preset),
        input,
      );
    }
    return ConfigController.merge(parentSource, input);
  }

  static resolveTheme(
    inputKey: string | null,
    parentSource: VolouxConfig | null,
    parentConfig: ResolvedVolouxConfig | null,
    parentTokens: CompiledTokenSet | null,
    prefersContrastMore = false,
  ): ProviderTheme {
    const parsedInput =
      inputKey === null ? undefined : ThemeController.parseProviderConfig(inputKey);
    if (
      parsedInput === undefined &&
      parentSource !== null &&
      parentConfig !== null &&
      parentTokens !== null
    ) {
      if (ThemeController.#isContrastSatisfied(parentConfig, parentTokens, prefersContrastMore)) {
        return { sourceConfig: parentSource, config: parentConfig, tokens: parentTokens };
      }
      return {
        sourceConfig: parentSource,
        ...ThemeController.#compileForContrast(parentConfig, prefersContrastMore),
      };
    }
    const sourceConfig = ThemeController.resolveProviderSource(parsedInput, parentSource);
    return {
      sourceConfig,
      ...ThemeController.#compileForContrast(
        ConfigController.resolve(sourceConfig),
        prefersContrastMore,
      ),
    };
  }

  static subscribeSystemScheme(callback: () => void): () => void {
    return ThemeController.#subscribeMediaQuery(ThemeController.#DARK_SCHEME_QUERY, callback);
  }

  static getSystemSchemeSnapshot(): "light" | "dark" {
    return ThemeController.#getMediaQuerySnapshot(ThemeController.#DARK_SCHEME_QUERY)
      ? "dark"
      : "light";
  }

  static getSystemSchemeServerSnapshot(): "light" | "dark" {
    return "light";
  }

  static subscribeReducedTransparency(callback: () => void): () => void {
    return ThemeController.#subscribeMediaQuery(
      ThemeController.#REDUCED_TRANSPARENCY_QUERY,
      callback,
    );
  }

  static getReducedTransparencySnapshot(): boolean {
    return ThemeController.#getMediaQuerySnapshot(ThemeController.#REDUCED_TRANSPARENCY_QUERY);
  }

  static getReducedTransparencyServerSnapshot(): boolean {
    return false;
  }

  static subscribePrefersContrast(callback: () => void): () => void {
    return ThemeController.#subscribeMediaQuery(ThemeController.#HIGH_CONTRAST_QUERY, callback);
  }

  static getPrefersContrastSnapshot(): boolean {
    return ThemeController.#getMediaQuerySnapshot(ThemeController.#HIGH_CONTRAST_QUERY);
  }

  static getPrefersContrastServerSnapshot(): boolean {
    return false;
  }

  static subscribeAmbientDirection(callback: () => void): () => void {
    const doc: unknown = Reflect.get(globalThis, "document");
    const ObserverCtor: unknown = Reflect.get(globalThis, "MutationObserver");
    if (typeof doc !== "object" || doc === null || typeof ObserverCtor !== "function") {
      return (): void => undefined;
    }
    const root: unknown = Reflect.get(doc, "documentElement");
    if (typeof root !== "object" || root === null) {
      return (): void => undefined;
    }
    const observer: unknown = Reflect.construct(ObserverCtor, [
      (): void => {
        callback();
      },
    ]);
    if (typeof observer !== "object" || observer === null) {
      return (): void => undefined;
    }
    const observeFn: unknown = Reflect.get(observer, "observe");
    const disconnectFn: unknown = Reflect.get(observer, "disconnect");
    if (typeof observeFn === "function") {
      Reflect.apply(observeFn, observer, [root, { attributes: true, attributeFilter: ["dir"] }]);
    }
    return (): void => {
      if (typeof disconnectFn === "function") {
        Reflect.apply(disconnectFn, observer, []);
      }
    };
  }

  static #readDirAttribute(node: unknown): string | null {
    if (typeof node !== "object" || node === null) {
      return null;
    }
    const getAttr: unknown = Reflect.get(node, "getAttribute");
    if (typeof getAttr !== "function") {
      return null;
    }
    const value: unknown = Reflect.apply(getAttr, node, ["dir"]);
    return typeof value === "string" ? value.toLowerCase() : null;
  }

  static getAmbientDirectionSnapshot(): "ltr" | "rtl" {
    const doc: unknown = Reflect.get(globalThis, "document");
    if (typeof doc !== "object" || doc === null) {
      return "ltr";
    }
    const rootDir = ThemeController.#readDirAttribute(Reflect.get(doc, "documentElement"));
    if (rootDir === "rtl") {
      return "rtl";
    }
    if (rootDir === "ltr") {
      return "ltr";
    }
    const bodyDir = ThemeController.#readDirAttribute(Reflect.get(doc, "body"));
    return bodyDir === "rtl" ? "rtl" : "ltr";
  }

  static getAmbientDirectionServerSnapshot(): "ltr" | "rtl" {
    return "ltr";
  }

  static #subscribeMediaQuery(query: string, callback: () => void): () => void {
    if (typeof globalThis.matchMedia !== "function") {
      return (): void => {
        // No-op when matchMedia is unavailable
      };
    }
    const media = globalThis.matchMedia(query);
    media.addEventListener("change", callback);
    return (): void => {
      media.removeEventListener("change", callback);
    };
  }

  static #getMediaQuerySnapshot(query: string): boolean {
    if (typeof globalThis.matchMedia !== "function") {
      return false;
    }
    return globalThis.matchMedia(query).matches;
  }

  static #isContrastSatisfied(
    config: ResolvedVolouxConfig,
    tokens: CompiledTokenSet,
    prefersContrastMore: boolean,
  ): boolean {
    return (
      !prefersContrastMore ||
      !config.color.respectSystemContrast ||
      (config.color.contrast !== "standard" &&
        config.interaction.focusRing.width >= ThemeController.#HIGH_CONTRAST_RING_WIDTH &&
        tokens.light.borderSubtle === tokens.light.borderStrong &&
        tokens.dark.borderSubtle === tokens.dark.borderStrong)
    );
  }

  /**
   * Compiles the config, answering a `prefers-contrast: more` request (unless the config opts out)
   * with stricter text contrast, a focus ring of at least 3px, and strong borders everywhere.
   */
  static #compileForContrast(
    config: ResolvedVolouxConfig,
    prefersContrastMore: boolean,
  ): Pick<ProviderTheme, "config" | "tokens"> {
    if (!prefersContrastMore || !config.color.respectSystemContrast) {
      return { config, tokens: TokenCompilerController.compile(config) };
    }
    const { contrast } = config.color;
    const { focusRing } = config.interaction;
    const elevated: ResolvedVolouxConfig = {
      ...config,
      color: { ...config.color, contrast: contrast === "standard" ? "high" : contrast },
      interaction: {
        ...config.interaction,
        focusRing: {
          ...focusRing,
          width: Math.max(ThemeController.#HIGH_CONTRAST_RING_WIDTH, focusRing.width),
        },
      },
    };
    const tokens = TokenCompilerController.compile(elevated);
    return {
      config: elevated,
      tokens: {
        ...tokens,
        light: { ...tokens.light, borderSubtle: tokens.light.borderStrong },
        dark: { ...tokens.dark, borderSubtle: tokens.dark.borderStrong },
      },
    };
  }

  static #isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  /**
   * Out-of-range and inconsistent values have the right type and resolve without error, so the
   * provider keeps honoring them (with a warning). Every other issue marks a value that would throw
   * or yield `NaN`/`undefined` tokens downstream, so it is dropped.
   */
  static #isUsable(issue: ConfigValidationIssue): boolean {
    return issue.code === "out-of-range" || issue.code === "inconsistent";
  }

  static #isAcceptedConfig(
    value: unknown,
    issues: readonly ConfigValidationIssue[],
  ): value is VolouxConfig | PartialVolouxConfig {
    return (
      ThemeController.#isRecord(value) && issues.every((issue) => ThemeController.#isUsable(issue))
    );
  }

  static #reportIssues(issues: readonly ConfigValidationIssue[]): void {
    if (issues.length === 0) {
      return;
    }
    const hasDropped = issues.some((issue) => !ThemeController.#isUsable(issue));
    const message = [
      hasDropped
        ? "[voloux] <VolouxProvider> received an invalid config. Entries marked (ignored) were dropped and the inherited or preset default was used instead:"
        : "[voloux] <VolouxProvider> received config values outside the supported range. They are still applied, but may render incorrectly:",
      ...issues.map(
        (issue) =>
          `  ${issue.path}: ${issue.message}${hasDropped && !ThemeController.#isUsable(issue) ? " (ignored)" : ""}`,
      ),
    ].join("\n");
    if (ThemeController.#REPORTED_MESSAGES.has(message)) {
      return;
    }
    if (ThemeController.#REPORTED_MESSAGES.size >= ThemeController.#MAX_REPORTED_MESSAGES) {
      ThemeController.#REPORTED_MESSAGES.clear();
    }
    ThemeController.#REPORTED_MESSAGES.add(message);
    if (hasDropped) {
      console.error(message);
    } else {
      console.warn(message);
    }
  }

  static #removeAtPath(root: Record<string, unknown>, path: string): void {
    const segments = path.split("/").filter((segment) => segment !== "");
    let owner: Record<string, unknown> = root;
    let ownerOfOwner: Record<string, unknown> | null = null;
    let ownerKey = "";
    for (const segment of segments.slice(0, -1)) {
      const next = owner[segment];
      if (!ThemeController.#isRecord(next)) {
        return;
      }
      ownerOfOwner = owner;
      ownerKey = segment;
      owner = next;
    }
    const leaf = segments.at(-1);
    if (leaf === undefined) {
      return;
    }
    if (Object.hasOwn(owner, leaf)) {
      Reflect.deleteProperty(owner, leaf);
    } else if (ownerOfOwner !== null) {
      // A missing required member (for example a spring without `damping`) invalidates the object
      // that should contain it, so drop that object and let the inherited value apply.
      Reflect.deleteProperty(ownerOfOwner, ownerKey);
    }
  }

  /**
   * Strips unusable values in place. Issues are collected in `"partial"` mode on purpose: it never
   * reports a missing root axis (so an invalid `palette.brand` removes only that key, not the whole
   * palette), while a missing deep member such as a spring's `damping` still drops its container.
   */
  static #sanitize(value: Record<string, unknown>): void {
    for (let pass = 0; pass < ThemeController.#MAX_SANITIZE_PASSES; pass += 1) {
      const fatal = ConfigController.collectIssues(value, "partial").filter(
        (issue) => !ThemeController.#isUsable(issue),
      );
      if (fatal.length === 0) {
        return;
      }
      for (const issue of fatal) {
        ThemeController.#removeAtPath(value, issue.path);
      }
    }
  }

  parseProviderConfig(serialized: string): VolouxConfig | PartialVolouxConfig | undefined {
    return ThemeController.parseProviderConfig(serialized);
  }

  resolveProviderSource(
    input: VolouxConfig | PartialVolouxConfig | undefined,
    parentSource: VolouxConfig | null,
  ): VolouxConfig {
    return ThemeController.resolveProviderSource(input, parentSource);
  }

  resolveTheme(
    inputKey: string | null,
    parentSource: VolouxConfig | null,
    parentConfig: ResolvedVolouxConfig | null,
    parentTokens: CompiledTokenSet | null,
  ): ProviderTheme {
    const next = ThemeController.resolveTheme(inputKey, parentSource, parentConfig, parentTokens);
    this.model.setTheme(next);
    return next;
  }
}
