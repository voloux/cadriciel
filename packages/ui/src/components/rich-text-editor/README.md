# `RichTextEditor`

`RichTextEditor` renders a dependency-free rich text editor that formats Markdown as a consumer type, with a WYSIWYG surface on web and Electron and live-styled Markdown on React Native. Exported from `@voloux/ui` and `@voloux/ui/forms`.

## Usage

```tsx
import { RichTextEditor } from "@voloux/ui/forms";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <RichTextEditor />
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                                   | Default                | Description                                                                                     |
| ---------------- | -------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------- |
| `value`          | `string`                               | `props.defaultValue`   | Controlled Markdown value                                                                       |
| `defaultValue`   | `string`                               | `undefined`            | Initial Markdown value for uncontrolled use                                                     |
| `onChange`       | `((value: string) => void)`            | `undefined`            | Receives the document serialized as Markdown after every change                                 |
| `placeholder`    | `string`                               | `"Write something`     | Hint text shown while the input value is empty                                                  |
| `disabled`       | `boolean`                              | `undefined`            | Disables interaction and applies muted visual styling when `true`                               |
| `readOnly`       | `boolean`                              | `undefined`            | Prevents edits while keeping value focusable and selectable                                     |
| `invalid`        | `boolean`                              | `undefined`            | Applies error tone styling and `aria-invalid` semantics                                         |
| `minRows`        | `number`                               | `undefined`            | Minimum visible height, in text rows                                                            |
| `maxRows`        | `number`                               | `undefined`            | Maximum visible height, in text rows, before the content scrolls                                |
| `maxLength`      | `number`                               | `undefined`            | Maximum number of characters (graphemes, excluding line breaks)                                 |
| `showCount`      | `boolean`                              | `undefined`            | Shows the word and character count footer                                                       |
| `toolbar`        | `RichTextToolbarVariant`               | `"full"`               | Toolbar density; `none` hides it while keeping keyboard shortcuts                               |
| `slashCommands`  | `readonly SlashCommandItem[] \| false` | `defaultSlashCommands` | Commands offered after typing `/`; pass `false` to disable the slash menu                       |
| `autoFocus`      | `boolean`                              | `undefined`            | Configures auto focus behavior                                                                  |
| `spellCheck`     | `boolean`                              | `undefined`            | Configures spell check behavior                                                                 |
| `ariaLabel`      | `string`                               | `"Rich text editor"`   | Accessible label exposed to assistive technologies                                              |
| `id`             | `string`                               | Derived                | Explicit element identifier used for label association and DOM targeting                        |
| `testId`         | `string`                               | `undefined`            | Stable `data-testid` selector for automated tests                                               |
| `style`          | `PrimitiveStyle`                       | `undefined`            | Inline style overrides merged onto the root element                                             |
| `onFocus`        | `(() => void)`                         | `undefined`            | Callback invoked when the control receives focus                                                |
| `onBlur`         | `(() => void)`                         | `undefined`            | Callback invoked when the control loses focus                                                   |
| `onLinkActivate` | `((href: string) => void)`             | `undefined`            | Opens links activated with Mod+click (defaults to a new tab, or the system browser in Electron) |

_Source: `packages/ui/src/components/rich-text-editor/types/rich_text_editor_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `RichTextEditorModel`, behavior in `RichTextEditorController`, and style resolution in `RichTextEditorStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.layout.direction`, `config.layout.zIndex`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`, `role="listbox"`, `role="option"`, `role="toolbar"` and handles `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Enter` keyboard interactions.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
