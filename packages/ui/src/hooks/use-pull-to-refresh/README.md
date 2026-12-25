# `usePullToRefresh`

Tracks vertical overscroll pull distance, threshold tension, and async refresh lifecycles. Exported from `@voloux/ui`.

## Usage

```tsx
import { useRef } from "react";

import { usePullToRefresh } from "@voloux/ui";
import { Box, ScrollViewPrimitive } from "@voloux/ui/primitives";

export function Inbox({ onRefresh }: { readonly onRefresh: () => void }) {
  const offsetRef = useRef(0);
  const pull = usePullToRefresh({ isAtTop: () => offsetRef.current <= 0, onRefresh });
  return (
    <ScrollViewPrimitive
      onScroll={({ offsetY }) => {
        offsetRef.current = offsetY;
      }}
      style={{ height: 320 }}
    >
      <Box {...pull.handlers} swipeDirections={pull.swipeDirections}>
        {pull.isReady ? "Release to refresh" : "Pull to refresh"}
      </Box>
    </ScrollViewPrimitive>
  );
}
```

Put the handlers on the content that scrolls and pass on `swipeDirections`, so that the browser leaves the pull to the hook.

## Parameters and Return Value

| Parameter    | Type                   | Default  | Description                               |
| ------------ | ---------------------- | -------- | ----------------------------------------- |
| `options`    | `PullToRefreshOptions` | Required | Configuration options object for the hook |
| Return value | `PullToRefreshResult`  | None     | Value returned by `usePullToRefresh`      |

_Source: `packages/ui/src/hooks/use-pull-to-refresh/use_pull_to_refresh.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.interaction.gestures` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
