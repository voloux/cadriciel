import { useMemo } from "react";

import { Box } from "@voloux/ui/primitives";
import { useVolouxTokens } from "@voloux/ui/surface";

import { KeyValueRow } from "./key-value-row.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { KeyValueListProps } from "../types/key-value-list-props.js";

export function KeyValueList(props: KeyValueListProps): ReactElement {
  const { items, columns = 1, dividers = false, onCopy, ariaLabel, id, testId, style, ref } = props;

  const tokens = useVolouxTokens();

  const listStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "grid",
      gridTemplateColumns: `repeat(${String(columns)}, minmax(0, 1fr))`,
      columnGap: tokens.spacing["4"] ?? 16,
      rowGap: dividers ? 0 : (tokens.spacing["2"] ?? 8),
      margin: 0,
      padding: 0,
      width: "100%",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [columns, dividers, tokens.spacing, style]);

  return (
    <Box ariaLabel={ariaLabel} as="dl" id={id} ref={ref} style={listStyle} testId={testId}>
      {items.map((item) => (
        <KeyValueRow
          item={item}
          key={item.key}
          onCopy={onCopy}
          showDivider={dividers}
          testIdPrefix={testId}
        />
      ))}
    </Box>
  );
}
