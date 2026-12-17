# `usePrefersContrast`

Subscribes to the operating system `(prefers-contrast: more)` media query across platforms. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { usePrefersContrast } from "@voloux/ui/surface";

export function Example() {
  const result = usePrefersContrast();
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type      | Default | Description                            |
| ------------ | --------- | ------- | -------------------------------------- |
| None         | `void`    | None    | Takes zero parameters                  |
| Return value | `boolean` | None    | Value returned by `usePrefersContrast` |

_Source: `packages/ui/src/surface/hooks/use-prefers-contrast/use_prefers_contrast.web.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
