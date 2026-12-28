# `TextInputPrimitive`

`TextInputPrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { TextInputPrimitive } from "@voloux/ui/primitives";

export function Example() {
  return <TextInputPrimitive />;
}
```

## Props

| Name                   | Type                                                                               | Default     | Description                                                                          |
| ---------------------- | ---------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------ |
| `ref`                  | `Ref<unknown>`                                                                     | `undefined` | Forwarded reference to the underlying host element                                   |
| `value`                | `string`                                                                           | `undefined` | Controlled value of the component                                                    |
| `defaultValue`         | `string`                                                                           | `""`        | Initial value used in uncontrolled mode                                              |
| `placeholder`          | `string`                                                                           | `undefined` | Hint text shown while the input value is empty                                       |
| `disabled`             | `boolean`                                                                          | `undefined` | Disables interaction and applies muted visual styling when `true`                    |
| `readOnly`             | `boolean`                                                                          | `undefined` | Prevents edits while keeping value focusable and selectable                          |
| `multiline`            | `boolean`                                                                          | `undefined` | Configures multiline behavior                                                        |
| `rows`                 | `number`                                                                           | `undefined` | Number of text lines a multiline box shows                                           |
| `autoGrow`             | `boolean`                                                                          | `undefined` | Makes a multiline box as tall as its text, between `minHeight` and `maxHeight`       |
| `secureTextEntry`      | `boolean`                                                                          | `undefined` | Configures secure text entry behavior                                                |
| `inputType`            | `\| "text" \| "email" \| "password" \| "search" \| "tel" \| "url" \| "number"`     | `undefined` | Configures input type behavior                                                       |
| `inputMode`            | `\| "none" \| "text" \| "tel" \| "url" \| "email" \| "numeric" \| "decimal" \|...` | `undefined` | Configures input mode behavior                                                       |
| `dir`                  | `"ltr" \| "rtl" \| "auto"`                                                         | `undefined` | Reading direction of the value, for example `"ltr"` for a phone number               |
| `autoComplete`         | `string`                                                                           | `undefined` | Configures auto complete behavior                                                    |
| `autoCapitalize`       | `"none" \| "sentences" \| "words" \| "characters"`                                 | `undefined` | Letters that an on-screen keyboard writes as capitals by itself                      |
| `autoCorrect`          | `boolean`                                                                          | `undefined` | Whether a keyboard may replace a word that it takes for a typing error               |
| `spellCheck`           | `boolean`                                                                          | `undefined` | Whether unknown words are marked, for which some browsers send the text to a service |
| `enterKeyHint`         | `"enter" \| "done" \| "go" \| "next" \| "previous" \| "search" \| "send"`          | `undefined` | What the Enter key of an on-screen keyboard says                                     |
| `maxLength`            | `number`                                                                           | `undefined` | Configures max length behavior                                                       |
| `minLength`            | `number`                                                                           | `undefined` | Configures min length behavior                                                       |
| `required`             | `boolean`                                                                          | `undefined` | Marks the control as required for form validation and assistive tech                 |
| `pattern`              | `string`                                                                           | `undefined` | Configures pattern behavior                                                          |
| `min`                  | `number \| string`                                                                 | `undefined` | Minimum allowed numeric value                                                        |
| `max`                  | `number \| string`                                                                 | `undefined` | Maximum allowed numeric value                                                        |
| `step`                 | `number \| string`                                                                 | `undefined` | Numeric increment step for pointer and keyboard adjustments                          |
| `name`                 | `string`                                                                           | `undefined` | Form field or icon identifier name                                                   |
| `id`                   | `string`                                                                           | `undefined` | Explicit element identifier used for label association and DOM targeting             |
| `className`            | `string`                                                                           | `undefined` | Optional CSS class name forwarded on web renderers                                   |
| `dataAttributes`       | `Readonly<Record<string, string>>`                                                 | `undefined` | Configures data attributes behavior                                                  |
| `translate`            | `"yes" \| "no"`                                                                    | `undefined` | Configures translate behavior                                                        |
| `role`                 | `string`                                                                           | `undefined` | Explicit `ARIA` role override for the root element                                   |
| `ariaLabel`            | `string`                                                                           | `undefined` | Accessible label exposed to assistive technologies                                   |
| `ariaLabelledBy`       | `string`                                                                           | `undefined` | Identifier of the element that labels this control                                   |
| `ariaInvalid`          | `boolean`                                                                          | `undefined` | Configures aria invalid behavior                                                     |
| `ariaRequired`         | `boolean`                                                                          | `undefined` | Configures aria required behavior                                                    |
| `ariaDescribedBy`      | `string`                                                                           | `undefined` | Identifier of the element that describes this control                                |
| `ariaErrorMessage`     | `string`                                                                           | `undefined` | Configures aria error message behavior                                               |
| `ariaControls`         | `string`                                                                           | `undefined` | Identifier of the element controlled by this trigger                                 |
| `ariaActiveDescendant` | `string`                                                                           | `undefined` | Configures aria active descendant behavior                                           |
| `ariaExpanded`         | `boolean`                                                                          | `undefined` | Expanded state announced for disclosure triggers                                     |
| `ariaHasPopup`         | `boolean \| "menu" \| "listbox" \| "tree" \| "grid" \| "dialog"`                   | `undefined` | Popup type announced for a text field that opens one                                 |
| `testId`               | `string`                                                                           | `undefined` | Stable `data-testid` selector for automated tests                                    |
| `style`                | `PrimitiveStyle`                                                                   | `undefined` | Inline style overrides merged onto the root element                                  |
| `onChangeText`         | `((value: string) => void)`                                                        | `undefined` | Callback invoked on change text                                                      |
| `onFocus`              | `(() => void)`                                                                     | `undefined` | Callback invoked when the control receives focus                                     |
| `onBlur`               | `(() => void)`                                                                     | `undefined` | Callback invoked when the control loses focus                                        |
| `onKeyDown`            | `((event: TextInputKeyEvent) => void)`                                             | `undefined` | Callback invoked on keyboard keydown events                                          |
| `onPaste`              | `\| ((event: { readonly pastedText: string; readonly preventDefault: ()...`        | `undefined` | Callback invoked on paste                                                            |
| `onCompositionStart`   | `(() => void)`                                                                     | `undefined` | Callback invoked on composition start                                                |
| `onCompositionEnd`     | `((data: string) => void)`                                                         | `undefined` | Callback invoked on composition end                                                  |
| `onInvalid`            | `((validationMessage: string) => void)`                                            | `undefined` | Callback invoked on invalid                                                          |
| `onSubmit`             | `((value: string) => void)`                                                        | `undefined` | Callback invoked when the user confirms input submission                             |

