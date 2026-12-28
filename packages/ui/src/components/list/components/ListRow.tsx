import { useState } from "react";

import { matchesShortcutKey } from "@voloux/ui/core";
import { Box } from "@voloux/ui/primitives";
import { useVolouxContext } from "@voloux/ui/surface";

import { DomInteractionController } from "../../../shared/index.js";
import { ListController } from "../controllers/list_controller.js";
import { ListStyleResolver } from "../styles/list_style_resolver.js";

import type { ReactElement } from "react";

import type { BoxPointerEvent, PrimitiveKeyEvent } from "@voloux/ui/primitives";

import type { ListRowProps } from "../types/list_row_props.js";

export function ListRow(props: ListRowProps): ReactElement {
  const { direction, scheme, tokens } = useVolouxContext();
  const [isHovered, setIsHovered] = useState(false);
  const { index, isHorizontal, isSelectable, isSelected, rowKey } = props;

  const handleClick = (event: BoxPointerEvent): void => {
    if (!DomInteractionController.isFromNestedControl(event)) {
      props.onSelect(rowKey, event.shiftKey === true);
    }
  };

  const handleKeyDown = (event: PrimitiveKeyEvent): void => {
    if (DomInteractionController.isFromNestedControl(event)) {
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) {
      const isSelectAll = !event.altKey && matchesShortcutKey(event, "a");
      if (isSelectAll && props.onSelectAll !== undefined) {
        event.preventDefault();
        props.onSelectAll();
      }
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      props.onSelect(rowKey, event.shiftKey);
      return;
    }
    const moveKey = ListController.resolveMoveKey(event.key, isHorizontal, direction === "rtl");
    if (moveKey !== null) {
      event.preventDefault();
      props.onMove(moveKey, event.shiftKey);
    }
  };

  const selectableProps = isSelectable
    ? {
        ariaSelected: isSelected,
        onClick: handleClick,
        onKeyDown: handleKeyDown,
        onPointerEnter: () => {
          setIsHovered(true);
        },
        onPointerLeave: () => {
          setIsHovered(false);
        },
        tabIndex: props.isTabStop ? 0 : -1,
      }
    : {};

  return (
    <Box
      {...selectableProps}
      ariaPosInSet={props.rowCount === undefined ? undefined : index + 1}
      ariaSetSize={props.rowCount}
      focusRing="inside"
      onFocus={() => {
        props.onFocus(index);
      }}
      ref={(node) => {
        props.onNode(index, node);
      }}
      role={isSelectable ? "option" : "listitem"}
      style={ListStyleResolver.resolveRowStyle({
        tokens,
        schemeTokens: tokens[scheme],
        size: props.size,
        isFixedSize: props.isFixedSize,
        isHorizontal,
        hasDivider: props.hasDivider,
        isSelectable,
        isSelected,
        isHovered: isSelectable && isHovered,
      })}
      testId={props.testId}
    >
      {props.children}
    </Box>
  );
}
