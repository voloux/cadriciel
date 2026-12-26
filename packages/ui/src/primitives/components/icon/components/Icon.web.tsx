import { useContext, useMemo } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { VolouxContext } from "@voloux/ui/surface";

import { IconAdapterContext } from "../context/icon_adapter_context.js";
import { IconDefaultsContext } from "../context/icon_defaults_context.js";
import { IconController } from "../controllers/icon_controller.js";
import { IconRegistryController } from "../controllers/icon_registry_controller.js";

import type { CSSProperties, ReactNode } from "react";

import type { IconProps } from "../types/icon_props.js";

export function Icon(props: IconProps): ReactNode {
  const adapter = useContext(IconAdapterContext);
  const explicitDefaults = useContext(IconDefaultsContext);
  const volouxCtx = useContext(VolouxContext);

  const fallbackSize =
    explicitDefaults?.defaultSize ??
    volouxCtx?.config.icons.defaultSize ??
    IconController.DEFAULT_SIZE;
  const size = IconController.resolveSize(props.size, fallbackSize, volouxCtx?.tokens);

  let toneColor: string | undefined;
  if (props.tone !== undefined && volouxCtx !== null) {
    toneColor =
      props.tone === "neutral"
        ? volouxCtx.activeTokens.foregroundMuted
        : volouxCtx.activeTokens.ramps[props.tone].step11;
  }

  const color = IconController.resolveWebColor(props.color, toneColor, explicitDefaults?.color);

  const systemReducedMotion = useReducedMotion();
  const isRtl = volouxCtx !== null ? volouxCtx.direction === "rtl" : false;
  const shouldMirrorInRtl =
    props.mirrorInRtl ??
    (volouxCtx?.config.icons.autoMirrorDirectionalIcons === true &&
    props.rotate === undefined &&
    props.flip === undefined
      ? IconController.isDirectionalIcon(props.name)
      : false);
  const isMotionReduced =
    volouxCtx?.config.motion.profile === "instant" ||
    volouxCtx?.config.motion.reducedMotion === "instant" ||
    systemReducedMotion;

  const mergedStyle: CSSProperties | undefined = useMemo(
    () =>
      IconController.resolveWebStyle({
        style: props.style,
        rotate: props.rotate,
        flip: props.flip,
        mirrorInRtl: shouldMirrorInRtl,
        isRtl,
        spin: props.spin,
        isMotionReduced,
      }),
    [props.style, props.rotate, props.flip, shouldMirrorInRtl, isRtl, props.spin, isMotionReduced],
  );

  if (adapter !== null) {
    const adaptedIcon = adapter.renderIcon({
      name: props.name,
      size,
      color,
      ...IconController.resolveStroke({
        defaults: explicitDefaults,
        icons: volouxCtx?.config.icons,
        size,
        anchorSize: fallbackSize,
      }),
      ariaLabel: props.ariaLabel,
      testId: props.testId,
    });
    return mergedStyle === undefined ? (
      adaptedIcon
    ) : (
      <span style={{ display: "inline-flex", flexShrink: 0, ...mergedStyle }}>{adaptedIcon}</span>
    );
  }

  const entries = IconRegistryController.resolvePaths(props.name);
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
