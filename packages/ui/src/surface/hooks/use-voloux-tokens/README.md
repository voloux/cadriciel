# `useVolouxTokens`

Returns the active `CompiledTokenSet` from the nearest `VolouxProvider`. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { useColorScheme, useVolouxTokens } from "@voloux/ui/surface";

export function Example() {
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  return (
    <p
      style={{
        borderRadius: tokens.radii.md,
        color: tokens[scheme].foregroundMuted,
        fontSize: tokens.typography.sm.fontSize,
        padding: tokens.spacing["3"],
      }}
    >
      Painted with the tokens of the brand
    </p>
  );
}
```

## Parameters and Return Value

| Parameter    | Type               | Default | Description                         |
| ------------ | ------------------ | ------- | ----------------------------------- |
| None         | `void`             | None    | Takes zero parameters               |
| Return value | `CompiledTokenSet` | None    | Value returned by `useVolouxTokens` |

_Source: `packages/ui/src/surface/hooks/use-voloux-tokens/use_voloux_tokens.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
