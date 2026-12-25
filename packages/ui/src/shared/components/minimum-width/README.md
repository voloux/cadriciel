# `MinimumWidth`

`MinimumWidth` keeps the column around it at least as wide as a control needs, but never wider than the room there is. Internal module consumed by higher-level `@voloux/ui` components.

## Usage

```tsx
import { Box, TextPrimitive } from "@voloux/ui/primitives";

import { MinimumWidth } from "../../index.js";

export function Example() {
  return (
    <Box style={{ display: "inline-flex", flexDirection: "column", maxWidth: "100%" }}>
      <TextPrimitive>Short</TextPrimitive>
      <MinimumWidth width={200} />
    </Box>
  );
}
```

## Public Exports

| Export              | Role                                            |
| ------------------- | ----------------------------------------------- |
| `MinimumWidth`      | Invisible line that widens the column around it |
| `MinimumWidthProps` | Props of `MinimumWidth`: the `width` in pixels  |

_Source: `packages/ui/src/shared/components/minimum-width/index.ts`._

## Responsibilities

- **Layout:** A `minWidth` wins over the size of the container, so a control with one sticks out of a narrow card, and a plain width holds flex items and `1fr` columns open. This line asks for the width only where there is room. In a column with a `gap`, pass the same `gap`, so that the line takes no room itself.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
