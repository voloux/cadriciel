# `StreamingMessage`

`StreamingMessage` renders an aI assistant response surface supporting incremental token streaming, collapsible reasoning traces, tool-call status pills, inline citations, and feedback actions. Exported from `@voloux/ui` and `@voloux/ui/surfaces`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { StreamingMessage } from "@voloux/ui/surfaces";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <StreamingMessage content="Details" />
    </VolouxProvider>
  );
}
```

## Props

| Name                       | Type                                      | Default     | Description                                                              |
| -------------------------- | ----------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `content`                  | `string`                                  | Required    | Floating or panel body content                                           |
| `reasoning`                | `string`                                  | `undefined` | Configures reasoning behavior                                            |
| `streaming`                | `boolean`                                 | `undefined` | Configures streaming behavior                                            |
| `citations`                | `readonly StreamingCitation[]`            | `[]`        | Configures citations behavior                                            |
| `toolCalls`                | `readonly StreamingToolCall[]`            | `[]`        | Configures tool calls behavior                                           |
| `defaultReasoningExpanded` | `boolean`                                 | `undefined` | Initial uncontrolled reasoning expanded                                  |
| `flushSize`                | `number`                                  | `32`        | Configures flush size behavior                                           |
| `onCitationClick`          | `((citation: StreamingCitation) => void)` | `undefined` | Callback invoked on citation click                                       |
| `onCopy`                   | `((content: string) => void)`             | `undefined` | Callback invoked on copy                                                 |
| `onRegenerate`             | `(() => void)`                            | `undefined` | Callback invoked on regenerate                                           |
| `onFeedback`               | `((feedback: StreamingFeedback) => void)` | `undefined` | Callback invoked on feedback                                             |
| `id`                       | `string`                                  | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `ariaLabel`                | `string`                                  | `undefined` | Accessible label exposed to assistive technologies                       |
| `testId`                   | `string`                                  | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`                    | `PrimitiveStyle`                          | `undefined` | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/streaming-message/types/streaming_message_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `StreamingMessageModel`, behavior in `StreamingMessageController`, and style resolution in `StreamingMessageStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.motion.pauseOffscreenAnimations`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
