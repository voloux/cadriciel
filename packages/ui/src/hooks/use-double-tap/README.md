# `useDoubleTap`

Detects directional double-tap gestures within the configured time window. Exported from `@voloux/ui`.

## Usage

```tsx
import { useState } from "react";

import { useDoubleTap } from "@voloux/ui";
import { Box } from "@voloux/ui/primitives";

export function Example() {
  const [isLiked, setIsLiked] = useState(false);
  const { handleTap } = useDoubleTap({
    onDoubleTap: () => {
      setIsLiked(true);
    },
  });
  return <Box onPointerUp={handleTap}>{isLiked ? "Liked" : "Tap twice to like"}</Box>;
}
```

## Parameters and Return Value

| Parameter    | Type               | Default  | Description                               |
| ------------ | ------------------ | -------- | ----------------------------------------- |
| `options`    | `DoubleTapOptions` | Required | Configuration options object for the hook |
| Return value | `DoubleTapResult`  | None     | Value returned by `useDoubleTap`          |

_Source: `packages/ui/src/hooks/use-double-tap/use_double_tap.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.interaction.gestures` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
