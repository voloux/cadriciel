# `Divider`

`Divider` renders a visual and semantic separator for dividing content sections horizontally or vertically, with optional inline labels. Exported from `@voloux/ui` and `@voloux/ui/layout`.

## Usage

```tsx
import { Divider } from "@voloux/ui/layout";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Divider />
    </VolouxProvider>
  );
}
```

## Props

| Name          | Type                                | Default     | Description                                                              |
| ------------- | ----------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `orientation` | `"horizontal" \| "vertical"`        | `undefined` | Layout axis (`horizontal` or `vertical`)                                 |
| `variant`     | `"hairline" \| "inset" \| "dashed"` | `undefined` | Visual layout variant for the component                                  |
| `label`       | `ReactNode`                         | `undefined` | Visible text label associated with the control                           |
| `animated`    | `boolean`                           | `undefined` | Configures animated behavior                                             |
| `decorative`  | `boolean`                           | `undefined` | Configures decorative behavior                                           |
| `ariaLabel`   | `string`                            | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`          | `string`                            | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`      | `string`                            | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`       | `PrimitiveStyle`                    | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`         | `Ref<unknown>`                      | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/divider/types/divider_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `DividerModel`, behavior in `DividerController`, and style resolution in `DividerStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.color.darkModel`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.surface.border`, `config.surface.material`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
