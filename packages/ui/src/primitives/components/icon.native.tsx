import { Fragment, useContext, useMemo } from "react";
import { View } from "react-native";

import { InheritedTextStyleContext, VolouxContext } from "@voloux/ui/surface";

import { bootstrapIconPaths } from "../constants/bootstrap-icon-paths.js";
import { IconAdapterContext } from "../context/icon-adapter-context.js";
import { IconDefaultsContext } from "../context/icon-defaults-context.js";
import { VectorRendererAdapterContext } from "../context/vector-renderer-adapter-context.js";
import { normalizeNativeViewStyle } from "../utils/normalize-native-view-style.js";

import type { ReactElement } from "react";
import type { ViewStyle } from "react-native";

import type { IconProps } from "../types/icon-props.js";
import type { IconSize } from "../types/icon-size.js";
import type { PrimitiveStyle } from "../types/primitive-style.js";
import type { VectorPathCommand } from "../types/vector-path-command.js";

const DEFAULT_SIZE = 16;
const FALLBACK_COLOR = "#000000";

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

function resolveNativeColor(
  propColor: string | undefined,
  toneColor: string | undefined,
  defaultsColor: string | undefined,
  inheritedColor: string | undefined,
  tokenForeground: string | undefined,
): string {
  if (propColor !== undefined && propColor !== "currentColor") {
    return propColor;
  }
  if (toneColor !== undefined) {
    return toneColor;
  }
  if (defaultsColor !== undefined && defaultsColor !== "currentColor") {
    return defaultsColor;
  }
  if (inheritedColor !== undefined && inheritedColor !== "currentColor") {
    return inheritedColor;
  }
  return tokenForeground ?? FALLBACK_COLOR;
}

export function Icon(props: IconProps): ReactElement {
  const adapter = useContext(IconAdapterContext);
  const explicitDefaults = useContext(IconDefaultsContext);
  const volouxCtx = useContext(VolouxContext);
  const inheritedTextStyle = useContext(InheritedTextStyleContext);
  const vectorAdapter = useContext(VectorRendererAdapterContext);

  const fallbackSize =
    explicitDefaults?.defaultSize ?? volouxCtx?.config.icons.defaultSize ?? DEFAULT_SIZE;
  const size = resolveIconSize(props.size, fallbackSize);

  let toneColor: string | undefined;
  if (props.tone !== undefined && volouxCtx !== null) {
    toneColor =
      props.tone === "neutral"
        ? volouxCtx.activeTokens.foregroundMuted
        : volouxCtx.activeTokens.ramps[props.tone].step11;
  }

  const color = resolveNativeColor(
    props.color,
    toneColor,
    explicitDefaults?.color,
    inheritedTextStyle?.color,
    volouxCtx?.activeTokens.foreground,
  );

  const isRtl = volouxCtx?.config.layout.direction === "rtl";

  const mergedPrimitiveStyle = useMemo<PrimitiveStyle | undefined>(() => {
    const transform = buildTransformString(
      props.rotate,
      props.flip,
      props.mirrorInRtl,
      isRtl,
      props.style?.transform,
    );
    if (props.style === undefined && transform === undefined) {
      return undefined;
    }
    return { ...props.style, transform };
  }, [props.style, props.rotate, props.flip, props.mirrorInRtl, isRtl]);

  const nativeStyle: ViewStyle = useMemo(() => {
    const base: Record<string, unknown> = { width: size, height: size };
    if (mergedPrimitiveStyle !== undefined) {
      return { ...base, ...normalizeNativeViewStyle(mergedPrimitiveStyle).viewStyle };
    }
    return base;
  }, [size, mergedPrimitiveStyle]);

  const vectorPaths = useMemo<readonly VectorPathCommand[]>(() => {
    const entries = bootstrapIconPaths[props.name];
    return entries.map((entry): VectorPathCommand => {
      if (typeof entry === "string") {
        return { d: entry, fill: color };
      }
      return { d: entry[0], fill: color, fillRule: entry[1], opacity: entry[2] };
    });
  }, [props.name, color]);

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

  const isDecorative = props.ariaLabel === undefined;

  if (vectorAdapter !== null) {
    return (
      <Fragment>
        {vectorAdapter.renderVector({
          width: size,
          height: size,
          viewBox: "0 0 16 16",
          paths: vectorPaths,
          ariaLabel: props.ariaLabel,
          ariaHidden: isDecorative,
          testId: props.testId,
          style: mergedPrimitiveStyle,
        })}
      </Fragment>
    );
  }

  return (
    <View
      accessibilityElementsHidden={isDecorative}
      accessibilityLabel={props.ariaLabel}
      accessibilityRole={isDecorative ? undefined : "image"}
      importantForAccessibility={isDecorative ? "no-hide-descendants" : "yes"}
      style={nativeStyle}
      testID={props.testId}
    />
  );
}
