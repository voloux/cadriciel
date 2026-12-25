import { BaseController, NativeGradientReader, WebStyleNormalizer } from "@voloux/ui/core";
import { ColorSpaceController, TonalFillResolver } from "@voloux/ui/tokens";

import { SurfaceContentController } from "../../../controllers/surface_content_controller.js";
import { SurfaceRecipeController } from "../../../controllers/surface_recipe_controller.js";
import { BackdropColorResolver } from "../../../utils/backdrop_color_resolver.js";
import { NativeSurfaceStyleNormalizer } from "../../../utils/native_surface_style_normalizer.js";
import { SurfaceFrameModel } from "../models/surface_frame_model.js";

import type { CSSProperties } from "react";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { NativeFlow } from "@voloux/ui/core";
import type { CompiledTokenSet, SchemeTokenSet, SemanticTone } from "@voloux/ui/tokens";

import type { SurfaceCoordinates } from "../../../types/surface_coordinates.js";
import type { SurfaceEmphasis } from "../../../types/surface_emphasis.js";
import type { SurfaceInteractionState } from "../../../types/surface_interaction_state.js";
import type { SurfaceRecipe } from "../../../types/surface_recipe.js";
import type { PendingPointerVars } from "../types/pending_pointer_vars.js";
import type { SurfaceContentVarsInput } from "../types/surface_content_vars_input.js";
import type { SurfaceFrameProps } from "../types/surface_frame_props.js";
import type { SurfaceFrameState } from "../types/surface_frame_state.js";

export class SurfaceFrameController extends BaseController<SurfaceFrameState, SurfaceFrameModel> {
  static readonly OVERLAY_CLIP_STYLE: CSSProperties = {
    position: "absolute",
    inset: 0,
    borderRadius: "inherit",
    overflow: "hidden",
    pointerEvents: "none",
  };

  #rafId: number | null = null;
  #pendingPointer: PendingPointerVars | null = null;

  constructor(model: SurfaceFrameModel = new SurfaceFrameModel()) {
    super(model);
  }

  static resolveRecipe(tokens: CompiledTokenSet, coords: SurfaceCoordinates): SurfaceRecipe {
    return SurfaceRecipeController.resolve(tokens, coords);
  }

  static buildWebSurfaceStyle(
    recipe: SurfaceRecipe,
    motion: ResolvedVolouxConfig["motion"],
    state: SurfaceInteractionState,
    padding: number | undefined,
    suppressTransform: boolean,
    enableTilt: boolean,
    useCssPointerAngle: boolean,
    extraStyle: CSSProperties | Record<string, unknown> | undefined,
  ): CSSProperties {
    const style: CSSProperties = {
      position: "relative",
      backgroundColor: recipe.backgroundColor,
      color: recipe.foregroundColor,
      borderRadius: recipe.borderRadius,
    };

    if (padding !== undefined) {
      style.padding = padding;
    }

    if (recipe.borderWidth > 0 && recipe.borderStyle !== "none") {
      style.borderWidth = recipe.borderWidth;
      style.borderStyle = "solid";
      style.borderColor = recipe.borderColor;
    }

    if (recipe.backdropBlur > 0) {
      const filterValue = `blur(${recipe.backdropBlur}px) saturate(${recipe.backdropSaturation})`;
      style.backdropFilter = filterValue;
      style.WebkitBackdropFilter = filterValue;
    }

    if (recipe.specularGradient !== null) {
      style.backgroundImage = useCssPointerAngle
        ? recipe.specularGradient.replace(
            /^linear-gradient\((\d+(?:\.\d+)?deg),/,
            "linear-gradient(var(--vx-angle, $1),",
          )
        : recipe.specularGradient;
    }

    const combinedShadow = SurfaceFrameController.#combineShadows(
      recipe.boxShadow,
      recipe.fresnelRimGradient,
      recipe.focusRingShadow,
    );
    if (combinedShadow !== undefined) {
      style.boxShadow = combinedShadow;
    }

    const transition = SurfaceFrameController.#buildTransition(motion, suppressTransform);
    if (transition !== undefined) {
      style.transition = transition;
    }

    if (!suppressTransform) {
      const transforms: string[] = [];
      if (enableTilt) {
        transforms.push(
          "perspective(800px) rotateX(var(--vx-rx, 0deg)) rotateY(var(--vx-ry, 0deg))",
        );
      }
      if (recipe.transformTranslateX !== 0) {
        transforms.push(`translateX(${recipe.transformTranslateX}px)`);
      }
      if (recipe.transformTranslateY !== 0) {
        transforms.push(`translateY(${recipe.transformTranslateY}px)`);
      }
      if (recipe.transformScale !== 1) {
        transforms.push(`scale(${recipe.transformScale})`);
      }
      if (transforms.length > 0) {
        style.transform = transforms.join(" ");
      }
    }

    if (recipe.opacity < 1 && (!suppressTransform || state === "disabled" || state === "loading")) {
      style.opacity = recipe.opacity;
    }

    if (extraStyle !== undefined) {
      const baseBgImage = style.backgroundImage;
      const merged = SurfaceFrameController.#assignDefinedEntries(style, extraStyle);
      if (
        typeof baseBgImage === "string" &&
        baseBgImage.length > 0 &&
        typeof merged.backgroundImage === "string" &&
        merged.backgroundImage.length > 0 &&
        merged.backgroundImage !== "none" &&
        merged.backgroundImage !== baseBgImage
      ) {
        merged.backgroundImage = `${baseBgImage}, ${merged.backgroundImage}`;
      }
      return WebStyleNormalizer.normalize(merged);
    }
    return WebStyleNormalizer.normalize(style);
  }

