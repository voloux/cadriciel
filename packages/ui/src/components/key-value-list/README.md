# `KeyValueList`

`KeyValueList` renders a responsive metadata grid displaying label-value pairs with optional dividers, status badges, and one-click clipboard copy actions. Exported from `@voloux/ui` and `@voloux/ui/collections`.

## Usage

```tsx
import { KeyValueList } from "@voloux/ui/collections";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <KeyValueList items={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name        | Type                                     | Default     | Description                                                              |
| ----------- | ---------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `items`     | `readonly KeyValueItem[]`                | Required    | Collection of data items rendered by the component                       |
| `columns`   | `1 \| 2 \| 3 \| 4`                       | `undefined` | Column definitions configuring headers, widths, and cell rendering       |
| `dividers`  | `boolean`                                | `undefined` | Configures dividers behavior                                             |
| `onCopy`    | `((key: string, value: string) => void)` | `undefined` | Callback invoked on copy                                                 |
| `ariaLabel` | `string`                                 | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`        | `string`                                 | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`    | `string`                                 | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`     | `PrimitiveStyle`                         | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`       | `Ref<unknown>`                           | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/key-value-list/types/key_value_list_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `KeyValueListModel`, behavior in `KeyValueListController`, and style resolution in `KeyValueListStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.motion.reducedMotion`, `config.surface.border`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.tabularNumerals` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
