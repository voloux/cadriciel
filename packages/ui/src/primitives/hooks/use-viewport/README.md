# `useViewport`

Subscribes to viewport dimensions (`width` and `height`) with `SSR`-safe initial snapshots. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { useViewport } from "@voloux/ui/primitives";

export function Example() {
  const { height, width } = useViewport();
  return <p>{width > height ? "Landscape" : "Portrait"}</p>;
}
```

## Parameters and Return Value

| Parameter    | Type           | Default | Description                     |
| ------------ | -------------- | ------- | ------------------------------- |
| None         | `void`         | None    | Takes zero parameters           |
| Return value | `ViewportSize` | None    | Value returned by `useViewport` |

_Source: `packages/ui/src/primitives/hooks/use-viewport/use_viewport.web.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
