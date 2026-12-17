# `ScrollArea`

`ScrollArea` renders a scrollable viewport container with configurable scrollbar styling, edge-fade masks, and scroll offset tracking across vertical and horizontal axes. Exported from `@voloux/ui` and `@voloux/ui/layout`.

## Usage

```tsx
import { ScrollArea } from "@voloux/ui/layout";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <ScrollArea>Content</ScrollArea>
    </VolouxProvider>
  );
}
```

## Props

| Name                   | Type                                                                | Default     | Description                                                              |
| ---------------------- | ------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `orientation`          | `"vertical" \| "horizontal" \| "both"`                              | `undefined` | Layout axis (`horizontal` or `vertical`)                                 |
| `showEdgeFades`        | `boolean`                                                           | `undefined` | Controls visibility of the edge fades                                    |
| `scrollbar`            | `"native" \| "overlay-thin" \| "hidden"`                            | `undefined` | Configures scrollbar behavior                                            |
| `fadeSize`             | `number`                                                            | `undefined` | Configures fade size behavior                                            |
| `onRefresh`            | `(() => void)`                                                      | `undefined` | Callback invoked on refresh                                              |
| `refreshing`           | `boolean`                                                           | `undefined` | Configures refreshing behavior                                           |
| `dragToPan`            | `boolean`                                                           | `undefined` | Configures drag to pan behavior                                          |
| `onScrollOffsetChange` | `\| ((offset: { readonly x: number; readonly y: number }) => void)` | `undefined` | Callback invoked on scroll offset change                                 |
| `contentStyle`         | `PrimitiveStyle`                                                    | `undefined` | Configures content style behavior                                        |
| `role`                 | `string`                                                            | `undefined` | Explicit `ARIA` role override for the root element                       |
| `ariaLabel`            | `string`                                                            | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`                   | `string`                                                            | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`               | `string`                                                            | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`                | `PrimitiveStyle`                                                    | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`                  | `Ref<unknown>`                                                      | `undefined` | Forwarded reference to the underlying host element                       |
| `children`             | `ReactNode`                                                         | `undefined` | Nested content rendered inside the component                             |

_Source: `packages/ui/src/components/scroll-area/types/scroll_area_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ScrollAreaModel`, behavior in `ScrollAreaController`, and style resolution in `ScrollAreaStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.gestures`, `config.layout.direction`, `config.layout.scrollbar` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
