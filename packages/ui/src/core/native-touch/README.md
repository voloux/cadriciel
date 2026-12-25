# Core Module: `Native Touch`

Decides on React Native what browsers decide by themselves: whether a finger scrolls or drags, and which of the boxes under it hear of it. Exported from `@voloux/ui/core`.

## Usage

`Box` and `ScrollViewPrimitive` already use this module, so most apps do not need it. Use `useNativeScrollArea` for a `ScrollView` of your own that contains controls which are dragged, such as a `Slider` or a `SignaturePad`:

```tsx
import { ScrollView } from "react-native";

import { useNativeScrollArea } from "@voloux/ui/core";

import type { ReactNode } from "react";

export function Page({ children }: { readonly children: ReactNode }) {
  const { scrollEnabled, handlers } = useNativeScrollArea("vertical");
  return (
    <ScrollView scrollEnabled={scrollEnabled} scrollEventThrottle={16} {...handlers}>
      {children}
    </ScrollView>
  );
}
```

## Public Exports

| Export                       | Category       | Role                                                                                   |
| ---------------------------- | -------------- | -------------------------------------------------------------------------------------- |
| `useNativeScrollArea`        | Hook           | Connects a `ScrollView` with the boxes inside, and keeps it still while one is dragged |
| `NativeTouchController`      | Controller     | One finger: the views under it, which of them has captured it, and whether it scrolls  |
| `NativeScrollAreaController` | Controller     | Tells whether a `ScrollView` has more content in a direction                           |
| `TouchActionResolver`        | Style resolver | Reads from the CSS property `touch-action` which drags an element handles itself       |

_Source: `packages/ui/src/core/native-touch/index.ts`._

## Responsibilities

- **The rules of a browser:** A finger scrolls while something under it or around it can still scroll that way. A box in between that handles drags along that axis (`touchAction`), or that has picked something up (`holdsTouch`), comes first.
- **One decision per finger:** All views enter the same touch, from the innermost one outward, and the direction is decided once, after 3px. When the finger scrolls, every box gets `onPointerCancel`, as in a browser.
- **Capture:** `setPointerCapture()` of a `Box` ends the touch for the boxes inside of it, and keeps the scroll areas around it still.
- **No renderer needed:** The controllers only read touch events, so they run in Node tests without React Native.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
