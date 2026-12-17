import { useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { Box } from "@voloux/ui/primitives";
import { useVolouxTokens } from "@voloux/ui/surface";

import { KeyValueListController } from "../controllers/key_value_list_controller.js";
import { KeyValueListStyleResolver } from "../styles/key_value_list_style_resolver.js";
import { KeyValueRow } from "./KeyValueRow.js";

import type { ReactElement } from "react";

import type { KeyValueListProps } from "../types/key_value_list_props.js";
import type { KeyValueListState } from "../types/key_value_list_state.js";

export function KeyValueList(props: KeyValueListProps): ReactElement {
  const { items, columns = 1, dividers = false, onCopy, ariaLabel, id, testId, style, ref } = props;

  const tokens = useVolouxTokens();
  const [state] = useMvcController<KeyValueListState, KeyValueListController>(
    () => new KeyValueListController({ itemCount: items.length, columns, dividers }),
    (ctrl) => {
      ctrl.syncOptions({ itemCount: items.length, columns, dividers });
    },
  );

  const listStyle = useMemo(
    () =>
      KeyValueListStyleResolver.resolveListStyle({
        columns: state.columns,
        dividers: state.dividers,
        tokens,
        style,
      }),
    [state.columns, state.dividers, tokens, style],
  );

  return (
    <Box ariaLabel={ariaLabel} as="dl" id={id} ref={ref} style={listStyle} testId={testId}>
      {items.map((item) => (
        <KeyValueRow
          item={item}
          key={item.key}
          onCopy={onCopy}
          showDivider={state.dividers}
          testIdPrefix={testId}
        />
      ))}
    </Box>
  );
}
