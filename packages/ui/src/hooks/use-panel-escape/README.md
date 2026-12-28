# `usePanelEscape`

Closes a panel with Escape while the focus is elsewhere, for example after a press on its padding or after the app has opened it. Internal hook located at `packages/ui/src/hooks/use-panel-escape`.

## Usage

```tsx
import { useState } from "react";

import { Box } from "@voloux/ui/primitives";

import { usePanelEscape } from "./index.js";

export function Example() {
  const [open, setOpen] = useState(true);
  usePanelEscape(open, () => {
    setOpen(false);
  });
  return open ? <Box role="dialog">Details</Box> : null;
}
```

## Parameters and Return Value

| Parameter    | Type                                            | Default  | Description                                            |
| ------------ | ----------------------------------------------- | -------- | ------------------------------------------------------ |
| `isOpen`     | `boolean`                                       | Required | Whether the panel is open, and not leaving             |
| `onEscape`   | `((event: KeyboardEvent) => void) \| undefined` | Required | Closes the panel. Without it, Escape is left to others |
| Return value | `void`                                          | None     | Value returned by `usePanelEscape`                     |

_Source: `packages/ui/src/hooks/use-panel-escape/use_panel_escape.ts`._

## Responsibilities

- **Accessibility and keyboard support:** Takes part in the order of the dialogs: what was opened last closes first, and one press closes one of them. Keys that a control has used, as the panel's own ones do with Escape, are left alone.
- **Cross-platform and `SSR` safety:** Listens for nothing on the server and on React Native, where the system asks a panel to close.
