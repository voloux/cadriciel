# `SplitPane`

`SplitPane` renders a resizable two-pane workspace layout supporting pointer dragging, keyboard arrow increments, controlled ratios, and collapsible primary panes. Exported from `@voloux/ui` and `@voloux/ui/layout`.

## Usage

```tsx
import { SplitPane } from "@voloux/ui/layout";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <SplitPane primary={<div>Primary</div>} secondary={<div>Secondary</div>} />
    </VolouxProvider>
  );
}
```

## Props

| Name            | Type                         | Default           | Description                                                              |
| --------------- | ---------------------------- | ----------------- | ------------------------------------------------------------------------ |
| `orientation`   | `"horizontal" \| "vertical"` | `undefined`       | Layout axis (`horizontal` or `vertical`)                                 |
| `initialRatio`  | `number`                     | `undefined`       | Configures initial ratio behavior                                        |
| `ratio`         | `number`                     | `undefined`       | Target width-to-height numeric aspect ratio                              |
| `minRatio`      | `number`                     | `undefined`       | Configures min ratio behavior                                            |
| `maxRatio`      | `number`                     | `undefined`       | Configures max ratio behavior                                            |
| `step`          | `number`                     | `undefined`       | Numeric increment step for pointer and keyboard adjustments              |
| `snapRatios`    | `readonly number[]`          | `undefined`       | Configures snap ratios behavior                                          |
| `collapsible`   | `boolean`                    | `undefined`       | Configures collapsible behavior                                          |
| `onRatioChange` | `((ratio: number) => void)`  | `undefined`       | Callback invoked on ratio change                                         |
| `primary`       | `ReactNode`                  | Required          | Configures primary behavior                                              |
| `secondary`     | `ReactNode`                  | Required          | Configures secondary behavior                                            |
| `handleLabel`   | `string`                     | `"Resize panels"` | Configures handle label behavior                                         |
| `id`            | `string`                     | `undefined`       | Explicit element identifier used for label association and DOM targeting |
| `testId`        | `string`                     | `undefined`       | Stable `data-testid` selector for automated tests                        |
| `style`         | `PrimitiveStyle`             | `undefined`       | Inline style overrides merged onto the root element                      |
| `ref`           | `Ref<unknown>`               | `undefined`       | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/split-pane/types/split_pane_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SplitPaneModel`, behavior in `SplitPaneController`, and style resolution in `SplitPaneStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.gestures`, `config.interaction.resizing`, `config.layout.zIndex`, `config.motion.durationScale`, `config.motion.layoutTransitions` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="separator"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
