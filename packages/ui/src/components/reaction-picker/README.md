# `ReactionPicker`

`ReactionPicker` renders an emoji reaction bar with toggleable counters, quick-access row limit, and an optional expandable searchable reaction popover. Exported from `@voloux/ui` and `@voloux/ui/selection`.

## Usage

```tsx
import { ReactionPicker } from "@voloux/ui/selection";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <ReactionPicker reactions={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name                  | Type                                                | Default                 | Description                                                              |
| --------------------- | --------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------ |
| `reactions`           | `readonly ReactionItem[]`                           | Required                | Configures reactions behavior                                            |
| `selectedIds`         | `readonly string[]`                                 | `undefined`             | Configures selected ids behavior                                         |
| `defaultSelectedIds`  | `readonly string[]`                                 | `undefined`             | Initial uncontrolled selected ids                                        |
| `onToggleReaction`    | `((reactionId: string, selected: boolean) => void)` | `undefined`             | Callback invoked on toggle reaction                                      |
| `onLongPressReaction` | `((reactionId: string) => void)`                    | `undefined`             | Callback invoked on long press reaction                                  |
| `expandable`          | `boolean`                                           | `undefined`             | Configures expandable behavior                                           |
| `maxQuickCount`       | `number`                                            | `undefined`             | Configures max quick count behavior                                      |
| `searchPlaceholder`   | `string`                                            | `"Search reactions..."` | Configures search placeholder behavior                                   |
| `disabled`            | `boolean`                                           | `undefined`             | Disables interaction and applies muted visual styling when `true`        |
| `ariaLabel`           | `string`                                            | `"Reactions"`           | Accessible label exposed to assistive technologies                       |
| `id`                  | `string`                                            | `undefined`             | Explicit element identifier used for label association and DOM targeting |
| `testId`              | `string`                                            | `undefined`             | Stable `data-testid` selector for automated tests                        |
| `style`               | `PrimitiveStyle`                                    | `undefined`             | Inline style overrides merged onto the root element                      |
| `ref`                 | `Ref<unknown>`                                      | `undefined`             | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/reaction-picker/types/reaction_picker_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ReactionPickerModel` and behavior in `ReactionPickerController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.interaction.focusRing`, `config.layout.zIndex`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
