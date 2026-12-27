# `useOptionWindow`

Renders long option lists only where they are in view, and keeps the active option there. Internal hook located at `packages/ui/src/hooks/use-option-window`.

## Usage

```tsx
import { useRef } from "react";

import { Box, ScrollViewPrimitive } from "@voloux/ui/primitives";

import { useOptionWindow } from "./index.js";

export function Example({ labels }: { readonly labels: readonly string[] }) {
  const containerRef = useRef<unknown>(null);
  const rows = useOptionWindow({
    containerRef,
    count: labels.length,
    activeIndex: 0,
    activeOptionId: "option-0",
    rowHeight: 32,
    gap: 0,
    viewportHeight: 220,
  });
  return (
    <Box ref={containerRef}>
      <ScrollViewPrimitive onScroll={rows.onScroll} ref={rows.scrollRef} style={{ maxHeight: 220 }}>
        <Box ariaHidden style={{ height: rows.spaceBefore }} />
        {rows.indices.map((index) => (
          <Box
            id={`option-${String(index)}`}
            key={index}
            role="option"
            style={{ height: rows.isWindowed ? 32 : undefined }}
          >
            {labels[index]}
          </Box>
        ))}
        <Box ariaHidden style={{ height: rows.spaceAfter }} />
      </ScrollViewPrimitive>
    </Box>
  );
}
```

## Parameters and Return Value

| Parameter              | Type                  | Default  | Description                                                                |
| ---------------------- | --------------------- | -------- | -------------------------------------------------------------------------- |
| `input.containerRef`   | `RefObject<unknown>`  | Required | Element that is mounted with the list, in the same document or shadow root |
| `input.count`          | `number`              | Required | Number of options in the list                                              |
| `input.activeIndex`    | `number`              | Required | Position of the option marked with `aria-activedescendant`                 |
| `input.activeOptionId` | `string \| undefined` | Required | Id of that option, or `undefined` while the list is closed                 |
| `input.rowHeight`      | `number`              | Required | Height of every row in pixels once only the rows in view are rendered      |
| `input.gap`            | `number`              | Required | Space between two rows in pixels                                           |
| `input.viewportHeight` | `number`              | Required | Height of the scroll area in pixels                                        |
| Return value           | `OptionWindow`        | None     | Rows to render, space for the others, and props for `ScrollViewPrimitive`  |

_Source: `packages/ui/src/hooks/use-option-window/use_option_window.ts`._

## Responsibilities

- **Performance:** Renders every option of lists with up to 50 entries at its natural height. Longer lists render the rows in view and need one height for all rows.
- **Accessibility and keyboard support:** Scrolls to the active option through `useActiveOptionScroll`, also when it has not been rendered yet.
- **Cross-platform and `SSR` safety:** Renders the start of the list on the server and follows scrolling on React Web, React Native, and Electron.
