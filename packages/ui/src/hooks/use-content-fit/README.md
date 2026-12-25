# `useContentFit`

Tells whether all entries of a row fit into it, so a component only turns the row into a scrolling area where it has to. Internal hook located at `packages/ui/src/hooks/use-content-fit`.

## Usage

```tsx
import { useRef } from "react";

import { useContentFit } from "./index.js";

export function Example() {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const isFitting = useContentFit(rowRef);
  return (
    <div
      ref={rowRef}
      style={{
        display: "flex",
        position: "relative",
        minWidth: 0,
        overflowX: isFitting ? undefined : "auto",
      }}
    >
      <button type="button">First</button>
      <button type="button">Second</button>
    </div>
  );
}
```

## Parameters and Return Value

| Parameter    | Type                 | Default  | Description                                                    |
| ------------ | -------------------- | -------- | -------------------------------------------------------------- |
| `ref`        | `RefObject<unknown>` | Required | Row to measure; it needs `position: "relative"`, `minWidth: 0` |
| Return value | `boolean`            | None     | `true` once the entries are known to fit next to each other    |

_Source: `packages/ui/src/hooks/use-content-fit/use_content_fit.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Returns `false` on the server and on React Native, so the row can scroll wherever nobody has measured it.
- **Stability:** Compares where the entries stand with the width of the row, which does not depend on whether the row scrolls. Measures before the browser paints, and again when the row or an entry changes its size and when entries come or go.
