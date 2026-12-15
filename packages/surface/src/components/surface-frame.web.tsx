import { useCallback, useContext, useEffect, useMemo, useRef } from "react";

import { ConcentricRadiusContext } from "../context/concentric-radius-context.js";
import { useVolouxContext } from "../hooks/use-voloux-context.js";
import { resolveSurfaceRecipe } from "../styles/resolve-surface-recipe.js";

import type { CSSProperties, PointerEvent, ReactElement } from "react";

import type { ResolvedVolouxConfig } from "@voloux/config";

import type { SurfaceFrameProps } from "../types/surface-frame-props.js";
import type { SurfaceRecipe } from "../types/surface-recipe.js";

function combineShadows(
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

function buildNoiseSvgDataUri(grainScale: number): string {
  const freq = Number((0.65 / Math.max(0.25, grainScale)).toFixed(2));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="3" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function buildTransition(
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

function assignDefinedEntries(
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

const MAX_TILT_DEG = 3.5;

interface PendingPointerVars {
  readonly px: string;
  readonly py: string;
  readonly rx: string;
  readonly ry: string;
}

function buildSurfaceStyle(
  recipe: SurfaceRecipe,
  motion: ResolvedVolouxConfig["motion"],
  padding: number | undefined,
  suppressTransform: boolean,
  enableTilt: boolean,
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
    style.backgroundImage = recipe.specularGradient;
  }

  const combinedShadow = combineShadows(
    recipe.boxShadow,
    recipe.fresnelRimGradient,
    recipe.focusRingShadow,
  );
  if (combinedShadow !== undefined) {
    style.boxShadow = combinedShadow;
  }

  const transition = buildTransition(motion, suppressTransform);
  if (transition !== undefined) {
    style.transition = transition;
  }

  if (!suppressTransform) {
    const transforms: string[] = [];
    if (enableTilt) {
      transforms.push("perspective(800px) rotateX(var(--vx-rx, 0deg)) rotateY(var(--vx-ry, 0deg))");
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

    if (recipe.opacity < 1) {
      style.opacity = recipe.opacity;
    }
  }

  if (extraStyle !== undefined) {
    return assignDefinedEntries(style, extraStyle);
  }
  return style;
}

export function SurfaceFrame(props: SurfaceFrameProps): ReactElement {
  const { config, tokens, scheme, reducedTransparency } = useVolouxContext();
  const parentRadius = useContext(ConcentricRadiusContext);

  const tier = props.tier ?? "base";
  const emphasis = props.emphasis ?? "soft";
  const tone = props.tone ?? "neutral";
  const state = props.state ?? "rest";
  const suppressTransform = props.suppressTransform === true;

  const showSpotlight =
    config.surface.refraction.specularIntensity > 0 &&
    config.surface.refraction.lightAngle === "pointer-reactive" &&
    !reducedTransparency &&
    emphasis !== "ghost";

  const enableTilt =
    props.tilt === true &&
    config.interaction.hover.magnetism > 0 &&
    config.motion.reducedMotion !== "instant";

  const showSheen =
    props.sheen === true && state === "hover" && config.motion.reducedMotion !== "instant";

  const trackPointer = showSpotlight || enableTilt;
  const elementRef = useRef<HTMLElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingPointerRef = useRef<PendingPointerVars | null>(null);

  useEffect(
    () => () => {
      if (rafRef.current !== null && typeof globalThis.cancelAnimationFrame === "function") {
        globalThis.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    },
    [],
  );

  const flushPointerVars = useCallback((): void => {
    const el = elementRef.current;
    const pending = pendingPointerRef.current;
    if (el === null || pending === null) {
      return;
    }
    if (showSpotlight) {
      el.style.setProperty("--vx-px", pending.px);
      el.style.setProperty("--vx-py", pending.py);
    }
    if (enableTilt) {
      el.style.setProperty("--vx-rx", pending.rx);
      el.style.setProperty("--vx-ry", pending.ry);
    }
  }, [enableTilt, showSpotlight]);

  const { magnetism } = config.interaction.hover;

  const handlePointerEnter = useCallback((): void => {
    if (!enableTilt) {
      return;
    }
    const el = elementRef.current;
    if (el !== null) {
      el.dataset.vxTilting = "true";
    }
  }, [enableTilt]);

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLElement>): void => {
      if (!trackPointer) {
        return;
      }
      if (enableTilt && elementRef.current !== null) {
        elementRef.current.dataset.vxTilting = "true";
      }
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return;
      }
      const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
      const px = `${(nx * 100).toFixed(1)}%`;
      const py = `${(ny * 100).toFixed(1)}%`;

      const tiltScale = Math.min(1, magnetism);
      const dx = (nx - 0.5) * 2;
      const dy = (ny - 0.5) * 2;
      const rxVal = Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, -dy * MAX_TILT_DEG * tiltScale));
      const ryVal = Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, dx * MAX_TILT_DEG * tiltScale));

      pendingPointerRef.current = {
        px,
        py,
        rx: `${rxVal.toFixed(2)}deg`,
        ry: `${ryVal.toFixed(2)}deg`,
      };

      if (rafRef.current === null) {
        if (typeof globalThis.requestAnimationFrame === "function") {
          rafRef.current = globalThis.requestAnimationFrame(() => {
            rafRef.current = null;
            flushPointerVars();
          });
        } else {
          flushPointerVars();
        }
      }
    },
    [enableTilt, flushPointerVars, magnetism, trackPointer],
  );

  const handlePointerLeave = useCallback((): void => {
    if (!trackPointer) {
      return;
    }
    if (rafRef.current !== null && typeof globalThis.cancelAnimationFrame === "function") {
      globalThis.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    pendingPointerRef.current = null;
    const el = elementRef.current;
    if (el !== null) {
      if (enableTilt) {
        delete el.dataset.vxTilting;
        el.style.setProperty("--vx-rx", "0deg");
        el.style.setProperty("--vx-ry", "0deg");
      }
      if (showSpotlight) {
        el.style.setProperty("--vx-px", "50%");
        el.style.setProperty("--vx-py", "50%");
      }
    }
  }, [enableTilt, showSpotlight, trackPointer]);

  const recipe = useMemo(
    () =>
      resolveSurfaceRecipe(tokens, {
        tier,
        emphasis,
        tone,
        state,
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
      scheme,
      reducedTransparency,
      props.pointerAngle,
      props.radius,
      props.padding,
      parentRadius,
    ],
  );

  const computedStyle = useMemo(
    () =>
      buildSurfaceStyle(
        recipe,
        config.motion,
        props.padding,
        suppressTransform,
        enableTilt,
        props.style,
      ),
    [recipe, config.motion, props.padding, suppressTransform, enableTilt, props.style],
  );

  const noiseStyle = useMemo<CSSProperties | null>(() => {
    if (recipe.noiseOpacity <= 0) {
      return null;
    }
    return {
      position: "absolute",
      inset: 0,
      borderRadius: "inherit",
      pointerEvents: "none",
      opacity: recipe.noiseOpacity,
      backgroundImage: buildNoiseSvgDataUri(recipe.grainScale),
      backgroundRepeat: "repeat",
    };
  }, [recipe.noiseOpacity, recipe.grainScale]);

  const spotlightStyle = useMemo<CSSProperties | null>(() => {
    if (!showSpotlight) {
      return null;
    }
    const peakAlpha = Math.min(
      0.28,
      Math.max(0.06, config.surface.refraction.specularIntensity * 0.25),
    );
    const highlightColor =
      scheme === "dark"
        ? `rgba(255, 255, 255, ${peakAlpha.toFixed(3)})`
        : `rgba(255, 255, 255, ${(peakAlpha * 1.15).toFixed(3)})`;
    return {
      position: "absolute",
      inset: 0,
      borderRadius: "inherit",
      pointerEvents: "none",
      backgroundImage: `radial-gradient(240px circle at var(--vx-px, 50%) var(--vx-py, 50%), ${highlightColor}, transparent 70%)`,
    };
  }, [showSpotlight, config.surface.refraction.specularIntensity, scheme]);

  const sheenStyle = useMemo<CSSProperties | null>(() => {
    if (!showSheen) {
      return null;
    }
    const sheenColor =
      scheme === "dark" ? "rgba(255, 255, 255, 0.22)" : "rgba(255, 255, 255, 0.36)";
    const durationMs = Math.round(650 * config.motion.durationScale);
    return {
      position: "absolute",
      inset: 0,
      borderRadius: "inherit",
      pointerEvents: "none",
      backgroundImage: `linear-gradient(105deg, transparent 25%, ${sheenColor} 50%, transparent 75%)`,
      animation: `vx-glint ${durationMs}ms ease-out 1 both`,
    };
  }, [showSheen, scheme, config.motion.durationScale]);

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

  return (
    <Tag
      ref={assignRef}
      className={props.className}
      data-testid={props.testID}
      data-vx-emphasis={emphasis}
      data-vx-inner-radius={String(recipe.innerRadius)}
      data-vx-radius={String(recipe.borderRadius)}
      data-vx-state={state}
      data-vx-surface={tier}
      id={props.id}
      onPointerEnter={enableTilt ? handlePointerEnter : undefined}
      onPointerLeave={trackPointer ? handlePointerLeave : undefined}
      onPointerMove={trackPointer ? handlePointerMove : undefined}
      role={props.role}
      style={computedStyle}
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
      <ConcentricRadiusContext value={recipe.innerRadius}>{props.children}</ConcentricRadiusContext>
    </Tag>
  );
}
