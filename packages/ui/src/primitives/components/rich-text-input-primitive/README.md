# `RichTextInputPrimitive`

`RichTextInputPrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { RichTextController } from "@voloux/ui/core";
import { RichTextInputPrimitive } from "@voloux/ui/primitives";

export function Example() {
  const controller = new RichTextController({ initialMarkdown: "Hello" });
  return (
    <RichTextInputPrimitive
      controller={controller}
      theme={{
        textColor: "#111827",
        mutedColor: "#6B7280",
        placeholderColor: "#9CA3AF",
        accentColor: "#2563EB",
        codeBackground: "#F3F4F6",
        borderColor: "#E5E7EB",
        fontFamily: "Inter, system-ui, sans-serif",
        monoFontFamily: "monospace",
        fontSize: 14,
        lineHeight: 20,
        borderRadius: 8,
      }}
    />
  );
}
```

## Props

| Name                   | Type                                          | Default     | Description                                                                           |
| ---------------------- | --------------------------------------------- | ----------- | ------------------------------------------------------------------------------------- |
| `controller`           | `RichTextEngineController`                    | Required    | Configures controller behavior                                                        |
| `theme`                | `RichTextInputTheme`                          | Required    | Configures theme behavior                                                             |
| `handleRef`            | `Ref<RichTextInputHandle>`                    | `undefined` | Configures handle ref behavior                                                        |
| `id`                   | `string`                                      | `undefined` | Explicit element identifier used for label association and DOM targeting              |
| `ariaLabel`            | `string`                                      | `undefined` | Accessible label exposed to assistive technologies                                    |
| `ariaDescribedBy`      | `string`                                      | `undefined` | Identifier of the element that describes this control                                 |
| `ariaInvalid`          | `boolean`                                     | `undefined` | Configures aria invalid behavior                                                      |
| `ariaRequired`         | `boolean`                                     | `undefined` | Configures aria required behavior                                                     |
| `ariaControls`         | `string`                                      | `undefined` | Identifier of the element controlled by this trigger                                  |
| `ariaActiveDescendant` | `string`                                      | `undefined` | Configures aria active descendant behavior                                            |
| `placeholder`          | `string`                                      | `undefined` | Hint text shown while the input value is empty                                        |
| `disabled`             | `boolean`                                     | `undefined` | Disables interaction and applies muted visual styling when `true`                     |
| `readOnly`             | `boolean`                                     | `undefined` | Prevents edits while keeping value focusable and selectable                           |
| `autoFocus`            | `boolean`                                     | `undefined` | Configures auto focus behavior                                                        |
| `spellCheck`           | `boolean`                                     | `undefined` | Configures spell check behavior                                                       |
| `minHeight`            | `number`                                      | `undefined` | Configures min height behavior                                                        |
| `maxHeight`            | `number`                                      | `undefined` | Configures max height behavior                                                        |
| `testId`               | `string`                                      | `undefined` | Stable `data-testid` selector for automated tests                                     |
| `style`                | `PrimitiveStyle`                              | `undefined` | Inline style overrides merged onto the root element                                   |
| `onKeyDown`            | `((event: RichTextInputKeyEvent) => boolean)` | `undefined` | Return `true` to mark the key as handled (its default action is then prevented)       |
| `onFocus`              | `(() => void)`                                | `undefined` | Callback invoked when the control receives focus                                      |
| `onBlur`               | `(() => void)`                                | `undefined` | Callback invoked when the control loses focus                                         |
| `onLinkActivate`       | `((href: string) => void)`                    | `undefined` | Opens a link the user activated with Mod+click (defaults to a new browser tab on web) |

_Source: `packages/ui/src/primitives/components/rich-text-input-primitive/types/rich_text_input_primitive_props.ts`._

## Responsibilities

- **Architecture and state:** Separates behavior in `RichTextDomInputController`, `RichTextDomSelectionController`, `RichTextInputPrimitiveController` and style resolution in `RichTextInputStyleResolver` under unidirectional `MVC` layer rules.
- **Accessibility and keyboard support:** Automatically exposes `role="checkbox"`, `role="separator"`, `role="textbox"`.
- **Text size on iPhones:** Keeps the sizes of the theme, without the zoom of Safari into fields with less than `16px` of text.
- **Configuration integration:** Reads `config.layout.scrollbar` from the active `VolouxProvider` context for text that scrolls.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
