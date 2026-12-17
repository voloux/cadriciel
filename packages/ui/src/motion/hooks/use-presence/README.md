# `usePresence`

Manages mount and exit animation phases (`entering`, `entered`, `exiting`) with inert exit guards. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { usePresence } from "@voloux/ui/motion";

export function Example() {
  const result = usePresence(true);
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type              | Default     | Description                               |
| ------------ | ----------------- | ----------- | ----------------------------------------- |
| `present`    | `boolean`         | Required    | Configures present behavior               |
| `options`    | `PresenceOptions` | `undefined` | Configuration options object for the hook |
| Return value | `PresenceResult`  | None        | Value returned by `usePresence`           |

_Source: `packages/ui/src/motion/hooks/use-presence/use_presence.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
