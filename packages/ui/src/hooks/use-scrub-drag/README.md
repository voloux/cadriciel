# `useScrubDrag`

Converts horizontal pointer drags into fine or coarse numeric scrubbing deltas with modifier multipliers. Exported from `@voloux/ui`.

## Usage

```tsx
import { useScrubDrag } from "@voloux/ui";

export function Example() {
  const result = useScrubDrag({ value: 50, step: 1, onChange: () => {} });
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type               | Default  | Description                               |
| ------------ | ------------------ | -------- | ----------------------------------------- |
| `options`    | `ScrubDragOptions` | Required | Configuration options object for the hook |
| Return value | `ScrubDragResult`  | None     | Value returned by `useScrubDrag`          |

_Source: `packages/ui/src/hooks/use-scrub-drag/use_scrub_drag.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.interaction.scrubbing` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
