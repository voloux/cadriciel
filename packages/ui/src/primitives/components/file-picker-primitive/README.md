# `FilePickerPrimitive`

`FilePickerPrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { FilePickerPrimitive } from "@voloux/ui/primitives";

export function Example() {
  return <FilePickerPrimitive>Content</FilePickerPrimitive>;
}
```

## Props

| Name                | Type                                                               | Default     | Description                                                       |
| ------------------- | ------------------------------------------------------------------ | ----------- | ----------------------------------------------------------------- |
| `accept`            | `string`                                                           | `undefined` | Configures accept behavior                                        |
| `multiple`          | `boolean`                                                          | `undefined` | Configures multiple behavior                                      |
| `disabled`          | `boolean`                                                          | `undefined` | Disables interaction and applies muted visual styling when `true` |
| `ariaLabel`         | `string`                                                           | `undefined` | Accessible label exposed to assistive technologies                |
| `testId`            | `string`                                                           | `undefined` | Stable `data-testid` selector for automated tests                 |
| `style`             | `PrimitiveStyle`                                                   | `undefined` | Inline style overrides merged onto the root element               |
| `onFilesSelected`   | `((files: readonly PickedFileInfo[]) => void)`                     | `undefined` | Callback invoked on files selected                                |
| `onDragStateChange` | `((dragging: boolean) => void)`                                    | `undefined` | Callback invoked on drag state change                             |
| `children`          | `ReactNode \| ((controls: FilePickerRenderControls) => ReactNode)` | `undefined` | Nested content rendered inside the component                      |

_Source: `packages/ui/src/primitives/components/file-picker-primitive/types/file_picker_primitive_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `FilePickerPrimitiveModel` and behavior in `FilePickerPrimitiveController` under unidirectional `MVC` layer rules.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
