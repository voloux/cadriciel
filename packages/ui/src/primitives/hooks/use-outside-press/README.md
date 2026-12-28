# `useOutsidePress`

Invokes a dismissal callback on pointer presses outside one or more target refs, honoring `overlayOutsidePressMode`, and when Tab moves keyboard focus out of them. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { useRef, useState } from "react";

import { useOutsidePress } from "@voloux/ui/primitives";

export function Example() {
  const ref = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(true);
  useOutsidePress(
    ref,
    () => {
      setIsOpen(false);
    },
    isOpen,
  );
  return isOpen ? <div ref={ref}>Press anywhere else to close me.</div> : null;
}
```

## Parameters and Return Value

| Parameter        | Type                                                                        | Default     | Description                                                            |
| ---------------- | --------------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------- |
| `ref`            | `RefObject<unknown> \| ReadonlyArray<RefObject<unknown>>`                   | Required    | Element reference observed by the hook                                 |
| `onOutsidePress` | `() => void`                                                                | Required    | Callback invoked when the user presses or tabs outside the target refs |
| `enabled`        | `boolean`                                                                   | `true`      | Activates or suspends hook listeners and timers when toggled           |
| `options`        | `{ readonly mode?: "pass-through" \| "consume"; readonly isModal?: bool...` | `undefined` | Configuration options object for the hook                              |
| Return value     | `void`                                                                      | None        | Value returned by `useOutsidePress`                                    |

_Source: `packages/ui/src/primitives/hooks/use-outside-press/use_outside_press.web.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.interaction.overlayOutsidePressMode` from the active `VolouxProvider` context.
- **Consumed presses:** With `"consume"`, a press outside only closes the panel. Neither a button nor a dialog behind the panel reacts to it.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
