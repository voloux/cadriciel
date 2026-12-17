# `VolouxThemeScript`

`VolouxThemeScript` renders a surface runtime component for `@voloux/ui`. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { VolouxThemeScript } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <VolouxThemeScript />
    </VolouxProvider>
  );
}
```

## Props

| Name    | Type     | Default     | Description               |
| ------- | -------- | ----------- | ------------------------- |
| `nonce` | `string` | `undefined` | Configures nonce behavior |

_Source: `packages/ui/src/surface/components/voloux-theme-script/types/voloux_theme_script_props.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
