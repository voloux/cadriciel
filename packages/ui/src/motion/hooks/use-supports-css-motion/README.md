# `useSupportsCssMotion`

Detects browser support for modern `CSS` motion features such as `linear()` easing curves. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { useSupportsCssMotion } from "@voloux/ui/motion";

export function Example() {
  const result = useSupportsCssMotion();
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type      | Default | Description                              |
| ------------ | --------- | ------- | ---------------------------------------- |
| None         | `void`    | None    | Takes zero parameters                    |
| Return value | `boolean` | None    | Value returned by `useSupportsCssMotion` |

_Source: `packages/ui/src/motion/hooks/use-supports-css-motion/use_supports_css_motion.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
