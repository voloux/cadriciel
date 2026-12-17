# `useReducedTransparency`

Subscribes to the operating system reduced-transparency preference across platforms. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { useReducedTransparency } from "@voloux/ui/surface";

export function Example() {
  const result = useReducedTransparency();
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type      | Default | Description                                |
| ------------ | --------- | ------- | ------------------------------------------ |
| None         | `void`    | None    | Takes zero parameters                      |
| Return value | `boolean` | None    | Value returned by `useReducedTransparency` |

_Source: `packages/ui/src/surface/hooks/use-reduced-transparency/use_reduced_transparency.web.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
