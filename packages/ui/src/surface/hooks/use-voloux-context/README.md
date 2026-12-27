# `useVolouxContext`

Returns the full `VolouxContextValue` including config, tokens, scheme, direction, and contrast state. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { useVolouxContext } from "@voloux/ui/surface";

export function Example() {
  const { config, direction, scheme } = useVolouxContext();
  return (
    <p>
      {config.preset}, {scheme}, {direction === "rtl" ? "right to left" : "left to right"}
    </p>
  );
}
```

## Parameters and Return Value

| Parameter    | Type                 | Default | Description                          |
| ------------ | -------------------- | ------- | ------------------------------------ |
| None         | `void`               | None    | Takes zero parameters                |
| Return value | `VolouxContextValue` | None    | Value returned by `useVolouxContext` |

_Source: `packages/ui/src/surface/hooks/use-voloux-context/use_voloux_context.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
