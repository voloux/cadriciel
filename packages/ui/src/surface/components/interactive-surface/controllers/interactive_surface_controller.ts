import { BaseController, InputModalityController } from "@voloux/ui/core";
import { AudioContextController } from "@voloux/ui/motion";

import { InteractiveSurfaceModel } from "../models/interactive_surface_model.js";

import type { CSSProperties } from "react";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";

import type { SurfaceInteractionState } from "../../../types/surface_interaction_state.js";
import type { InteractiveSurfaceProps } from "../types/interactive_surface_props.js";
import type { InteractiveSurfaceState } from "../types/interactive_surface_state.js";
import type { MagnetOffset } from "../types/magnet_offset.js";
import type { SplitNativeStyles } from "../types/split_native_styles.js";
import type { SplitWebStyles } from "../types/split_web_styles.js";

export class InteractiveSurfaceController extends BaseController<
  InteractiveSurfaceState,
  InteractiveSurfaceModel
> {
  /**
   * Styles that size or place the control in its parent's layout. They belong on the outer element:
   * left on the inner frame, a margin would enlarge the click target and an `order`, `gridColumn`,
   * or `position` would be resolved against the control itself instead of its parent.
   */
  static readonly #HOISTED_LAYOUT_KEYS: ReadonlySet<string> = new Set([
    "width",
    "minWidth",
    "maxWidth",
    "flex",
    "flexGrow",
    "flexShrink",
    "flexBasis",
    "alignSelf",
    "justifySelf",
    "placeSelf",
    "order",
    "gridArea",
    "gridColumn",
    "gridColumnStart",
    "gridColumnEnd",
    "gridRow",
    "gridRowStart",
    "gridRowEnd",
    "position",
    "zIndex",
    "top",
    "right",
    "bottom",
    "left",
    // An inner element cannot hide the control or take it out of reach.
    "visibility",
    "pointerEvents",
  ]);
  static readonly #HOISTED_LAYOUT_PREFIX = /^(?:margin|inset)/u;
  /** Hoisted keys that can make the outer element larger than its content along the main axis. */
  static readonly #STRETCHING_KEYS: ReadonlySet<string> = new Set([
    "minWidth",
    "flex",
    "flexGrow",
    "flexBasis",
    "justifySelf",
    "placeSelf",
    "alignSelf",
    "inset",
    "insetInline",
  ]);

  readonly #rippleTimers = new Map<number, ReturnType<typeof globalThis.setTimeout>>();
  #hadPointerDown = false;
  #nextRippleId = 0;
  #moveRafId: number | null = null;
  #pendingMagnet: MagnetOffset | null = null;

  constructor(model: InteractiveSurfaceModel = new InteractiveSurfaceModel()) {
    super(model);
  }

  static deriveInteractionState(
    disabled: boolean | undefined,
    loading: boolean | undefined,
    hovered: boolean,
    pressed: boolean,
  ): SurfaceInteractionState {
    if (disabled === true) {
      return "disabled";
    }
    if (loading === true) {
      return "loading";
    }
    if (pressed) {
      return "press";
    }
    if (hovered) {
      return "hover";
    }
    return "rest";
  }

  static splitWebStyles(
    extraStyle: InteractiveSurfaceProps["style"],
    isBlock = false,
  ): SplitWebStyles {
    if (isBlock) {
      return InteractiveSurfaceController.#toBlockLayout(
        InteractiveSurfaceController.splitWebStyles(extraStyle),
      );
    }
    if (extraStyle === undefined) {
      return {
        buttonLayout: {},
        display: undefined,
        hasWidth: false,
        hasHeight: false,
        isStretchable: false,
        hasOverflow: false,
        strippedFrameStyle: undefined,
      };
    }
    const buttonLayout: Record<string, unknown> = {};
    const frame: Record<string, unknown> = {};
    let display: string | undefined;
    let hasWidth = false;
    let hasHeight = false;
    let hasOverflow = false;
    let hasFrame = false;

    const entries: ReadonlyArray<readonly [string, unknown]> = Object.entries(extraStyle);
    for (const [key, value] of entries) {
      if (value === undefined) {
        continue;
      }
      if (InteractiveSurfaceController.isLayoutStyle(key, value)) {
        buttonLayout[key] = value;
        hasWidth ||= key === "width";
        hasHeight ||= key === "height";
      } else {
        if (key === "display" && typeof value === "string") {
          display = value;
        } else if (key === "overflow") {
          hasOverflow = true;
        }
        frame[key] = value;
        hasFrame = true;
      }
    }
    return {
      buttonLayout,
      display,
      hasWidth,
      hasHeight,
      isStretchable: InteractiveSurfaceController.canStretch(buttonLayout),
      hasOverflow,
      strippedFrameStyle: hasFrame ? frame : undefined,
    };
  }

  /**
   * A `<button>` is only as wide as its content, even with `display: block`. The full width makes
   * up for that, and a content-based `flexBasis` keeps the control from claiming a whole row.
   */
  static #toBlockLayout(layout: SplitWebStyles): SplitWebStyles {
    const { buttonLayout, display, hasWidth } = layout;
    const hasOwnBasis = "flex" in buttonLayout || "flexBasis" in buttonLayout;
    return {
      ...layout,
      buttonLayout: {
        ...(hasWidth ? {} : { width: "100%" }),
        ...(hasWidth || hasOwnBasis ? {} : { flexBasis: "content" }),
        ...buttonLayout,
      },
      display: display ?? "flex",
      hasWidth: true,
    };
  }

  static splitNativeStyles(extraStyle: InteractiveSurfaceProps["style"]): SplitNativeStyles {
    if (extraStyle === undefined) {
      return { pressableStyle: undefined, frameStyle: undefined };
    }
    const pressable: Record<string, unknown> = {};
    const frame: Record<string, unknown> = {};
    let hasPressable = false;
    let hasFrame = false;

    const entries: ReadonlyArray<readonly [string, unknown]> = Object.entries(extraStyle);
    for (const [key, value] of entries) {
      if (value === undefined) {
        continue;
      }
      if (InteractiveSurfaceController.isLayoutStyle(key, value)) {
        pressable[key] = value;
        hasPressable = true;
        if (key === "height") {
          frame.flexGrow = 1;
          hasFrame = true;
        }
      } else {
        frame[key] = value;
        hasFrame = true;
      }
    }

    return {
      pressableStyle: hasPressable ? pressable : undefined,
      frameStyle: hasFrame ? frame : undefined,
    };
  }

  /**
   * The style of the outer element on React Native, which the frame fills. Like a `<button>`, it is
   * an inline box unless it is a block or has a display of its own.
   */
  static resolveNativeOuterStyle(
    { pressableStyle, frameStyle }: SplitNativeStyles,
    isBlock = false,
  ): Record<string, unknown> {
    return {
      display: isBlock ? "flex" : (frameStyle?.display ?? "inline-flex"),
      ...pressableStyle,
      flexDirection: "column",
    };
  }

  static buildButtonResetStyle(
    layout: SplitWebStyles,
    isNativelyDisabled: boolean,
    isLoading: boolean,
    magnetOffset: MagnetOffset,
    magnetism: number,
    reducedMotion: ResolvedVolouxConfig["motion"]["reducedMotion"],
    durationScale: number,
    hovered: boolean,
  ): CSSProperties {
    const hasMagnet = magnetOffset.x !== 0 || magnetOffset.y !== 0;
    let cursor: CSSProperties["cursor"] = "pointer";
    if (isNativelyDisabled) {
      cursor = "not-allowed";
    } else if (isLoading) {
      cursor = "progress";
    }
    const style: CSSProperties = {
      all: "unset",
      // The larger press area of `expandHitTarget` is placed relative to the button.
      position: "relative",
      display: layout.display ?? "inline-flex",
      boxSizing: "border-box",
      userSelect: "none",
      cursor,
    };
    Object.assign(style, layout.buttonLayout);
    if (hasMagnet) {
      style.transform = `translate3d(${magnetOffset.x}px, ${magnetOffset.y}px, 0)`;
    }
    if (magnetism > 0 && reducedMotion !== "instant" && durationScale > 0) {
      style.transition = hovered
        ? "transform 40ms linear"
        : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
    }
    return style;
  }

  static buildFrameStyle(
    layout: SplitWebStyles,
    pressEffect: string,
  ): CSSProperties | Record<string, unknown> | undefined {
    const needsOverflow = pressEffect === "ripple" && !layout.hasOverflow;
    const { buttonLayout, hasWidth, hasHeight, isStretchable } = layout;
    const isLimited = "minWidth" in buttonLayout || "maxWidth" in buttonLayout;
    if (!needsOverflow && !hasWidth && !hasHeight && !isStretchable && !isLimited) {
      return layout.strippedFrameStyle;
    }
    const base: Record<string, unknown> =
      layout.strippedFrameStyle !== undefined ? { ...layout.strippedFrameStyle } : {};
    // The painted surface fills whatever box the layout gives the outer element.
    if (hasWidth) {
      base.width = "100%";
    } else if (isStretchable) {
      base.flexGrow = 1;
    }
    if (isLimited) {
      base.minWidth = 0;
    }
    if (hasHeight) {
      base.height = "100%";
    }
    if (needsOverflow) {
      base.overflow = "hidden";
    }
    return base;
  }

  /**
   * Whether a style sizes or places a control among its neighbors, and so belongs on its outermost
   * element. Of the heights, only percentages do, because they resolve against the parent.
   */
  static isLayoutStyle(key: string, value: unknown): boolean {
    return (
      InteractiveSurfaceController.#HOISTED_LAYOUT_KEYS.has(key) ||
      InteractiveSurfaceController.#HOISTED_LAYOUT_PREFIX.test(key) ||
      (key === "height" && typeof value === "string" && value.endsWith("%")) ||
      (key === "display" && value === "none")
    );
  }

  /** Whether layout styles can make an element wider than its content. */
  static canStretch(layout: object): boolean {
    return (
      Object.keys(layout).some((key) => InteractiveSurfaceController.#STRETCHING_KEYS.has(key)) ||
      ("left" in layout && "right" in layout) ||
      ("insetInlineStart" in layout && "insetInlineEnd" in layout)
    );
  }

  static playAudioTick(profile: "subtle" | "tactile"): void {
    // One AudioContext for the whole page, shared with useTactileAudio (browsers cap live contexts).
    const ctx = AudioContextController.getSharedAudioContext();
    if (ctx === null) {
      return;
    }
    try {
      if (ctx.state === "suspended") {
        // A context created before the first user gesture stays suspended until resumed.
        void InteractiveSurfaceController.#resumeAudioContext(ctx);
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = profile === "tactile" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(profile === "tactile" ? 520 : 820, now);
      gain.gain.setValueAtTime(profile === "tactile" ? 0.045 : 0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (profile === "tactile" ? 0.024 : 0.016));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.03);
    } catch {
      // Ignore autoplay or headless audio restrictions
    }
  }

  static async #resumeAudioContext(ctx: AudioContext): Promise<void> {
    try {
      await ctx.resume();
    } catch {
      // Autoplay policy can still refuse; the tick is simply skipped.
    }
  }

  handlePointerEnter(isDisabled: boolean, onHoverChange?: (hovered: boolean) => void): void {
    if (isDisabled) {
      return;
    }
    this.model.setHovered(true);
    if (onHoverChange !== undefined) {
      onHoverChange(true);
    }
  }

  handleHoverOut(onHoverChange?: (hovered: boolean) => void): void {
    this.model.setHovered(false);
    if (onHoverChange !== undefined) {
      onHoverChange(false);
    }
  }

  handlePointerLeave(onHoverChange?: (hovered: boolean) => void): void {
    this.#hadPointerDown = false;
    this.#cancelMoveRaf();
    this.#pendingMagnet = null;
    this.model.resetPointerLeave();
    if (onHoverChange !== undefined) {
      onHoverChange(false);
    }
  }

  handlePressDown(isDisabled: boolean): boolean {
    if (isDisabled) {
      return false;
    }
    this.#hadPointerDown = true;
    this.model.setPressed(true);
    return true;
  }

  handlePressUp(): void {
    this.#hadPointerDown = false;
    this.model.setPressed(false);
  }

  handleKeyDown(isDisabled: boolean, key: string): void {
    this.#hadPointerDown = false;
    this.model.setKeyboardFocus(true);
    if (!isDisabled && (key === " " || key === "Enter")) {
      this.model.setPressed(true);
    }
  }

  handleKeyUp(key: string): void {
    if (key === " " || key === "Enter") {
      this.model.setPressed(false);
    }
  }

  spawnRipple(
    clientX: number,
    clientY: number,
    rect: {
      readonly left: number;
      readonly top: number;
      readonly width: number;
      readonly height: number;
    },
    rippleDurationMs: number,
  ): void {
    const size = Math.max(rect.width, rect.height, 40);
    const x = rect.width > 0 ? clientX - rect.left : size / 2;
    const y = rect.height > 0 ? clientY - rect.top : size / 2;
    this.#nextRippleId += 1;
    const id = this.#nextRippleId;
    const evicted = this.model.addRipple({ id, x, y, size });
    for (const item of evicted) {
      const oldTimer = this.#rippleTimers.get(item.id);
      if (oldTimer !== undefined) {
        globalThis.clearTimeout(oldTimer);
        this.#rippleTimers.delete(item.id);
      }
    }
    const timer = globalThis.setTimeout(() => {
      this.#rippleTimers.delete(id);
      this.model.removeRipple(id);
    }, rippleDurationMs);
    this.#rippleTimers.set(id, timer);
  }

  removeRipple(id: number): void {
    const timer = this.#rippleTimers.get(id);
    if (timer !== undefined) {
      globalThis.clearTimeout(timer);
      this.#rippleTimers.delete(id);
    }
    this.model.removeRipple(id);
  }

  scheduleMagnetMove(
    clientX: number,
    clientY: number,
    rect: {
      readonly left: number;
      readonly top: number;
      readonly width: number;
      readonly height: number;
    },
    magnetism: number,
  ): void {
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const nx = Math.max(-1, Math.min(1, (clientX - cx) / (rect.width / 2)));
    const ny = Math.max(-1, Math.min(1, (clientY - cy) / (rect.height / 2)));
    const maxShift = magnetism * 6;
    this.#pendingMagnet = {
      x: Number((nx * maxShift).toFixed(2)),
      y: Number((ny * maxShift).toFixed(2)),
    };
    if (this.#moveRafId === null) {
      if (typeof globalThis.requestAnimationFrame === "function") {
        this.#moveRafId = globalThis.requestAnimationFrame(() => {
          this.#moveRafId = null;
          this.#flushPendingMove();
        });
      } else {
        this.#flushPendingMove();
      }
    }
  }

  handleFocus(
    isBlocked: boolean,
    focusVisibility: string,
    onFocusChange?: (focused: boolean) => void,
    target?: unknown,
  ): void {
    if (isBlocked) {
      return;
    }
    // Focus also arrives without a press on this element, for example when a dialog closed with the
    // mouse returns focus to its trigger, so the shared input modality has to agree as well.
    const shouldShowRing =
      focusVisibility === "always" ||
      (!this.#hadPointerDown && InputModalityController.shouldShowFocusVisible(target));
    this.model.setKeyboardFocus(
      !this.#hadPointerDown && InputModalityController.getModality() !== "pointer",
    );
    this.#hadPointerDown = false;
    this.model.setFocusVisible(shouldShowRing);
    if (onFocusChange !== undefined) {
      onFocusChange(true);
    }
  }

  handleBlur(onFocusChange?: (focused: boolean) => void): void {
    this.#hadPointerDown = false;
    this.model.resetBlur();
    if (onFocusChange !== undefined) {
      onFocusChange(false);
    }
  }

  protected override onUnmount(): void {
    for (const timer of this.#rippleTimers.values()) {
      globalThis.clearTimeout(timer);
    }
    this.#rippleTimers.clear();
    this.#cancelMoveRaf();
    this.#pendingMagnet = null;
  }

  #cancelMoveRaf(): void {
    if (this.#moveRafId !== null && typeof globalThis.cancelAnimationFrame === "function") {
      globalThis.cancelAnimationFrame(this.#moveRafId);
      this.#moveRafId = null;
    }
  }

  #flushPendingMove(): void {
    const pending = this.#pendingMagnet;
    this.#pendingMagnet = null;
    if (pending === null) {
      return;
    }
    this.model.setMagnetOffset(pending);
  }
}
