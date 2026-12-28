import { useCallback, useContext, useMemo, useRef } from "react";

import { NativeScrollStyleResolver, useMvcController } from "@voloux/ui/core";

import { ConcentricRadiusContext } from "../../../context/concentric_radius_context.js";
import { SurfaceBackdropContext } from "../../../context/surface_backdrop_context.js";
import { VolouxContext } from "../../../context/voloux_context.js";
import { SurfaceContentController } from "../../../controllers/surface_content_controller.js";
import { useVolouxContext } from "../../../hooks/use-voloux-context/index.js";
import { BackdropColorResolver } from "../../../utils/backdrop_color_resolver.js";
import { SurfaceFrameController } from "../controllers/surface_frame_controller.js";

import type { PointerEvent, ReactElement } from "react";

import type { SurfaceFrameProps } from "../types/surface_frame_props.js";
import type { SurfaceFrameState } from "../types/surface_frame_state.js";

export function SurfaceFrame(props: SurfaceFrameProps): ReactElement {
  const context = useVolouxContext();
  const { activeTokens, config, tokens, scheme, reducedTransparency } = context;
  const parentRadius = useContext(ConcentricRadiusContext);
  const behind = useContext(SurfaceBackdropContext) ?? activeTokens.canvas;
  const [frameState, frameController] = useMvcController<SurfaceFrameState, SurfaceFrameController>(
    () => new SurfaceFrameController(),
  );

  const tier = props.tier ?? "base";
  const emphasis = props.emphasis ?? "soft";
  const tone = props.tone ?? "neutral";
  const state = props.state ?? "rest";
  const suppressTransform = props.suppressTransform === true;
  const { fill } = props;
  const contentContext = SurfaceContentController.resolveContext(context, {
    tier,
    emphasis,
    tone,
    selected: props.selected === true || state === "selected",
    fill,
    backdrop: behind,
  });
  const contentTokens = contentContext === context ? null : contentContext.activeTokens;
  const emitsContentVars = props.emitContentVars !== false;

  const showSpotlight =
    config.surface.refraction.specularIntensity > 0 &&
    config.surface.refraction.lightAngle === "pointer-reactive" &&
    !reducedTransparency &&
    emphasis !== "ghost" &&
    tier !== "canvas" &&
    tier !== "recessed" &&
    state !== "disabled";

  const useCssPointerAngle =
    config.surface.refraction.lightAngle === "pointer-reactive" &&
    props.pointerAngle === undefined &&
    !reducedTransparency &&
    emphasis !== "ghost" &&
    tier !== "canvas" &&
    tier !== "recessed" &&
    state !== "disabled";

  const enableTilt =
    props.tilt === true &&
    config.interaction.hover.magnetism > 0 &&
    config.motion.reducedMotion !== "instant";

  const showSheen =
    props.sheen === true && state === "hover" && config.motion.reducedMotion !== "instant";

  const trackPointer = showSpotlight || useCssPointerAngle || enableTilt;
  const elementRef = useRef<HTMLElement | null>(null);
  const { magnetism } = config.interaction.hover;

  const handlePointerEnter = useCallback(
    (event: PointerEvent<HTMLElement>): void => {
      if (event.pointerType === "touch") {
        return;
      }
      frameController.handlePointerEnter(elementRef.current, showSpotlight, enableTilt);
    },
    [frameController, enableTilt, showSpotlight],
  );

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLElement>): void => {
      if (!trackPointer || event.pointerType === "touch") {
        return;
      }
      const rect = event.currentTarget.getBoundingClientRect();
      frameController.handlePointerMove(
        elementRef.current,
        event.clientX,
        event.clientY,
        rect,
        magnetism,
        { showSpotlight, useCssPointerAngle, enableTilt },
      );
    },
    [frameController, enableTilt, magnetism, showSpotlight, trackPointer, useCssPointerAngle],
  );

  const handlePointerLeave = useCallback(
    (event: PointerEvent<HTMLElement>): void => {
      if (event.pointerType === "touch") {
        return;
      }
      frameController.handlePointerLeave(elementRef.current, {
        trackPointer,
        showSpotlight,
        useCssPointerAngle,
        enableTilt,
      });
    },
    [frameController, enableTilt, showSpotlight, trackPointer, useCssPointerAngle],
  );

  const recipe = useMemo(
    () =>
      SurfaceFrameController.resolveRecipe(tokens, {
        tier,
        emphasis,
        tone,
        state,
        focused: props.focused,
        invalid: props.invalid,
        selected: props.selected,
        elevated: props.elevated,
        backdrop: behind,
        distinct: props.distinct,
        opaque: props.opaque,
        scheme,
        reducedTransparency,
        pointerAngle: props.pointerAngle,
        radius: props.radius,
        padding: props.padding,
        parentRadius: parentRadius ?? undefined,
      }),
    [
      tokens,
      tier,
      emphasis,
      tone,
      state,
      props.focused,
      props.invalid,
      props.selected,
      props.elevated,
      behind,
      props.distinct,
      props.opaque,
      scheme,
      reducedTransparency,
      props.pointerAngle,
      props.radius,
      props.padding,
      parentRadius,
    ],
  );

  const fillInk =
    fill !== undefined && contentTokens !== null ? contentTokens.foreground : undefined;
  const surfaceStyle = useMemo(
    () =>
      SurfaceFrameController.buildWebSurfaceStyle(
        recipe,
        config.motion,
        state,
        props.padding,
        suppressTransform,
        enableTilt,
        useCssPointerAngle,
        SurfaceFrameController.withFill(props.style, fill, fillInk),
      ),
    [
      recipe,
      config.motion,
      state,
      props.padding,
      suppressTransform,
      enableTilt,
      useCssPointerAngle,
      props.style,
      fill,
      fillInk,
    ],
  );

  const contentBackdrop = useMemo(
    () => BackdropColorResolver.flatten(surfaceStyle.backgroundColor, behind),
    [surfaceStyle.backgroundColor, behind],
  );

  const { contrast } = config.color;
  const computedStyle = useMemo(
    () =>
      emitsContentVars
        ? {
            ...SurfaceFrameController.buildContentVars({
              fill: surfaceStyle.backgroundColor,
              backdrop: contentBackdrop,
              activeTokens,
              contentTokens,
              contrast,
            }),
            ...surfaceStyle,
          }
        : surfaceStyle,
    [emitsContentVars, surfaceStyle, contentBackdrop, activeTokens, contentTokens, contrast],
  );

  const noiseStyle = useMemo(() => SurfaceFrameController.buildNoiseStyle(recipe), [recipe]);

  const spotlightStyle = useMemo(
    () =>
      SurfaceFrameController.buildSpotlightStyle(
        showSpotlight,
        config.surface.refraction.specularIntensity,
        scheme,
        frameState.pointerHovering,
      ),
    [
      showSpotlight,
      config.surface.refraction.specularIntensity,
      scheme,
      frameState.pointerHovering,
    ],
  );

  const sheenStyle = useMemo(
    () => SurfaceFrameController.buildSheenStyle(showSheen, scheme, config.motion.durationScale),
    [showSheen, scheme, config.motion.durationScale],
  );

  const { ref } = props;
  const assignRef = useCallback(
    (node: HTMLElement | null): void => {
      elementRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [ref],
  );

  const Tag = props.as ?? "div";
  const isScroller = NativeScrollStyleResolver.resolveAxis(props.style ?? {}) !== undefined;
  const isFocusable = props.tabIndex !== undefined || isScroller;
  const hasOverlays = noiseStyle !== null || spotlightStyle !== null || sheenStyle !== null;

  return (
    <Tag
      ref={assignRef}
      aria-describedby={props.ariaDescribedBy}
      aria-errormessage={props.ariaErrorMessage}
      aria-invalid={props.ariaInvalid === true ? true : undefined}
      aria-label={props.ariaLabel}
      aria-labelledby={props.ariaLabelledBy}
      className={props.className}
      data-testid={props.testID}
      data-vx-emphasis={emphasis}
      data-vx-focus-ring={isFocusable ? "outside" : undefined}
      data-vx-glass={SurfaceFrameController.isGlass(surfaceStyle) ? "true" : undefined}
      data-vx-inner-radius={String(recipe.innerRadius)}
      data-vx-radius={String(recipe.borderRadius)}
      data-vx-scroll-column={
        NativeScrollStyleResolver.isScrollingColumn(props.style ?? {}) ? "true" : undefined
      }
      data-vx-scrollbar={isScroller ? config.layout.scrollbar : undefined}
      data-vx-state={state}
      data-vx-surface={tier}
      id={props.id}
      onPointerEnter={trackPointer ? handlePointerEnter : undefined}
      onPointerLeave={trackPointer ? handlePointerLeave : undefined}
      onPointerMove={trackPointer ? handlePointerMove : undefined}
      role={props.role}
      style={computedStyle}
      tabIndex={props.tabIndex}
    >
      {hasOverlays ? (
        <span
          aria-hidden="true"
          data-vx-overlays="true"
          style={SurfaceFrameController.OVERLAY_CLIP_STYLE}
        >
          {noiseStyle !== null ? (
            <span aria-hidden="true" data-vx-noise="true" style={noiseStyle} />
          ) : null}
          {spotlightStyle !== null ? (
            <span aria-hidden="true" data-vx-spotlight="true" style={spotlightStyle} />
          ) : null}
          {sheenStyle !== null ? (
            <span aria-hidden="true" data-vx-sheen="true" style={sheenStyle} />
          ) : null}
        </span>
      ) : null}
      <VolouxContext value={contentContext}>
        <ConcentricRadiusContext value={recipe.innerRadius}>
          <SurfaceBackdropContext value={contentBackdrop}>{props.children}</SurfaceBackdropContext>
        </ConcentricRadiusContext>
      </VolouxContext>
    </Tag>
  );
}
