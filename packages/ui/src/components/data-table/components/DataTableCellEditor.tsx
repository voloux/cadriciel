import { useEffect, useRef, useState } from "react";

import { isComposingKeyEvent } from "@voloux/ui/core";
import { TextInputPrimitive } from "@voloux/ui/primitives";
import { useVolouxContext } from "@voloux/ui/surface";

import { DomInteractionController } from "../../../shared/index.js";
import { DataTableStyleResolver } from "../styles/data_table_style_resolver.js";

import type { ReactElement } from "react";

import type { DataTableCellEditorProps } from "../types/data_table_cell_editor_props.js";

/** The text field that takes the place of a cell while its value is changed. */
export function DataTableCellEditor(props: DataTableCellEditorProps): ReactElement {
  const { align = "start", ariaLabel, initialValue, onSettle, testId } = props;
  const { config, scheme, tokens } = useVolouxContext();
  const [draft, setDraft] = useState(initialValue);
  const inputRef = useRef<unknown>(null);
  const isSettledRef = useRef(false);

  useEffect(() => {
    DomInteractionController.focusDomElement(inputRef.current);
    DomInteractionController.selectText(inputRef.current);
  }, []);

  // Enter, Tab, and Escape move the focus back to a cell, which blurs the text field. Settle once,
  // so that this neither commits twice nor commits a cancelled edit.
  const settle = (value: string | null, columnStep: -1 | 0 | 1 | null): void => {
    if (!isSettledRef.current) {
      isSettledRef.current = true;
      onSettle(value, columnStep);
    }
  };

  return (
    <TextInputPrimitive
      ariaLabel={ariaLabel}
      enterKeyHint="done"
      onBlur={() => {
        if (DomInteractionController.hasLostFocus(inputRef.current)) {
          settle(draft, null);
        }
      }}
      onChangeText={setDraft}
      onKeyDown={(event) => {
        if (isComposingKeyEvent(event)) {
          return;
        }
        if (event.key === "Enter") {
          event.preventDefault();
          settle(draft, 0);
        } else if (event.key === "Escape") {
          event.preventDefault();
          settle(null, 0);
        } else if (event.key === "Tab") {
          event.preventDefault();
          settle(draft, event.shiftKey ? -1 : 1);
        }
      }}
      ref={inputRef}
      style={{
        width: "100%",
        borderWidth: 0,
        outline: "none",
        backgroundColor: "transparent",
        padding: 0,
        textAlign: align,
        ...DataTableStyleResolver.resolveCellTextStyle(config, tokens, tokens[scheme]),
      }}
      testId={testId}
      value={draft}
    />
  );
}
