# `useProviderTheme`

Structurally memoizes configuration parsing, resolution, system-contrast elevation, and token compilation for `VolouxProvider`. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { useProviderTheme } from "@voloux/ui/surface";

/** Shows the main color of another theme without a provider for it. */
export function Example() {
  const { tokens } = useProviderTheme({ palette: { brand: "#0F766E", neutral: "#64748B" } }, null);
  return (
    <span
      style={{
        background: tokens.light.ramps.brand.step9,
        borderRadius: tokens.radii.full,
        display: "inline-block",
        height: 24,
        width: 24,
      }}
    />
  );
}
```

## Parameters and Return Value

| Parameter             | Type                                  | Default  | Description                                                      |
| --------------------- | ------------------------------------- | -------- | ---------------------------------------------------------------- |
| `input`               | `VolouxConfig \| PartialVolouxConfig` | Required | Full or partial `VolouxConfig` object supplied to the provider   |
| `parent`              | `VolouxContextValue \| null`          | Required | Parent `VolouxContextValue` inherited from an enclosing provider |
| `prefersContrastMore` | `unknown`                             | `false`  | Indicates whether the host system requests higher contrast       |
| Return value          | `ProviderTheme`                       | None     | Value returned by `useProviderTheme`                             |

_Source: `packages/ui/src/surface/hooks/use-provider-theme/use_provider_theme.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
