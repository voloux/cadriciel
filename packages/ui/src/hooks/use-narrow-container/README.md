# `useNarrowContainer`

Reports when an element's wide layout does not fit the container it was placed in, so a component can switch layout inside a drawer, a sidebar, or a form column where a viewport breakpoint stays wide. Internal hook located at `packages/ui/src/hooks/use-narrow-container`.

## Usage

```tsx
import { useRef } from "react";

import { useNarrowContainer } from "./index.js";

export function Example() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isNarrow = useNarrowContainer(rootRef);
  return (
    <div ref={rootRef} style={{ maxWidth: "100%" }}>
      {isNarrow ? "One month" : "Two months"}
    </div>
  );
}
```

## Parameters and Return Value

| Parameter    | Type                 | Default  | Description                                                  |
| ------------ | -------------------- | -------- | ------------------------------------------------------------ |
| `ref`        | `RefObject<unknown>` | Required | Element to measure; it needs `maxWidth: "100%"`              |
| Return value | `boolean`            | None     | `true` while the container is too narrow for the wide layout |

_Source: `packages/ui/src/hooks/use-narrow-container/use_narrow_container.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Returns `false` on the server, on React Native, and before the first measurement, so the first render is the same everywhere.
- **Stability:** Remembers how much room was missing and only widens again once the container has grown by that much, also when the element gets just one column of it. Measures before the browser paints, so the wide layout never flashes.
