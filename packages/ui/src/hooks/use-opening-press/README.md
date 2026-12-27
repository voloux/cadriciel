# `useOpeningPress`

Tells the click that ends the press which opened a menu from a click that should close it. Internal hook located at `packages/ui/src/hooks/use-opening-press`.

## Usage

```tsx
import { useRef, useState } from "react";

import { Box } from "@voloux/ui/primitives";

import { useOpeningPress } from "./index.js";

export function Example() {
  const triggerRef = useRef<unknown>(null);
  const [open, setOpen] = useState(false);
  const openingPress = useOpeningPress();
  return (
    <Box
      ref={triggerRef}
      onPointerDown={(event) => {
        if (!open) {
          openingPress.begin({ pointer: event, triggerNode: triggerRef.current });
          setOpen(true);
        }
      }}
      onClick={() => {
        if (!openingPress.consumeClick()) {
          setOpen((current) => !current);
        }
      }}
    >
      {open ? "Close" : "Open"}
    </Box>
  );
}
```

## Parameters and Return Value

| Parameter    | Type           | Default | Description                                                               |
| ------------ | -------------- | ------- | ------------------------------------------------------------------------- |
| Return value | `OpeningPress` | None    | `begin`, `isActive`, and `consumeClick` for the press that opens the menu |

_Source: `packages/ui/src/hooks/use-opening-press/use_opening_press.ts`._

## Responsibilities

- **Pointer input:** Follows one press from the moment it opens the menu until the pointer is released, wherever that happens and however long it takes. `Select`, `DropdownMenu`, and `SplitButton` use it for `interaction.menuOpenOnPointerDown`.
- **Cross-platform and `SSR` safety:** Watches nothing on the server and on React Native, where a press opens menus when it ends.
