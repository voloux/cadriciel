# `useResolvedDirection`

Resolves effective `ltr` or `rtl` reading direction from configuration and ambient document attributes. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { useResolvedDirection } from "@voloux/ui/surface";

export function Example() {
  const result = useResolvedDirection("auto");
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter         | Type                       | Default  | Description                              |
| ----------------- | -------------------------- | -------- | ---------------------------------------- |
| `configDirection` | `"ltr" \| "rtl" \| "auto"` | Required | Configures config direction behavior     |
| Return value      | `"ltr" \| "rtl"`           | None     | Value returned by `useResolvedDirection` |

_Source: `packages/ui/src/surface/hooks/use-resolved-direction/use_resolved_direction.web.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