_Source: `packages/ui/src/primitives/components/text-input-primitive/types/text_input_primitive_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TextInputPrimitiveModel` and behavior in `TextInputPrimitiveController` under unidirectional `MVC` layer rules.
- **Text size on iPhones:** Shows typed text in `16px` at least on iPhones and iPads, because Safari zooms into fields with smaller text. The custom property `--vx-field-text-min` holds this minimum.
- **On-screen keyboards:** In a field of one line, the keyboard closes with an Enter key that says `done`, `go`, or `search`, and stays open after the others. With `onSubmit`, the key says `enter`, or `search` in a search field, unless `enterKeyHint` says something else: a key without a name leads to the next field of a form on Android.
- **Enter on React Native:** Phones report Enter as the end of the text. `onKeyDown` gets it as the key `Enter` all the same, before `onSubmit`. A key without a name says `done` there and closes the keyboard. In text of several lines, Enter starts a new line, unless `enterKeyHint` names an action.
- **Fields that the browser fills in:** Keeps the colors of the brand when a browser fills in an address or a password. The field tells the stylesheet of the provider its text color in `--vx-field-ink`.
- **Text that the app changes:** An app may answer typed text with another one, such as capitals or a grouped number. The cursor keeps its place then. While an input method or the keyboard of a phone is still composing a word, the field shows it as it was typed, and `onChangeText` reports every step.
- **Configuration integration:** Reads `config.layout.scrollbar` from the active `VolouxProvider` context for text of several lines.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
