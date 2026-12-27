# `useVolouxConfig`

Returns the active `ResolvedVolouxConfig` from the nearest `VolouxProvider`. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { useVolouxConfig } from "@voloux/ui/surface";

export function Example() {
  const config = useVolouxConfig();
  return <p>Controls are at least {config.geometry.touchTargetMin}px high on touch screens.</p>;
}
```

## Parameters and Return Value

| Parameter    | Type                   | Default | Description                         |
| ------------ | ---------------------- | ------- | ----------------------------------- |
| None         | `void`                 | None    | Takes zero parameters               |
| Return value | `ResolvedVolouxConfig` | None    | Value returned by `useVolouxConfig` |

_Source: `packages/ui/src/surface/hooks/use-voloux-config/use_voloux_config.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
