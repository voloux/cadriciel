# `useSpringValue`

Animates a scalar numeric value with damped spring physics and automatic frame cleanup. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { useSpringValue } from "@voloux/ui/motion";

export function Example() {
  const result = useSpringValue(1);
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type                 | Default  | Description                               |
| ------------ | -------------------- | -------- | ----------------------------------------- |
| `options`    | `SpringValueOptions` | Required | Configuration options object for the hook |
| Return value | `SpringValueResult`  | None     | Value returned by `useSpringValue`        |

_Source: `packages/ui/src/motion/hooks/use-spring-value/use_spring_value.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
