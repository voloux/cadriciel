# `MarkdownInput`

`MarkdownInput` renders a markdown authoring control supporting write, preview, and split-pane modes with formatting toolbar shortcuts and character-limit enforcement. Exported from `@voloux/ui` and `@voloux/ui/forms`.

## Usage

```tsx
import { MarkdownInput } from "@voloux/ui/forms";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <MarkdownInput />
    </VolouxProvider>
  );
}
```

## Props

| Name           | Type                                  | Default               | Description                                                              |
| -------------- | ------------------------------------- | --------------------- | ------------------------------------------------------------------------ |
| `value`        | `string`                              | Derived               | Controlled value of the component                                        |
| `defaultValue` | `string`                              | `undefined`           | Initial value used in uncontrolled mode                                  |
| `mode`         | `MarkdownInputMode`                   | Derived               | Configures mode behavior                                                 |
| `defaultMode`  | `MarkdownInputMode`                   | `undefined`           | Initial uncontrolled mode                                                |
| `onChange`     | `((value: string) => void)`           | `undefined`           | Callback invoked whenever the active value changes                       |
| `onModeChange` | `((mode: MarkdownInputMode) => void)` | `undefined`           | Callback invoked on mode change                                          |
| `maxLength`    | `number`                              | `undefined`           | Configures max length behavior                                           |
| `placeholder`  | `string`                              | `"Write Markdown..."` | Hint text shown while the input value is empty                           |
| `disabled`     | `boolean`                             | `undefined`           | Disables interaction and applies muted visual styling when `true`        |
| `readOnly`     | `boolean`                             | `undefined`           | Prevents edits while keeping value focusable and selectable              |
| `invalid`      | `boolean`                             | `undefined`           | Applies error tone styling and `aria-invalid` semantics                  |
| `rows`         | `number`                              | `6`                   | Row dataset rendered by the table or collection                          |
| `ariaLabel`    | `string`                              | `"Markdown editor"`   | Accessible label exposed to assistive technologies                       |
| `id`           | `string`                              | Derived               | Explicit element identifier used for label association and DOM targeting |
| `testId`       | `string`                              | `undefined`           | Stable `data-testid` selector for automated tests                        |
| `style`        | `PrimitiveStyle`                      | `undefined`           | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/markdown-input/types/markdown_input_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `MarkdownInputModel` and behavior in `MarkdownInputController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.layout.direction`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.baseSize`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Shortcuts:** The buttons of the toolbar, `Cmd/Ctrl+B`, and `Cmd/Ctrl+I` mark the selected text or the word around the cursor, and take the marks away where they already are. Headings, quotes, and list items mark whole lines. The focus stays in the text, and marks that would exceed `maxLength` are not added.
- **Narrow containers:** Where the editor and its preview do not fit side by side, the preview stands below the editor.
- **Accessibility and keyboard support:** Automatically exposes `role="tab"`, `role="tablist"`, `role="toolbar"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
