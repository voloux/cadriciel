# `useActiveOptionScroll`

Keeps the option marked with `aria-activedescendant` visible in its scrolling list. Internal hook located at `packages/ui/src/hooks/use-active-option-scroll`.

## Usage

```tsx
import { useRef, useState } from "react";

import { Box, TextInputPrimitive } from "@voloux/ui/primitives";

import { useActiveOptionScroll } from "./index.js";

export function Example() {
  const containerRef = useRef<unknown>(null);
  const [active, setActive] = useState(0);
  const activeOptionId = `fruit-${String(active)}`;
  useActiveOptionScroll({ containerRef, activeOptionId });
  return (
    <Box ref={containerRef}>
      <TextInputPrimitive
        ariaActiveDescendant={activeOptionId}
        ariaControls="fruits"
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            setActive((current) => Math.min(current + 1, 2));
          }
        }}
        role="combobox"
      />
      <Box id="fruits" role="listbox" style={{ maxHeight: 60, overflowY: "auto" }}>
        {["Apple", "Banana", "Cherry"].map((fruit, index) => (
          <Box
            ariaSelected={index === active}
            id={`fruit-${String(index)}`}
            key={fruit}
            role="option"
          >
            {fruit}
          </Box>
        ))}
      </Box>
    </Box>
  );
}
```

## Parameters and Return Value

| Parameter                | Type                        | Default     | Description                                                                |
| ------------------------ | --------------------------- | ----------- | -------------------------------------------------------------------------- |
| `options.containerRef`   | `RefObject<unknown>`        | Required    | Element that is mounted with the list, in the same document or shadow root |
| `options.activeOptionId` | `string \| undefined`       | Required    | Id of the marked option, or `undefined` while the list is closed           |
| `options.scrollToOption` | `(() => void) \| undefined` | `undefined` | Scrolls to the option in a long list that only renders the rows in view    |
| Return value             | `void`                      | None        | Value returned by `useActiveOptionScroll`                                  |

_Source: `packages/ui/src/hooks/use-active-option-scroll/use_active_option_scroll.ts`._

## Responsibilities

- **Accessibility and keyboard support:** Shows the marked option when the list opens and after each key press, because the browser does not scroll to it by itself while the focus stays in the text field.
- **Pointer input:** Never scrolls while the mouse is in use, so options do not move away from it.
- **Cross-platform and `SSR` safety:** Does nothing on the server and on React Native, which has no `aria-activedescendant`.
