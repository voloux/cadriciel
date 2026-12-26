# `PressablePrimitive`

`PressablePrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { PressablePrimitive } from "@voloux/ui/primitives";

export function Example() {
  return <PressablePrimitive>Content</PressablePrimitive>;
}
```

## Props

| Name                       | Type                                                             | Default     | Description                                                                                                       |
| -------------------------- | ---------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------- |
| `ref`                      | `Ref<unknown>`                                                   | `undefined` | Forwarded reference to the underlying host element                                                                |
| `href`                     | `string`                                                         | `undefined` | Destination URL for anchor navigation                                                                             |
| `target`                   | `"_self" \| "_blank" \| "_parent" \| "_top"`                     | `undefined` | Browsing context target for anchor navigation                                                                     |
| `rel`                      | `string`                                                         | `undefined` | Link relationship attribute appended on anchor elements                                                           |
| `disabled`                 | `boolean`                                                        | `undefined` | Disables interaction and applies muted visual styling when `true`                                                 |
| `accessibleDisabled`       | `boolean`                                                        | `undefined` | Keeps the disabled control focusable via `aria-disabled`                                                          |
| `ariaDisabled`             | `boolean`                                                        | `undefined` | Configures aria disabled behavior                                                                                 |
| `ariaBusy`                 | `boolean`                                                        | `undefined` | Marks the control as busy (for example a loading button) for assistive technology                                 |
| `type`                     | `"button" \| "submit" \| "reset"`                                | `undefined` | Native button or input type attribute                                                                             |
| `hitSlop`                  | `number \| HitSlopInsets`                                        | `undefined` | Configures hit slop behavior                                                                                      |
| `expandHitTarget`          | `boolean`                                                        | `undefined` | Lets a small control respond around its edges: 24px across for a mouse, `touchTargetMin` for touch                |
| `role`                     | `string`                                                         | `undefined` | Explicit `ARIA` role override for the root element                                                                |
| `ariaLabel`                | `string`                                                         | `undefined` | Accessible label exposed to assistive technologies                                                                |
| `ariaLabelledBy`           | `string`                                                         | `undefined` | Identifier of the element that names this control                                                                 |
| `ariaPressed`              | `boolean \| "mixed"`                                             | `undefined` | Pressed state announced for toggle buttons                                                                        |
| `ariaExpanded`             | `boolean`                                                        | `undefined` | Expanded state announced for disclosure triggers                                                                  |
| `ariaSelected`             | `boolean`                                                        | `undefined` | Configures aria selected behavior                                                                                 |
| `ariaChecked`              | `boolean \| "mixed"`                                             | `undefined` | Configures aria checked behavior                                                                                  |
| `ariaHasPopup`             | `boolean \| "menu" \| "listbox" \| "tree" \| "grid" \| "dialog"` | `undefined` | Popup type announced for menu, listbox, or dialog triggers                                                        |
| `ariaControls`             | `string`                                                         | `undefined` | Identifier of the element controlled by this trigger                                                              |
| `ariaActiveDescendant`     | `string`                                                         | `undefined` | Identifier of the highlighted option while focus stays on a combobox trigger                                      |
| `ariaDescribedBy`          | `string`                                                         | `undefined` | Identifier of the element that describes this control                                                             |
| `ariaErrorMessage`         | `string`                                                         | `undefined` | Configures aria error message behavior                                                                            |
| `ariaInvalid`              | `boolean`                                                        | `undefined` | Configures aria invalid behavior                                                                                  |
| `ariaRequired`             | `boolean`                                                        | `undefined` | Configures aria required behavior                                                                                 |
| `ariaCurrent`              | `boolean \| "page" \| "step" \| "location" \| "date" \| "time"`  | `undefined` | Configures aria current behavior                                                                                  |
| `tabIndex`                 | `number`                                                         | `undefined` | Configures tab index behavior                                                                                     |
| `id`                       | `string`                                                         | `undefined` | Explicit element identifier used for label association and DOM targeting                                          |
| `className`                | `string`                                                         | `undefined` | Optional CSS class name forwarded on web renderers                                                                |
| `dataAttributes`           | `Readonly<Record<string, string>>`                               | `undefined` | Configures data attributes behavior                                                                               |
| `translate`                | `"yes" \| "no"`                                                  | `undefined` | Configures translate behavior                                                                                     |
| `render`                   | `SlotRenderProp`                                                 | `undefined` | Element or function that is drawn instead of a button or a link, with the same content                            |
| `passive`                  | `boolean`                                                        | `undefined` | Steps aside, as if only the content were there, for example because it is a control itself. Use it with `render`  |
| `testId`                   | `string`                                                         | `undefined` | Stable `data-testid` selector for automated tests                                                                 |
| `suppressDefaultFocusRing` | `boolean`                                                        | `undefined` | Configures suppress default focus ring behavior                                                                   |
| `focusRing`                | `"outside" \| "inside"`                                          | `"outside"` | Placement of the default focus ring. Use `"inside"` where a clipped or scrolling container would cut the ring off |
| `style`                    | `PrimitiveStyle`                                                 | `undefined` | Inline style overrides merged onto the root element                                                               |
| `onPress`                  | `(() => void)`                                                   | `undefined` | Callback invoked on primary pointer click or keyboard activation                                                  |
| `onPressIn`                | `(() => void)`                                                   | `undefined` | Callback invoked on press in                                                                                      |
| `onPressOut`               | `(() => void)`                                                   | `undefined` | Callback invoked on press out                                                                                     |
| `onLongPress`              | `(() => void)`                                                   | `undefined` | Callback invoked on long press                                                                                    |
| `onHoverIn`                | `(() => void)`                                                   | `undefined` | Callback invoked on hover in                                                                                      |
| `onHoverOut`               | `(() => void)`                                                   | `undefined` | Callback invoked on hover out                                                                                     |
| `onFocus`                  | `(() => void)`                                                   | `undefined` | Callback invoked when the control receives focus                                                                  |
| `onBlur`                   | `(() => void)`                                                   | `undefined` | Callback invoked when the control loses focus                                                                     |
| `onKeyDown`                | `((event: PressableKeyEvent) => void)`                           | `undefined` | Callback invoked on keyboard keydown events                                                                       |
| `children`                 | `ReactNode`                                                      | `undefined` | Nested content rendered inside the component                                                                      |

_Source: `packages/ui/src/primitives/components/pressable-primitive/types/pressable_primitive_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `PressablePrimitiveModel` and behavior in `PressablePrimitiveController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.press` from the active `VolouxProvider` context.
- **Controls inside:** A press or a key on a link, button, or text box inside, or in a panel that one of them has opened, reaches only that control.
- **Keyboard focus:** A button that is disabled while the keyboard is on it, such as "Next page" on the last page, keeps the focus: it is marked with `aria-disabled` and ignores all keys, and gets the native `disabled` once the focus leaves it.
- **Touch screens:** A tap presses the control that was touched. For `config.interaction.press.touchSyntheticMouseDelayMs` after a touch, all others ignore clicks: when a touch closes a layer at once, the browser clicks what lies below it.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
