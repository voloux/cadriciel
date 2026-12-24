# `Grid`

`Grid` renders a two-dimensional responsive grid layout supporting fixed column counts, auto-fit minimum column widths, custom track templates, and semantic spacing tokens. Exported from `@voloux/ui` and `@voloux/ui/layout`.

## Usage

```tsx
import { Grid } from "@voloux/ui/layout";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Grid>Content</Grid>
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                                                            | Default     | Description                                                                |
| ---------------- | --------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------- |
| `columns`        | `number \| string`                                              | `undefined` | Column definitions configuring headers, widths, and cell rendering         |
| `minColumnWidth` | `number \| string`                                              | `undefined` | Configures min column width behavior                                       |
| `gap`            | `number \| string`                                              | `undefined` | Space between children: pixels, a spacing step (`"3"`), or a size (`"md"`) |
| `rowGap`         | `number \| string`                                              | `undefined` | Space between rows, in the same units as `gap`                             |
| `columnGap`      | `number \| string`                                              | `undefined` | Space between columns, in the same units as `gap`                          |
| `align`          | `"start" \| "center" \| "end" \| "stretch" \| "baseline"`       | `undefined` | Cross-axis alignment of child items                                        |
| `justify`        | `"start" \| "center" \| "end" \| "stretch"`                     | `undefined` | Main-axis distribution of child items                                      |
| `autoFlow`       | `"row" \| "column" \| "dense" \| "row dense" \| "column dense"` | `undefined` | Configures auto flow behavior                                              |
| `as`             | `BoxProps["as"]`                                                | `undefined` | Semantic host element tag rendered on web platforms                        |
| `role`           | `string`                                                        | `undefined` | Explicit `ARIA` role override for the root element                         |
| `ariaLabel`      | `string`                                                        | `undefined` | Accessible label exposed to assistive technologies                         |
| `id`             | `string`                                                        | `undefined` | Explicit element identifier used for label association and DOM targeting   |
| `testId`         | `string`                                                        | `undefined` | Stable `data-testid` selector for automated tests                          |
| `style`          | `PrimitiveStyle`                                                | `undefined` | Inline style overrides merged onto the root element                        |
| `ref`            | `Ref<unknown>`                                                  | `undefined` | Forwarded reference to the underlying host element                         |
| `children`       | `ReactNode`                                                     | `undefined` | Nested content rendered inside the component                               |

_Source: `packages/ui/src/components/grid/types/grid_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `GridModel`, behavior in `GridController`, and style resolution in `GridStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.motion.durationScale`, `config.motion.layoutTransitions`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
