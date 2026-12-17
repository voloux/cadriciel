# `ChatComposer`

`ChatComposer` renders a multi-line chat input composer with mention and slash-command autocomplete, attachment chips, voice-note recording state, and streaming stop controls. Exported from `@voloux/ui` and `@voloux/ui/surfaces`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { ChatComposer } from "@voloux/ui/surfaces";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <ChatComposer />
    </VolouxProvider>
  );
}
```

## Props

| Name                   | Type                                             | Default                        | Description                                                              |
| ---------------------- | ------------------------------------------------ | ------------------------------ | ------------------------------------------------------------------------ |
| `value`                | `string`                                         | `undefined`                    | Controlled value of the component                                        |
| `defaultValue`         | `string`                                         | `""`                           | Initial value used in uncontrolled mode                                  |
| `placeholder`          | `string`                                         | `"Write a message..."`         | Hint text shown while the input value is empty                           |
| `disabled`             | `boolean`                                        | `undefined`                    | Disables interaction and applies muted visual styling when `true`        |
| `streaming`            | `boolean`                                        | `undefined`                    | Configures streaming behavior                                            |
| `attachments`          | `readonly ChatComposerAttachment[]`              | `[]`                           | Configures attachments behavior                                          |
| `mentions`             | `readonly ChatComposerSuggestion[]`              | `[]`                           | Configures mentions behavior                                             |
| `commands`             | `readonly ChatComposerSuggestion[]`              | `[]`                           | Configures commands behavior                                             |
| `enableVoiceNote`      | `boolean`                                        | `undefined`                    | Configures enable voice note behavior                                    |
| `recording`            | `boolean`                                        | `undefined`                    | Configures recording behavior                                            |
| `defaultRecording`     | `boolean`                                        | `undefined`                    | Initial uncontrolled recording                                           |
| `maxRows`              | `number`                                         | `chatComposerDefaults.maxRows` | Configures max rows behavior                                             |
| `onChange`             | `((value: string) => void)`                      | `undefined`                    | Callback invoked whenever the active value changes                       |
| `onSend`               | `((value: string) => void)`                      | `undefined`                    | Callback invoked on send                                                 |
| `onStop`               | `(() => void)`                                   | `undefined`                    | Callback invoked on stop                                                 |
| `onRemoveAttachment`   | `((attachmentId: string) => void)`               | `undefined`                    | Callback invoked on remove attachment                                    |
| `onFilesAdded`         | `((files: readonly File[]) => void)`             | `undefined`                    | Callback invoked on files added                                          |
| `onReorderAttachments` | `((ids: readonly string[]) => void)`             | `undefined`                    | Callback invoked on reorder attachments                                  |
| `onSelectSuggestion`   | `((suggestion: ChatComposerSuggestion) => void)` | `undefined`                    | Callback invoked on select suggestion                                    |
| `onRecordingChange`    | `((recording: boolean) => void)`                 | `undefined`                    | Callback invoked on recording change                                     |
| `id`                   | `string`                                         | `undefined`                    | Explicit element identifier used for label association and DOM targeting |
| `ariaLabel`            | `string`                                         | `"Message input"`              | Accessible label exposed to assistive technologies                       |
| `testId`               | `string`                                         | `undefined`                    | Stable `data-testid` selector for automated tests                        |
| `style`                | `PrimitiveStyle`                                 | `undefined`                    | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/chat-composer/types/chat_composer_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ChatComposerModel`, behavior in `ChatComposerController`, and style resolution in `ChatComposerStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.dragAndDrop`, `config.layout.direction`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="listbox"`, `role="option"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
