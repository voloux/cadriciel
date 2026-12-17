# `usePullToRefresh`

Tracks vertical overscroll pull distance, threshold tension, and async refresh lifecycles. Exported from `@voloux/ui`.

## Usage

```tsx
import { usePullToRefresh } from "@voloux/ui";

export function Example() {
  const result = usePullToRefresh({ onRefresh: async () => {} });
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type                   | Default  | Description                               |
| ------------ | ---------------------- | -------- | ----------------------------------------- |
| `options`    | `PullToRefreshOptions` | Required | Configuration options object for the hook |
| Return value | `PullToRefreshResult`  | None     | Value returned by `usePullToRefresh`      |

_Source: `packages/ui/src/hooks/use-pull-to-refresh/use_pull_to_refresh.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.interaction.gestures` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