  /** Adds a configured fill and its ink below the caller's own style, which still wins. */
  static withFill(
    style: SurfaceFrameProps["style"],
    fill: string | undefined,
    ink: string | undefined,
  ): SurfaceFrameProps["style"] {
    if (fill === undefined) {
      return style;
    }
    return { backgroundColor: fill, ...(ink === undefined ? {} : { color: ink }), ...style };
  }

  /**
   * Custom properties a surface publishes for its content: its own color, which separates nested
   * focus rings from the element they surround, neutral fills that stand out from that color, and
   * the full color set when the surface needs its own theme.
   */
  static buildContentVars(input: SurfaceContentVarsInput): CSSProperties {
    const { fill, backdrop, contentTokens, activeTokens, contrast } = input;
    const vars = contentTokens === null ? {} : SurfaceContentController.buildCssVars(contentTokens);
    if (fill === undefined || fill === "transparent") {
      return vars;
    }
    return Object.assign(
      vars,
      TonalFillResolver.buildCssVars(contentTokens ?? activeTokens, backdrop, contrast),
      { [BackdropColorResolver.CSS_VAR]: backdrop },
    );
  }

  /**
   * The custom properties that the style of a frame reads on React Native. Like on the web, the
   * frame's own ones win over those of the surface around it.
   */
  static resolveNativeVariables(
    surfaceVariables: Readonly<Record<string, string>>,
    input: Omit<SurfaceContentVarsInput, "contentTokens">,
  ): Readonly<Record<string, string>> {
    const { fill, backdrop, activeTokens, contrast } = input;
    if (fill === undefined || fill === "transparent") {
      return surfaceVariables;
    }
    return {
      ...surfaceVariables,
      ...TonalFillResolver.buildCssVars(activeTokens, backdrop, contrast),
      [BackdropColorResolver.CSS_VAR]: backdrop,
    };
  }

  static buildNoiseStyle(recipe: SurfaceRecipe): CSSProperties | null {
    if (recipe.noiseOpacity <= 0) {
      return null;
    }
    return {
      position: "absolute",
      inset: 0,
      borderRadius: "inherit",
      pointerEvents: "none",
      opacity: recipe.noiseOpacity,
      backgroundImage: SurfaceFrameController.#buildNoiseSvgDataUri(recipe.grainScale),
      backgroundRepeat: "repeat",
    };
  }

  static buildSpotlightStyle(
    showSpotlight: boolean,
    specularIntensity: number,
    scheme: "light" | "dark",
    pointerHovering: boolean,
  ): CSSProperties | null {
    if (!showSpotlight) {
      return null;
    }
    const maxAlpha = scheme === "dark" ? 0.09 : 0.14;
    const peakAlpha = Math.min(
      maxAlpha,
      Math.max(0.04, specularIntensity * (scheme === "dark" ? 0.12 : 0.18)),
    );
    const highlightColor = `rgba(255, 255, 255, ${peakAlpha.toFixed(3)})`;
    return {
      position: "absolute",
      inset: 0,
      borderRadius: "inherit",
      pointerEvents: "none",
      opacity: pointerHovering ? 1 : 0,
      transition: "opacity 220ms ease",
      backgroundImage: `radial-gradient(240px circle at var(--vx-px, 50%) var(--vx-py, 50%), ${highlightColor}, transparent 70%)`,
    };
  }

