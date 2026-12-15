import { Children, Fragment, isValidElement, useMemo } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import { useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { distributeMasonryColumns } from "../utils/distribute-masonry-columns.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { MasonryItem } from "../types/masonry-item.js";
import type { MasonryProps } from "../types/masonry-props.js";

function resolveGap(
  gap: number | string | undefined,
  spacing: Record<string, number>,
): number | string {
  if (gap === undefined) {
    return spacing["4"] ?? 16;
  }
  if (typeof gap === "number") {
    return gap;
  }
  const tokenVal = spacing[gap];
  if (tokenVal !== undefined) {
    return tokenVal;
  }
  return gap;
}

export function Masonry(props: MasonryProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const systemReducedMotion = useReducedMotion();
  const columnCount = Math.max(1, Math.floor(props.columns ?? 2));
  const resolvedGap = resolveGap(props.gap, tokens.spacing);

  const reducedMotion =
    systemReducedMotion ||
    config.motion.reducedMotion === "instant" ||
    config.motion.durationScale <= 0;

  const gapTransition =
    config.motion.layoutTransitions && !reducedMotion
      ? "gap var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
      : undefined;

  const normalizedItems = useMemo((): readonly MasonryItem[] => {
    if (props.items !== undefined) {
      return props.items;
    }
    const childArray = Children.toArray(props.children);
    const result: MasonryItem[] = [];
    let counter = 0;
    for (const child of childArray) {
      const key = isValidElement(child) && child.key !== null ? child.key : `m-${counter}`;
      result.push({ key, content: child });
      counter += 1;
    }
    return result;
  }, [props.items, props.children]);

  const distributedColumns = useMemo(
    () => distributeMasonryColumns(normalizedItems, columnCount),
    [normalizedItems, columnCount],
  );

  const rootStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "row",
      alignItems: "flex-start",
      gap: resolvedGap,
      width: "100%",
      transition: gapTransition,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [resolvedGap, gapTransition, props.style]);

  const columnStyle = useMemo(
    (): PrimitiveStyle => ({
      display: "flex",
      flexDirection: "column",
      flex: 1,
      minWidth: 0,
      gap: resolvedGap,
      transition: gapTransition,
    }),
    [resolvedGap, gapTransition],
  );

  return (
    <Box
      ariaLabel={props.ariaLabel}
      as={props.as}
      id={props.id}
      ref={props.ref}
      role={props.role}
      style={rootStyle}
      testId={props.testId}
    >
      {distributedColumns.map((column) => (
        <Box
          key={column.id}
          style={columnStyle}
          testId={props.testId !== undefined ? `${props.testId}-${column.id}` : undefined}
        >
          {column.items.map((item) => (
            <Fragment key={item.key}>{item.content}</Fragment>
          ))}
        </Box>
      ))}
    </Box>
  );
}
