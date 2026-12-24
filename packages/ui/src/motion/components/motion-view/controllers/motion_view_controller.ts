import { defaultMotionProfiles } from "@voloux/ui/config";

import { BaseController, WebStyleNormalizer } from "../../../../core/mvc/index.js";
import { MotionTimingController } from "../../../controllers/motion_timing_controller.js";
import { MotionViewModel } from "../models/motion_view_model.js";

import type { CSSProperties } from "react";

import type { MotionConfigContextValue } from "../../../types/motion_config_context_value.js";
import type { SpringConfig } from "../../../types/spring_config.js";
import type { MotionViewProps } from "../types/motion_view_props.js";
import type { MotionViewState } from "../types/motion_view_state.js";

export class MotionViewController extends BaseController<MotionViewState, MotionViewModel> {
  static readonly #DEFAULT_OPACITY_DURATION_MS = 160;

  static readonly #WEB_ONLY_STYLE_KEYS: ReadonlySet<string> = new Set([
    "animation",
    "animationDelay",
    "animationFillMode",
    "animationPlayState",
    "transformOrigin",
    "clipPath",
    "filter",
    "gridTemplateColumns",
    "gridTemplateRows",
    "borderInlineEndStyle",
    "borderInlineStartStyle",
    "borderTopStyle",
    "borderBottomStyle",
    "borderLeftStyle",
    "borderRightStyle",
    "verticalAlign",
    "visibility",
    "perspective",
    "scrollBehavior",
    "touchAction",
    "whiteSpace",
    "userSelect",
    "cursor",
    "boxSizing",
    "outline",
    "outlineOffset",
    "wordBreak",
    "textOverflow",
    "scrollbarWidth",
    "boxShadow",
    "backdropFilter",
    "WebkitBackdropFilter",
    "backgroundImage",
    "transition",
    "transitionDelay",
    "willChange",
  ]);

  constructor(options: {
    readonly props: MotionViewProps;
    readonly motionConfig: MotionConfigContextValue | null;
    readonly systemReducedMotion: boolean;
    readonly allowCssInitial: boolean;
    readonly supportsCssMotion?: boolean | undefined;
  }) {
    const derived = MotionViewController.deriveState(options);
    super(new MotionViewModel({ ...derived, hasEntered: !derived.shouldAnimateInitial }));
  }

  static deriveState(options: {
    readonly props: MotionViewProps;
    readonly motionConfig: MotionConfigContextValue | null;
    readonly systemReducedMotion: boolean;
    readonly allowCssInitial: boolean;
    readonly supportsCssMotion?: boolean | undefined;
  }): Omit<MotionViewState, "hasEntered"> {
    const { props, motionConfig, systemReducedMotion, allowCssInitial, supportsCssMotion } =
      options;
    const resolvedTier = props.tier ?? "standard";
    const configSpring = props.spring ?? motionConfig?.springs?.[resolvedTier];
    const resolvedSpring = configSpring ?? defaultMotionProfiles.fluid.springs[resolvedTier];
    const resolvedDurationScale = props.durationScale ?? motionConfig?.durationScale;
    const resolvedReducedMotion = props.reducedMotion ?? motionConfig?.reducedMotion;

    const timing = MotionTimingController.resolveMotionTiming({
      spring: configSpring,
      tier: resolvedTier,
      durationScale: resolvedDurationScale,
      reducedMotion: resolvedReducedMotion,
      systemReducedMotion,
    });

    const resolvedSupportsCssMotion =
      supportsCssMotion ?? MotionTimingController.supportsCssMotion();

    const shouldAnimateInitial =
      allowCssInitial &&
      props.initial !== undefined &&
      timing.mode !== "instant" &&
      resolvedSupportsCssMotion;

    return { shouldAnimateInitial, timing, resolvedSpring, resolvedDurationScale };
  }

  static buildTransformValue(
    translateX: number | undefined,
    translateY: number | undefined,
    scale: number | undefined,
    scaleX: number | undefined,
    scaleY: number | undefined,
    rotate: number | undefined,
  ): string | undefined {
    const hasAnyTransform =
      translateX !== undefined ||
      translateY !== undefined ||
      scale !== undefined ||
      scaleX !== undefined ||
      scaleY !== undefined ||
      rotate !== undefined;

    if (!hasAnyTransform) {
      return undefined;
    }

    const x = translateX ?? 0;
    const y = translateY ?? 0;
    const s = scale ?? 1;
    const sx = scaleX ?? 1;
    const sy = scaleY ?? 1;
    const rot = rotate ?? 0;

    const scalePart =
      scaleX !== undefined || scaleY !== undefined
        ? `scale3d(${String(s * sx)}, ${String(s * sy)}, 1)`
        : `scale(${String(s)})`;

    return `translate3d(${String(x)}px, ${String(y)}px, 0) rotate(${String(rot)}deg) ${scalePart}`;
  }

  static buildWebStyle(props: MotionViewProps, state: Readonly<MotionViewState>): CSSProperties {
    const {
      scale,
      scaleX,
      scaleY,
      rotate,
      delayMs,
      opacity,
      translateX,
      translateY,
      initial,
      style,
    } = props;

    const isInitialFrame = !state.hasEntered && state.shouldAnimateInitial && initial !== undefined;
    const activeOpacity = isInitialFrame ? (initial.opacity ?? opacity) : opacity;
    const activeScale = isInitialFrame ? (initial.scale ?? scale) : scale;
    const activeTranslateX = isInitialFrame ? (initial.translateX ?? translateX) : translateX;
    const activeTranslateY = isInitialFrame ? (initial.translateY ?? translateY) : translateY;
    const activeRotate = isInitialFrame ? (initial.rotate ?? rotate) : rotate;

    const base: CSSProperties = {};

    if (activeOpacity !== undefined) {
      base.opacity = activeOpacity;
    }

    const transform = MotionViewController.buildTransformValue(
      activeTranslateX,
      activeTranslateY,
      activeScale,
      scaleX,
      scaleY,
      activeRotate,
    );
    if (transform !== undefined) {
      base.transform = transform;
    }

    if (isInitialFrame || state.timing.mode === "instant") {
      base.transition = "none";
    } else if (state.timing.mode === "fade") {
      base.transition = `opacity ${String(state.timing.durationMs)}ms ${state.timing.cssTimingFunction}`;
    } else {
      const opacityDurationMs = Math.round(
        MotionViewController.#DEFAULT_OPACITY_DURATION_MS * (state.resolvedDurationScale ?? 1),
      );
      base.transition = `transform ${String(state.timing.durationMs)}ms ${state.timing.cssTimingFunction}, opacity ${String(opacityDurationMs)}ms ease-out`;
    }

    if (
      delayMs !== undefined &&
      delayMs > 0 &&
      state.timing.mode !== "instant" &&
      !isInitialFrame
    ) {
      base.transitionDelay = `${String(delayMs)}ms`;
    }

    return style !== undefined ? WebStyleNormalizer.normalize({ ...style, ...base }) : base;
  }

  static cleanNativeStyle(
    style: CSSProperties | Readonly<Record<string, unknown>> | undefined,
  ): Record<string, unknown> | undefined {
    if (style === undefined) {
      return undefined;
    }

    const cleaned: Record<string, unknown> = {};
    const entries: ReadonlyArray<readonly [string, unknown]> = Object.entries(style);

    for (const [key, value] of entries) {
      if (value === undefined || MotionViewController.#WEB_ONLY_STYLE_KEYS.has(key)) {
        continue;
      }
      if (key === "display" && value !== "flex" && value !== "none") {
        continue;
      }
      if (key === "position" && (value === "fixed" || value === "sticky")) {
        continue;
      }
      if (key === "overflow" && value === "auto") {
        continue;
      }
      if (key === "borderStyle" && value === "none") {
        continue;
      }
      if (key === "transform" && typeof value === "string") {
        continue;
      }
      cleaned[key] = value;
    }

    return cleaned;
  }

  static computeScaledSpring(
    spring: SpringConfig,
    durationScale: number | undefined,
  ): { readonly stiffness: number; readonly damping: number; readonly mass: number } {
    const scaleFactor = durationScale !== undefined && durationScale > 0 ? durationScale : 1;
    return {
      stiffness: spring.stiffness / (scaleFactor * scaleFactor),
      damping: spring.damping / scaleFactor,
      mass: spring.mass,
    };
  }

  sync(options: {
    readonly props: MotionViewProps;
    readonly motionConfig: MotionConfigContextValue | null;
    readonly systemReducedMotion: boolean;
    readonly allowCssInitial: boolean;
    readonly supportsCssMotion?: boolean | undefined;
  }): void {
    this.model.syncDerived(MotionViewController.deriveState(options));
  }

  buildWebStyle(props: MotionViewProps): CSSProperties {
    return MotionViewController.buildWebStyle(props, this.model.getState());
  }

  protected override onMount(): void {
    const state = this.model.getState();
    if (state.hasEntered || !state.shouldAnimateInitial) {
      return;
    }

    if (typeof globalThis.requestAnimationFrame !== "function") {
      return;
    }

    const rafId = globalThis.requestAnimationFrame(() => {
      this.model.markEntered();
    });

    this.registerDisposable(() => {
      if (typeof globalThis.cancelAnimationFrame === "function") {
        globalThis.cancelAnimationFrame(rafId);
      }
    });
  }
}