  static buildSheenStyle(
    showSheen: boolean,
    scheme: "light" | "dark",
    durationScale: number,
  ): CSSProperties | null {
    if (!showSheen) {
      return null;
    }
    const sheenColor =
      scheme === "dark" ? "rgba(255, 255, 255, 0.22)" : "rgba(255, 255, 255, 0.36)";
    const durationMs = Math.round(650 * durationScale);
    return {
      position: "absolute",
      inset: 0,
      borderRadius: "inherit",
      pointerEvents: "none",
      backgroundImage: `linear-gradient(105deg, transparent 25%, ${sheenColor} 50%, transparent 75%)`,
      animation: `vx-glint ${durationMs}ms ease-out 1 both`,
    };
  }

  static resolveNativeShadowColor(
    config: ResolvedVolouxConfig,
    activeTokens: SchemeTokenSet,
    scheme: "light" | "dark",
    tone: SemanticTone,
    emphasis: SurfaceEmphasis,
  ): string {
    const { model, shadowTint } = config.surface.elevation;
    if (model === "bottom-lip") {
      if (emphasis === "solid") {
        const baseOklch = ColorSpaceController.parseToOklch(activeTokens.ramps[tone].step9);
        return ColorSpaceController.oklchToSrgbHex({
          l: Math.max(0.05, baseOklch.l - 0.12),
          c: baseOklch.c,
          h: baseOklch.h,
          alpha: 1,
        });
      }
      if (tone !== "neutral") {
        return activeTokens.ramps[tone].step7;
      }
      return activeTokens.hasCustomBorder
        ? activeTokens.borderStrong
        : activeTokens.ramps.neutral.step6;
    }
    if (model === "ambient-glow") {
      if (scheme === "dark" && tone === "neutral") {
        return "#000000";
      }
      return activeTokens.ramps[tone].step9;
    }
    if (model === "neon-glow") {
      const activeTone = tone === "neutral" ? "brand" : tone;
      return activeTokens.ramps[activeTone].step9;
    }
    if (model === "clay-puff") {
      if (scheme === "dark") {
        return "#000000";
      }
      return tone === "neutral"
        ? activeTokens.ramps.neutral.step12
        : activeTokens.ramps[tone].step11;
    }
    if (model === "hard-offset") {
      if (shadowTint === "tone" && tone !== "neutral" && emphasis !== "solid") {
        return activeTokens.ramps[tone].step9;
      }
      if (shadowTint === "brand") {
        return activeTokens.ramps.brand.step9;
      }
      if (shadowTint === "neutral") {
        return activeTokens.ramps.neutral.step12;
      }
      return activeTokens.foreground;
    }
    if (model === "hover-lift") {
      if (scheme === "light") {
        if (shadowTint === "brand") {
          return activeTokens.ramps.brand.step12;
        }
        if (shadowTint === "tone") {
          return activeTokens.ramps[tone].step12;
        }
        if (shadowTint === "foreground") {
          return activeTokens.foreground;
        }
      }
      return "#171314";
    }
    if (model === "layered-shadow" && scheme === "light") {
      if (shadowTint === "brand") {
        return activeTokens.ramps.brand.step12;
      }
      if (shadowTint === "tone") {
        return activeTokens.ramps[tone].step12;
      }
    }
    return "#000000";
  }

  static applyNativeGlassFloor(backgroundColor: string, backdropBlur: number): string {
    if (backdropBlur <= 0 || backgroundColor === "transparent") {
      return backgroundColor;
    }
    const oklch = ColorSpaceController.parseToOklch(backgroundColor);
    if (oklch.alpha >= SurfaceFrameModel.NATIVE_UNBLURRED_GLASS_ALPHA_FLOOR) {
      return backgroundColor;
    }
    return ColorSpaceController.formatWithAlpha(
      oklch,
      SurfaceFrameModel.NATIVE_UNBLURRED_GLASS_ALPHA_FLOOR,
    );
  }

