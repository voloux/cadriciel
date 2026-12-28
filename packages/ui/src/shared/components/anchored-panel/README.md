# `AnchoredPanel`

`AnchoredPanel` holds the panel of a control, such as the options of a select, above everything else and next to the control. Dialogs, cards, and table cells do not cut it off. Internal module consumed by higher-level `@voloux/ui` components.

## Usage

```tsx
import { useRef } from "react";

import { Box } from "@voloux/ui/primitives";

import { useAnchoredPanel } from "../../../hooks/use-anchored-panel/index.js";
import { AnchoredPanel } from "../../index.js";

export function Example(props: { readonly open: boolean; readonly onClose: () => void }) {
  const anchorRef = useRef<unknown>(null);
  const position = useAnchoredPanel({ anchorRef, open: props.open, offset: 4, zIndex: 1000 });
  return (
    <Box ref={anchorRef} style={{ position: "relative" }}>
      Control
      {props.open ? (
        <AnchoredPanel onRequestClose={props.onClose} position={position}>
          Panel
        </AnchoredPanel>
      ) : null}
    </Box>
  );
}
```

## Public Exports

| Export               | Role                                               |
| -------------------- | -------------------------------------------------- |
| `AnchoredPanel`      | Lifts, places, and measures the panel of a control |
| `AnchoredPanelProps` | Props of `AnchoredPanel`                           |

_Source: `packages/ui/src/shared/components/anchored-panel/index.ts`._

## Responsibilities

- **Positioning:** Applies the result of `useAnchoredPanel` and reports the size of the panel to it before the browser paints, so the panel never jumps from one side to the other.
- **Accessibility and keyboard support:** Stays where it is in the document, so focus order and focus traps keep working. With `keepsFocus`, a press on an option leaves the focus in the control. Without it, a press beside the controls of the panel leaves the focus on the one that has it. Escape closes a panel with `onRequestClose` also while the focus is elsewhere, before the dialog around it, and gives the focus back to the control.
- **Cross-platform delivery:** Uses the top layer of the browser on the web and a window of its own on React Native, except for `passive` panels, which accompany a text field that must keep the keyboard.
