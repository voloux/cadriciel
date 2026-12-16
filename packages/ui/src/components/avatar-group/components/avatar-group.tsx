import { useCallback, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive, useOutsidePress } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { Avatar } from "../../avatar/components/avatar.js";
import { avatarSizeMap } from "../../avatar/constants/avatar-size-map.js";
import { resolveAvatarRadius } from "../../avatar/utils/resolve-avatar-radius.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AvatarGroupProps } from "../types/avatar-group-props.js";

export function AvatarGroup(props: AvatarGroupProps): ReactElement {
  const { items, max = 4, size = "md", shape, ariaLabel, id, testId, style, ref } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [popoverOpen, setPopoverOpen] = useState<boolean>(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const containerRef = useRef<unknown>(null);

  const resolvedShape = shape ?? config.defaults.avatar.shape;
  const safeMax = Math.max(1, Math.floor(max));
  const visibleItems = items.slice(0, safeMax);
  const overflowCount = Math.max(0, items.length - visibleItems.length);
  const metrics = avatarSizeMap[size];
  const overlapOffset = -Math.round(metrics.dimension * 0.25);
  const badgeRadius = resolveAvatarRadius(resolvedShape, size, tokens.radii);
  // Items stack along the inline axis, so the hover fan has to push the other way in RTL.
  const inlineSign = config.layout.direction === "rtl" ? -1 : 1;

  const closePopover = useCallback((): void => {
    setPopoverOpen(false);
  }, []);

  const togglePopover = useCallback((): void => {
    setPopoverOpen((current) => !current);
  }, []);

  useOutsidePress(containerRef, closePopover, popoverOpen);

  const setMergedRef = useCallback(
    (node: unknown): void => {
      containerRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== undefined && ref !== null) {
        Object.assign(ref, { current: node });
      }
    },
    [ref],
  );

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [style]);

  return (
    <Box
      ariaLabel={ariaLabel ?? `Avatar group (${String(items.length)} members)`}
      id={id}
      onKeyDown={(event) => {
        if (popoverOpen && event.key === "Escape") {
          event.preventDefault();
          closePopover();
        }
      }}
      ref={setMergedRef}
      role="group"
      style={rootStyle}
      testId={testId}
    >
      {visibleItems.map((item, idx) => {
        let fanTransform: string | undefined;
        let itemZIndex = visibleItems.length - idx;
        if (hoveredIndex !== null && !reducedMotion) {
          if (idx === hoveredIndex) {
            fanTransform = "translateY(-4px) scale(1.08)";
            itemZIndex = visibleItems.length + 10;
          } else if (idx < hoveredIndex) {
            fanTransform = `translateX(${String(-inlineSign * Math.round(metrics.dimension * 0.16))}px)`;
          } else {
            fanTransform = `translateX(${String(inlineSign * Math.round(metrics.dimension * 0.22))}px)`;
          }
        }

        return (
          <Box
            key={item.id}
            onPointerEnter={() => {
              setHoveredIndex(idx);
            }}
            onPointerLeave={() => {
              setHoveredIndex((prev) => (prev === idx ? null : prev));
            }}
            style={{
              marginInlineStart: idx === 0 ? 0 : overlapOffset,
              borderRadius: badgeRadius,
              borderWidth: 2,
              borderStyle: "solid",
              borderColor: schemeTokens.canvas,
              boxSizing: "content-box",
              zIndex: itemZIndex,
              transform: fanTransform,
              transition: reducedMotion
                ? undefined
                : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
            testId={testId !== undefined ? `${testId}-item-${item.id}` : undefined}
          >
            <Avatar
              name={item.name}
              presence={item.presence}
              shape={resolvedShape}
              size={size}
              src={item.src}
            />
          </Box>
        );
      })}

      {overflowCount > 0 ? (
        <PressablePrimitive
          ariaExpanded={popoverOpen}
          ariaHasPopup="dialog"
          ariaLabel={`Show ${String(overflowCount)} more members`}
          onPress={togglePopover}
          style={{
            marginInlineStart: overlapOffset,
            width: metrics.dimension,
            height: metrics.dimension,
            borderRadius: badgeRadius,
            borderWidth: 2,
            borderStyle: "solid",
            borderColor: schemeTokens.canvas,
            backgroundColor: schemeTokens.ramps.neutral.step4,
            color: schemeTokens.foreground,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 0,
            cursor: "pointer",
            zIndex: 0,
          }}
          testId={testId !== undefined ? `${testId}-overflow` : undefined}
          type="button"
        >
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
              fontSize: metrics.fontSize,
              fontWeight: resolveFontWeight(config.typography.weights.semibold),
              fontVariantNumeric: config.typography.tabularNumerals ? "tabular-nums" : undefined,
              color: schemeTokens.foreground,
              lineHeight: 1,
            }}
          >
            {`+${String(overflowCount)}`}
          </TextPrimitive>
        </PressablePrimitive>
      ) : null}

      {popoverOpen && overflowCount > 0 ? (
        <SurfaceFrame
          ariaLabel={`Members (${String(items.length)})`}
          radius={tokens.radii.md}
          role="dialog"
          style={{
            position: "absolute",
            top: metrics.dimension + (tokens.spacing["2"] ?? 8),
            insetInlineStart: 0,
            minWidth: 220,
            zIndex: config.layout.zIndex.popover,
            padding: tokens.spacing["3"] ?? 12,
            display: "flex",
            flexDirection: "column",
            gap: tokens.spacing["2"] ?? 8,
            transformOrigin: config.layout.direction === "rtl" ? "top right" : "top left",
            animation: reducedMotion
              ? undefined
              : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
          }}
          testID={testId !== undefined ? `${testId}-popover` : undefined}
          tier="floating"
        >
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: resolveFontWeight(config.typography.weights.semibold),
              color: schemeTokens.foregroundMuted,
            }}
          >
            {`Members (${String(items.length)})`}
          </TextPrimitive>
          {items.map((item) => (
            <Box
              key={item.id}
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.spacing["2"] ?? 8,
              }}
              testId={testId !== undefined ? `${testId}-member-${item.id}` : undefined}
            >
              {/* The name is rendered as text right beside it; only the status adds information. */}
              <Avatar
                ariaLabel={item.presence !== undefined ? `Status: ${item.presence}` : undefined}
                decorative={item.presence === undefined}
                name={item.name}
                presence={item.presence}
                shape={resolvedShape}
                size="xs"
                src={item.src}
              />
              <Box style={{ display: "flex", flexDirection: "column" }}>
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.sm.fontSize,
                    color: schemeTokens.foreground,
                  }}
                >
                  {item.name}
                </TextPrimitive>
                {item.roleLabel !== undefined ? (
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      color: schemeTokens.foregroundMuted,
                    }}
                  >
                    {item.roleLabel}
                  </TextPrimitive>
                ) : null}
              </Box>
            </Box>
          ))}
        </SurfaceFrame>
      ) : null}
    </Box>
  );
}
