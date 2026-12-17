# `useConcentricRadius`

Reads parent corner radius from `ConcentricRadiusContext` to compute concentric nested radii. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { useConcentricRadius } from "@voloux/ui/surface";

export function Example() {
  const result = useConcentricRadius();
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type             | Default     | Description                                                            |
| ------------ | ---------------- | ----------- | ---------------------------------------------------------------------- |
| `padding`    | `number`         | `undefined` | Inner padding subtracted from parent radius for concentric calculation |
| Return value | `number \| null` | None        | Value returned by `useConcentricRadius`                                |

_Source: `packages/ui/src/surface/hooks/use-concentric-radius/use_concentric_radius.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.geometry.concentricRadius`, `config.geometry.concentricRadiusFloor` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
