import { Fragment, useContext, useMemo } from "react";

import { VolouxContext } from "@voloux/ui/surface";

import { bootstrapIconPaths } from "../constants/bootstrap-icon-paths.js";
import { IconAdapterContext } from "../context/icon-adapter-context.js";
import { IconDefaultsContext } from "../context/icon-defaults-context.js";

import type { CSSProperties, ReactElement } from "react";

import type { IconProps } from "../types/icon-props.js";
import type { IconSize } from "../types/icon-size.js";

const DEFAULT_SIZE = 16;
const DEFAULT_COLOR = "currentColor";

const ICON_SIZE_SCALE: Readonly<Record<"xs" | "sm" | "md" | "lg" | "xl", number>> = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 24,
};

function resolveIconSize(size: IconSize | undefined, fallbackSize: number): number {
  if (size === undefined) {
    return fallbackSize;
  }
  if (typeof size === "number") {
    return size;
  }
  return ICON_SIZE_SCALE[size];
}

function buildTransformString(
  rotate: number | undefined,
  flip: "horizontal" | "vertical" | "both" | undefined,
  mirrorInRtl: boolean | undefined,
  isRtl: boolean,
  existingTransform: string | undefined,
): string | undefined {
  const parts: string[] = [];
  if (existingTransform !== undefined && existingTransform.length > 0) {
    parts.push(existingTransform);
  }
  if (rotate !== undefined && rotate !== 0) {
    parts.push(`rotate(${String(rotate)}deg)`);
  }
  const baseFlipX = flip === "horizontal" || flip === "both";
  const flipX = mirrorInRtl === true && isRtl ? !baseFlipX : baseFlipX;
  const flipY = flip === "vertical" || flip === "both";

  if (flipX && flipY) {
    parts.push("scale(-1, -1)");
  } else if (flipX) {
    parts.push("scaleX(-1)");
  } else if (flipY) {
    parts.push("scaleY(-1)");
  }

  return parts.length > 0 ? parts.join(" ") : undefined;
}

function prefersSystemReducedMotion(): boolean {
  if (typeof globalThis.matchMedia !== "function") {
    return false;
  }
  return globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function Icon(props: IconProps): ReactElement {
  const adapter = useContext(IconAdapterContext);
  const explicitDefaults = useContext(IconDefaultsContext);
  const volouxCtx = useContext(VolouxContext);

  const fallbackSize =
    explicitDefaults?.defaultSize ?? volouxCtx?.config.icons.defaultSize ?? DEFAULT_SIZE;
  const size = resolveIconSize(props.size, fallbackSize);

  let color = DEFAULT_COLOR;
  if (props.color !== undefined) {
    color = props.color;
  } else if (props.tone !== undefined && volouxCtx !== null) {
    color =
      props.tone === "neutral"
        ? volouxCtx.activeTokens.foregroundMuted
        : volouxCtx.activeTokens.ramps[props.tone].step11;
  } else if (explicitDefaults?.color !== undefined) {
    color = explicitDefaults.color;
  }

  const isRtl = volouxCtx?.config.layout.direction === "rtl";
  const isMotionReduced =
    volouxCtx?.config.motion.profile === "instant" ||
    volouxCtx?.config.motion.reducedMotion === "instant" ||
    prefersSystemReducedMotion();

  const mergedStyle = useMemo<CSSProperties | undefined>(() => {
    const transform = buildTransformString(
      props.rotate,
      props.flip,
      props.mirrorInRtl,
      isRtl,
      props.style?.transform,
    );
    const shouldSpin = props.spin === true && !isMotionReduced;
    const animation = shouldSpin
      ? (props.style?.animation ?? "vx-spin 1s linear infinite")
      : props.style?.animation;

    if (props.style === undefined && transform === undefined && animation === undefined) {
      return undefined;
    }

    const base: CSSProperties = props.style !== undefined ? { ...props.style } : {};
    if (transform !== undefined) {
      base.transform = transform;
    }
    if (animation !== undefined) {
      base.animation = animation;
    }
    return base;
  }, [
    props.style,
    props.rotate,
    props.flip,
    props.mirrorInRtl,
    isRtl,
    props.spin,
    isMotionReduced,
  ]);

  if (adapter !== null) {
    return (
      <Fragment>
        {adapter.renderIcon({
          name: props.name,
          size,
          color,
          strokeWidth: 0,
          lineCap: "round",
          ariaLabel: props.ariaLabel,
          testId: props.testId,
        })}
      </Fragment>
    );
  }

  const entries = bootstrapIconPaths[props.name];
  const isDecorative = props.ariaLabel === undefined;
  const seenKeys = new Map<string, number>();

  return (
    <svg
      aria-hidden={isDecorative ? true : undefined}
      aria-label={props.ariaLabel}
      data-testid={props.testId}
      data-vx-icon={props.name}
      data-vx-icon-set="bootstrap"
      fill={color}
      focusable={isDecorative ? "false" : undefined}
      height={size}
      role={isDecorative ? undefined : "img"}
      style={mergedStyle}
      viewBox="0 0 16 16"
      width={size}
    >
      {entries.map((entry) => {
        const d = typeof entry === "string" ? entry : entry[0];
        const fillRule = typeof entry === "string" ? undefined : entry[1];
        const fillOpacity = typeof entry === "string" ? undefined : entry[2];
        const count = seenKeys.get(d) ?? 0;
        seenKeys.set(d, count + 1);
        const key = count === 0 ? d : `${d}#${String(count)}`;

        return (
          <path
            d={d}
            fillOpacity={fillOpacity}
            fillRule={fillRule === "evenodd" ? "evenodd" : undefined}
            key={key}
          />
        );
      })}
    </svg>
  );
}
