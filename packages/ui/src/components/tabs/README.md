# `Tabs`

`Tabs` renders an accessible WAI-`ARIA` tablist with underline, pill, segmented, and glass variants, keyboard arrow navigation, badges, and `RTL` support. Exported from `@voloux/ui` and `@voloux/ui/navigation`.

## Usage

```tsx
import { Tabs } from "@voloux/ui/navigation";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Tabs items={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name           | Type                                       | Default                        | Description                                                              |
| -------------- | ------------------------------------------ | ------------------------------ | ------------------------------------------------------------------------ |
| `items`        | `ReadonlyArray<TabItem<TValue>>`           | Required                       | Collection of data items rendered by the component                       |
| `value`        | `TValue`                                   | `undefined`                    | Controlled value of the component                                        |
| `defaultValue` | `TValue`                                   | `undefined`                    | Initial value used in uncontrolled mode                                  |
| `onChange`     | `((value: TValue) => void)`                | `undefined`                    | Callback invoked whenever the active value changes                       |
| `variant`      | `TabsVariant`                              | `config.defaults.tabs.variant` | Visual layout variant for the component                                  |
| `orientation`  | `"horizontal" \| "vertical"`               | `"horizontal"`                 | Layout axis (`horizontal` or `vertical`)                                 |
| `tone`         | `SemanticTone`                             | `"brand"`                      | Semantic color ramp applied to background, border, and foreground tokens |
| `fullWidth`    | `boolean`                                  | `undefined`                    | Stretches the control to fill the inline width of its container          |
| `reorderable`  | `boolean`                                  | `undefined`                    | Configures reorderable behavior                                          |
| `onReorder`    | `((nextOrder: readonly TValue[]) => void)` | `undefined`                    | Callback invoked on reorder                                              |
| `swipeable`    | `boolean`                                  | `undefined`                    | Configures swipeable behavior                                            |
| `ariaLabel`    | `string`                                   | `"Tabs"`                       | Accessible label exposed to assistive technologies                       |
| `id`           | `string`                                   | `generatedId`                  | Explicit element identifier used for label association and DOM targeting |
| `testId`       | `string`                                   | `undefined`                    | Stable `data-testid` selector for automated tests                        |
| `ref`          | `Ref<unknown>`                             | `undefined`                    | Forwarded reference to the underlying host element                       |
| `style`        | `PrimitiveStyle`                           | `undefined`                    | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/tabs/types/tabs_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TabsModel`, behavior in `TabsController`, and style resolution in `TabsStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.tabs`, `config.geometry.concentricRadius`, `config.interaction.dragAndDrop`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.preventWeightShift` from the active `VolouxProvider` context.
- **Narrow containers:** Tabs that do not fit next to each other scroll sideways; the selected one then has no shadow, which the edge of the list would cut off. Where the panel would get too narrow beside vertical tabs, it moves below them.
- **Removed tabs:** Without `value`, the nearest tab after or before the active one becomes active when that one is removed from `items`. `onChange` only reports what people choose.
- **Accessibility and keyboard support:** Automatically exposes `role="tab"`, `role="tablist"`, `role="tabpanel"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
