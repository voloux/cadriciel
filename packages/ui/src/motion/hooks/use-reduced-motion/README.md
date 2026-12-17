# `useReducedMotion`

Subscribes to the operating system reduced-motion preference across Web, Native, and Electron. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { useReducedMotion } from "@voloux/ui/motion";

export function Example() {
  const result = useReducedMotion();
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type      | Default | Description                          |
| ------------ | --------- | ------- | ------------------------------------ |
| None         | `void`    | None    | Takes zero parameters                |
| Return value | `boolean` | None    | Value returned by `useReducedMotion` |

_Source: `packages/ui/src/motion/hooks/use-reduced-motion/use_reduced_motion.web.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
