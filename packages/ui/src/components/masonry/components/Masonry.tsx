import { Children, Fragment, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import { useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { MasonryController } from "../controllers/masonry_controller.js";
import { MasonryStyleResolver } from "../styles/masonry_style_resolver.js";

import type { ReactElement } from "react";

import type { MasonryItem } from "../types/masonry_item.js";
import type { MasonryProps } from "../types/masonry_props.js";
import type { MasonryState } from "../types/masonry_state.js";
import type { MasonryStyles } from "../types/masonry_styles.js";

export function Masonry(props: MasonryProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const systemReducedMotion = useReducedMotion();

  const [state] = useMvcController<MasonryState, MasonryController>(
    () =>
      new MasonryController({
        columns: props.columns,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      }),
    (controller) => {
      controller.syncOptions({
        columns: props.columns,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      });
    },
  );

  const normalizedItems = useMemo((): readonly MasonryItem[] => {
    if (props.items !== undefined) {
      return props.items;
    }
    const childArray = Children.toArray(props.children);
    const result: MasonryItem[] = [];
    let counter = 0;
    for (const child of childArray) {
      const key = MasonryController.extractItemKey(child, counter);
      result.push({ key, content: child });
      counter += 1;
    }
    return result;
  }, [props.items, props.children]);

  const distributedColumns = useMemo(
    () => MasonryController.distributeColumns(normalizedItems, state.columnCount),
    [normalizedItems, state.columnCount],
  );

  const styles = useMemo(
    (): MasonryStyles =>
      MasonryStyleResolver.resolve({
        gap: props.gap,
        spacing: tokens.spacing,
        layoutTransitions: config.motion.layoutTransitions,
        reducedMotion: state.reducedMotion,
        style: props.style,
      }),
    [props.gap, tokens.spacing, config.motion.layoutTransitions, state.reducedMotion, props.style],
  );

  return (
    <Box
      ariaLabel={props.ariaLabel}
      as={props.as}
      id={props.id}
      ref={props.ref}
      role={props.role}
      style={styles.rootStyle}
      testId={props.testId}
    >
      {distributedColumns.map((column) => (
        <Box
          key={column.id}
          style={styles.columnStyle}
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
