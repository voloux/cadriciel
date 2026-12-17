# `Kbd`

`Kbd` renders a keycap shortcut indicator that adapts modifier glyphs per operating system platform and supports pressed visual feedback and custom sequence separators. Exported from `@voloux/ui` and `@voloux/ui/typography`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { Kbd } from "@voloux/ui/typography";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Kbd keys={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name        | Type                                                            | Default              | Description                                                              |
| ----------- | --------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------ |
| `keys`      | `readonly string[]`                                             | Required             | Keyboard shortcut key tokens rendered as keycaps                         |
| `platform`  | `"auto" \| "mac" \| "ios" \| "windows" \| "linux" \| "android"` | `undefined`          | Configures platform behavior                                             |
| `pressed`   | `boolean`                                                       | `undefined`          | Configures pressed behavior                                              |
| `size`      | `"xs" \| "sm" \| "md"`                                          | `undefined`          | Control sizing step scaled by active geometry density                    |
| `separator` | `string`                                                        | `undefined`          | Configures separator behavior                                            |
| `id`        | `string`                                                        | `undefined`          | Explicit element identifier used for label association and DOM targeting |
| `testId`    | `string`                                                        | `undefined`          | Stable `data-testid` selector for automated tests                        |
| `ariaLabel` | `string`                                                        | `sequence.ariaLabel` | Accessible label exposed to assistive technologies                       |
| `style`     | `PrimitiveStyle`                                                | `undefined`          | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/kbd/types/kbd_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `KbdModel`, behavior in `KbdController`, and style resolution in `KbdStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.motion.reducedMotion`, `config.surface.border`, `config.surface.elevation`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.uiTransform` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="img"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
