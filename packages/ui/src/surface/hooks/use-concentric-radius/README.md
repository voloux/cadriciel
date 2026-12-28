# `useConcentricRadius`

Reads parent corner radius from `ConcentricRadiusContext` to compute concentric nested radii. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { Card } from "@voloux/ui";
import { useConcentricRadius } from "@voloux/ui/surface";

function Picture() {
  // The corners of the picture run parallel to those of the card around it.
  const radius = useConcentricRadius(12);
  return <img alt="" src="/harbor.jpg" style={{ borderRadius: radius ?? 0, width: "100%" }} />;
}

export function Example() {
  return (
    <Card style={{ padding: 12 }}>
      <Picture />
    </Card>
  );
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
