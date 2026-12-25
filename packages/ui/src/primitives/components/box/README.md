# `Box`

`Box` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { Box } from "@voloux/ui/primitives";

export function Example() {
  return <Box>Content</Box>;
}
```

## Props

| Name                   | Type                                                                              | Default     | Description                                                                                                      |
| ---------------------- | --------------------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------- |
| `as`                   | `\| "div" \| "span" \| "section" \| "article" \| "header" \| "footer" \| "mai...` | `"div"`     | Semantic host element tag rendered on web platforms                                                              |
| `ref`                  | `Ref<unknown>`                                                                    | `undefined` | Forwarded reference to the underlying host element                                                               |
| `role`                 | `string`                                                                          | `undefined` | Explicit `ARIA` role override for the root element                                                               |
| `ariaLabel`            | `string`                                                                          | `undefined` | Accessible label exposed to assistive technologies                                                               |
| `ariaLabelledBy`       | `string`                                                                          | `undefined` | Identifier of the element that labels this control                                                               |
| `ariaDescribedBy`      | `string`                                                                          | `undefined` | Identifier of the element that describes this control                                                            |
| `ariaErrorMessage`     | `string`                                                                          | `undefined` | Configures aria error message behavior                                                                           |
| `ariaInvalid`          | `boolean`                                                                         | `undefined` | Configures aria invalid behavior                                                                                 |
| `ariaRequired`         | `boolean`                                                                         | `undefined` | Configures aria required behavior                                                                                |
| `ariaHidden`           | `boolean`                                                                         | `undefined` | Hides decorative content from the accessibility tree when `true`                                                 |
| `ariaLive`             | `"off" \| "polite" \| "assertive"`                                                | `undefined` | Politeness level for dynamic live region announcements                                                           |
| `ariaModal`            | `boolean`                                                                         | `undefined` | Marks an overlay container as modal for assistive technologies                                                   |
| `ariaMultiSelectable`  | `boolean`                                                                         | `undefined` | Marks a list or grid in which several options can be selected                                                    |
| `ariaExpanded`         | `boolean`                                                                         | `undefined` | Expanded state announced for disclosure triggers                                                                 |
| `ariaPressed`          | `boolean`                                                                         | `undefined` | Pressed state announced for toggle buttons                                                                       |
| `ariaSelected`         | `boolean`                                                                         | `undefined` | Configures aria selected behavior                                                                                |
| `ariaChecked`          | `boolean \| "mixed"`                                                              | `undefined` | Configures aria checked behavior                                                                                 |
| `ariaDisabled`         | `boolean`                                                                         | `undefined` | Configures aria disabled behavior                                                                                |
| `ariaBusy`             | `boolean`                                                                         | `undefined` | Configures aria busy behavior                                                                                    |
| `ariaCurrent`          | `boolean \| "page" \| "step" \| "location" \| "date" \| "time"`                   | `undefined` | Configures aria current behavior                                                                                 |
| `ariaValueMin`         | `number`                                                                          | `undefined` | Configures aria value min behavior                                                                               |
| `ariaValueMax`         | `number`                                                                          | `undefined` | Configures aria value max behavior                                                                               |
| `ariaValueNow`         | `number`                                                                          | `undefined` | Configures aria value now behavior                                                                               |
| `ariaValueText`        | `string`                                                                          | `undefined` | Configures aria value text behavior                                                                              |
| `ariaLevel`            | `number`                                                                          | `undefined` | Configures aria level behavior                                                                                   |
| `ariaPosInSet`         | `number`                                                                          | `undefined` | Configures aria pos in set behavior                                                                              |
| `ariaSetSize`          | `number`                                                                          | `undefined` | Configures aria set size behavior                                                                                |
| `ariaRowCount`         | `number`                                                                          | `undefined` | Number of rows of a table that renders only some of them                                                         |
| `ariaRowIndex`         | `number`                                                                          | `undefined` | Position of a row in the whole table, starting at 1                                                              |
| `ariaColCount`         | `number`                                                                          | `undefined` | Number of columns of a table that renders only some of them                                                      |
| `ariaColIndex`         | `number`                                                                          | `undefined` | Position of a cell in the whole row, starting at 1                                                               |
| `ariaSort`             | `"none" \| "ascending" \| "descending" \| "other"`                                | `undefined` | Configures aria sort behavior                                                                                    |
| `ariaOrientation`      | `"horizontal" \| "vertical"`                                                      | `undefined` | Configures aria orientation behavior                                                                             |
| `tabIndex`             | `number`                                                                          | `undefined` | Configures tab index behavior                                                                                    |
| `focusRing`            | `"outside" \| "inside"`                                                           | `"outside"` | Placement of the brand focus ring, which boxes with a `tabIndex` draw unless they set `style.outline` themselves |
| `id`                   | `string`                                                                          | `undefined` | Explicit element identifier used for label association and DOM targeting                                         |
| `className`            | `string`                                                                          | `undefined` | Optional CSS class name forwarded on web renderers                                                               |
| `dataAttributes`       | `Readonly<Record<string, string>>`                                                | `undefined` | Configures data attributes behavior                                                                              |
| `translate`            | `"yes" \| "no"`                                                                   | `undefined` | Configures translate behavior                                                                                    |
| `inert`                | `boolean`                                                                         | `undefined` | Configures inert behavior                                                                                        |
| `render`               | `SlotRenderProp`                                                                  | `undefined` | Configures render behavior                                                                                       |
| `testId`               | `string`                                                                          | `undefined` | Stable `data-testid` selector for automated tests                                                                |
| `dir`                  | `"ltr" \| "rtl" \| "auto"`                                                        | `undefined` | Explicit text direction override (`ltr` or `rtl`)                                                                |
| `desktopDragRegion`    | `"drag" \| "no-drag"`                                                             | `undefined` | Configures desktop drag region behavior                                                                          |
| `style`                | `PrimitiveStyle`                                                                  | `undefined` | Inline style overrides merged onto the root element                                                              |
| `onKeyDown`            | `((event: PrimitiveKeyEvent) => void)`                                            | `undefined` | Callback invoked on keyboard keydown events                                                                      |
| `onClick`              | `((event: BoxPointerEvent) => void)`                                              | `undefined` | Callback invoked on click events                                                                                 |
| `onDoubleClick`        | `((event: BoxPointerEvent) => void)`                                              | `undefined` | Callback invoked on double click                                                                                 |
| `onPointerEnter`       | `((event: BoxPointerEvent) => void)`                                              | `undefined` | Callback invoked on pointer enter                                                                                |
| `onPointerLeave`       | `((event: BoxPointerEvent) => void)`                                              | `undefined` | Callback invoked on pointer leave                                                                                |
| `onPointerDown`        | `((event: BoxPointerEvent) => void)`                                              | `undefined` | Callback invoked on pointer down                                                                                 |
| `onMouseDown`          | `((event: { readonly preventDefault: () => void }) => void)`                      | `undefined` | Web only: lets toolbars cancel the focus change a mouse press would cause                                        |
| `onPointerUp`          | `((event: BoxPointerEvent) => void)`                                              | `undefined` | Callback invoked on pointer up                                                                                   |
| `onPointerMove`        | `((event: BoxPointerEvent) => void)`                                              | `undefined` | Callback invoked on pointer move                                                                                 |
| `onPointerCancel`      | `((event: BoxPointerEvent) => void)`                                              | `undefined` | Callback invoked on pointer cancel                                                                               |
| `onLostPointerCapture` | `((event: BoxPointerEvent) => void)`                                              | `undefined` | Callback invoked on lost pointer capture                                                                         |
| `onFocus`              | `\| ((event: { readonly target?: unknown; readonly currentTarget?: unkn...`       | `undefined` | Callback invoked when the control receives focus                                                                 |
| `onBlur`               | `(() => void)`                                                                    | `undefined` | Callback invoked when the control loses focus                                                                    |
| `onContextMenu`        | `((event: BoxPointerEvent) => void)`                                              | `undefined` | Callback invoked on context menu                                                                                 |
| `onWheel`              | `((event: BoxWheelEvent) => void)`                                                | `undefined` | Callback invoked on wheel                                                                                        |
| `children`             | `ReactNode`                                                                       | `undefined` | Nested content rendered inside the component                                                                     |

_Source: `packages/ui/src/primitives/components/box/types/box_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `BoxModel` and behavior in `BoxController` under unidirectional `MVC` layer rules.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