  static buildNativeSurfaceStyle(
    recipe: SurfaceRecipe,
    config: ResolvedVolouxConfig,
    activeTokens: SchemeTokenSet,
    scheme: "light" | "dark",
    tone: SemanticTone,
    emphasis: SurfaceEmphasis,
    state: SurfaceInteractionState,
    focused: boolean | undefined,
    padding: number | undefined,
    suppressTransform: boolean,
    extraStyle: SurfaceFrameProps["style"],
    hairlineWidth: number,
    surfaceVariables?: Readonly<Record<string, string>>,
    flow?: NativeFlow,
    canDrawBoxShadow = false,
  ): Record<string, unknown> {
    const style: Record<string, unknown> = {
      position: "relative",
      backgroundColor: SurfaceFrameController.applyNativeGlassFloor(
        recipe.backgroundColor,
        recipe.backdropBlur,
      ),
      borderRadius: recipe.borderRadius,
    };

    const gradient = NativeGradientReader.read(recipe.specularGradient);
    if (gradient !== undefined) {
      style.experimental_backgroundImage = gradient;
    }

    if (padding !== undefined) {
      style.padding = padding;
    }

    if (recipe.borderWidth > 0 && recipe.borderStyle !== "none") {
      style.borderWidth = recipe.borderStyle === "hairline" ? hairlineWidth : recipe.borderWidth;
      style.borderColor = recipe.borderColor;
    }

    if (!canDrawBoxShadow && (focused === true || state === "focus")) {
      style.borderColor = activeTokens.focusRing;
      style.borderWidth = Math.max(2, config.interaction.focusRing.width);
    }

    if (!canDrawBoxShadow && recipe.elevationShadowOpacity > 0) {
      style.shadowColor = SurfaceFrameController.resolveNativeShadowColor(
        config,
        activeTokens,
        scheme,
        tone,
        emphasis,
      );
      style.shadowOffset = recipe.elevationShadowOffset;
      style.shadowRadius = recipe.elevationShadowRadius;
      style.shadowOpacity = recipe.elevationShadowOpacity;
      if (recipe.backdropBlur <= 0 && recipe.elevationShadowRadius > 0) {
        style.elevation = Math.max(1, Math.round(recipe.elevationShadowRadius / 3));
      }
    }

    if (!suppressTransform) {
      const transforms: Array<Record<string, number>> = [];
      if (recipe.transformTranslateX !== 0) {
        transforms.push({ translateX: recipe.transformTranslateX });
      }
      if (recipe.transformTranslateY !== 0) {
        transforms.push({ translateY: recipe.transformTranslateY });
      }
      if (recipe.transformScale !== 1) {
        transforms.push({ scale: recipe.transformScale });
      }
      if (transforms.length > 0) {
        style.transform = transforms;
      }
    }

    if (recipe.opacity < 1 && (!suppressTransform || state === "disabled" || state === "loading")) {
      style.opacity = recipe.opacity;
    }

    const boxShadow = canDrawBoxShadow
      ? SurfaceFrameController.#combineShadows(
          recipe.boxShadow,
          recipe.fresnelRimGradient,
          recipe.focusRingShadow,
        )
      : undefined;
    const webStyle =
      boxShadow === undefined
        ? extraStyle
        : { ...extraStyle, boxShadow: extraStyle?.boxShadow ?? boxShadow };
    return webStyle === undefined
      ? style
      : { ...style, ...NativeSurfaceStyleNormalizer.normalize(webStyle, surfaceVariables, flow) };
  }

  static #combineShadows(
    boxShadow: string,
    fresnelRimShadow: string | null,
    focusRingShadow: string | null,
  ): string | undefined {
    const parts: string[] = [];
    if (focusRingShadow !== null && focusRingShadow.length > 0) {
      parts.push(focusRingShadow);
    }
    if (fresnelRimShadow !== null && fresnelRimShadow.length > 0) {
      parts.push(fresnelRimShadow);
    }
    if (boxShadow !== "none" && boxShadow.length > 0) {
      parts.push(boxShadow);
    }
    return parts.length > 0 ? parts.join(", ") : undefined;
  }

  static #buildNoiseSvgDataUri(grainScale: number): string {
    const freq = Number((0.65 / Math.max(0.25, grainScale)).toFixed(2));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="3" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  static #buildTransition(
    motion: ResolvedVolouxConfig["motion"],
    suppressTransform: boolean,
  ): string | undefined {
    if (motion.reducedMotion === "instant" || motion.durationScale <= 0) {
      return undefined;
    }
    const baseTiming = "var(--vx-motion-duration-base) var(--vx-motion-ease-standard)";
    const nonSpatial = suppressTransform
      ? ["background-color", "border-color", "box-shadow", "backdrop-filter"]
      : ["background-color", "border-color", "box-shadow", "opacity", "backdrop-filter"];
    const parts = nonSpatial.map((prop) => `${prop} ${baseTiming}`);
    if (!suppressTransform) {
      parts.push(
        "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
      );
    }
    return parts.join(", ");
  }

  static #assignDefinedEntries(
    target: CSSProperties,
    extraStyle: CSSProperties | Record<string, unknown>,
  ): CSSProperties {
    const definedEntries: Record<string, unknown> = {};
    const entries: ReadonlyArray<readonly [string, unknown]> = Object.entries(extraStyle);
    for (const [key, value] of entries) {
      if (value !== undefined) {
        definedEntries[key] = value;
      }
    }
    return Object.assign(target, definedEntries);
  }

  handlePointerEnter(
    element: HTMLElement | null,
    showSpotlight: boolean,
    enableTilt: boolean,
  ): void {
    if (showSpotlight) {
      this.model.setPointerHovering(true);
    }
    if (enableTilt && element !== null) {
      element.setAttribute("data-vx-tilting", "true");
    }
  }

  handlePointerMove(
    element: HTMLElement | null,
    clientX: number,
    clientY: number,
    rect: {
      readonly left: number;
      readonly top: number;
      readonly width: number;
      readonly height: number;
    },
    magnetism: number,
    options: {
      readonly showSpotlight: boolean;
      readonly useCssPointerAngle: boolean;
      readonly enableTilt: boolean;
    },
  ): void {
    if (options.enableTilt && element !== null) {
      element.setAttribute("data-vx-tilting", "true");
    }
    const computed = SurfaceFrameModel.computePointerVars(clientX, clientY, rect, magnetism);
    if (computed === null) {
      return;
    }
    this.#pendingPointer = computed;

    if (this.#rafId === null) {
      if (typeof globalThis.requestAnimationFrame === "function") {
        this.#rafId = globalThis.requestAnimationFrame(() => {
          this.#rafId = null;
          this.#flushPointerVars(element, options);
        });
      } else {
        this.#flushPointerVars(element, options);
      }
    }
  }

  handlePointerLeave(
    element: HTMLElement | null,
    options: {
      readonly trackPointer: boolean;
      readonly showSpotlight: boolean;
      readonly useCssPointerAngle: boolean;
      readonly enableTilt: boolean;
    },
  ): void {
    if (options.showSpotlight) {
      this.model.setPointerHovering(false);
    }
    if (!options.trackPointer) {
      return;
    }
    this.#cancelPendingRaf();
    this.#pendingPointer = null;
    if (element !== null) {
      if (options.enableTilt) {
        element.removeAttribute("data-vx-tilting");
        element.style.setProperty("--vx-rx", "0deg");
        element.style.setProperty("--vx-ry", "0deg");
      }
      if (options.showSpotlight) {
        element.style.setProperty("--vx-px", "50%");
        element.style.setProperty("--vx-py", "50%");
      }
      if (options.useCssPointerAngle) {
        element.style.removeProperty("--vx-angle");
      }
    }
  }

  protected override onUnmount(): void {
    this.#cancelPendingRaf();
    this.#pendingPointer = null;
  }

  #cancelPendingRaf(): void {
    if (this.#rafId !== null && typeof globalThis.cancelAnimationFrame === "function") {
      globalThis.cancelAnimationFrame(this.#rafId);
      this.#rafId = null;
    }
  }

  #flushPointerVars(
    element: HTMLElement | null,
    options: {
      readonly showSpotlight: boolean;
      readonly useCssPointerAngle: boolean;
      readonly enableTilt: boolean;
    },
  ): void {
    const pending = this.#pendingPointer;
    if (element === null || pending === null) {
      return;
    }
    if (options.showSpotlight) {
      element.style.setProperty("--vx-px", pending.px);
      element.style.setProperty("--vx-py", pending.py);
    }
    if (options.useCssPointerAngle) {
      element.style.setProperty("--vx-angle", pending.angle);
    }
    if (options.enableTilt) {
      element.style.setProperty("--vx-rx", pending.rx);
      element.style.setProperty("--vx-ry", pending.ry);
    }
  }
}
