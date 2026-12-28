# `Masonry`

`Masonry` renders a multi-column masonry grid that balances variable-height cards deterministically across columns using estimated heights or direct children. Exported from `@voloux/ui` and `@voloux/ui/layout`.

## Usage

```tsx
import { Masonry } from "@voloux/ui/layout";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Masonry>Content</Masonry>
    </VolouxProvider>
  );
}
```

## Props

| Name        | Type                     | Default     | Description                                                                |
| ----------- | ------------------------ | ----------- | -------------------------------------------------------------------------- |
| `columns`   | `number`                 | `2`         | Number of columns next to each other                                       |
| `gap`       | `number \| string`       | `undefined` | Space between children: pixels, a spacing step (`"3"`), or a size (`"md"`) |
| `items`     | `readonly MasonryItem[]` | `undefined` | Collection of data items rendered by the component                         |
| `as`        | `BoxProps["as"]`         | `undefined` | Semantic host element tag rendered on web platforms                        |
| `role`      | `string`                 | `undefined` | Explicit `ARIA` role override for the root element                         |
| `ariaLabel` | `string`                 | `undefined` | Accessible label exposed to assistive technologies                         |
| `id`        | `string`                 | `undefined` | Explicit element identifier used for label association and DOM targeting   |
| `testId`    | `string`                 | `undefined` | Stable `data-testid` selector for automated tests                          |
| `style`     | `PrimitiveStyle`         | `undefined` | Inline style overrides merged onto the root element                        |
| `ref`       | `Ref<unknown>`           | `undefined` | Forwarded reference to the underlying host element                         |
| `children`  | `ReactNode`              | `undefined` | Nested content rendered inside the component                               |

_Source: `packages/ui/src/components/masonry/types/masonry_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `MasonryModel`, behavior in `MasonryController`, and style resolution in `MasonryStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.motion.durationScale`, `config.motion.layoutTransitions`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
