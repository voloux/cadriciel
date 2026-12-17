# `ChatThread`

`ChatThread` renders a conversational message stream supporting date dividers, reply quotes, delivery statuses, typing indicators, unread jump banners, and `RTL` layouts. Exported from `@voloux/ui` and `@voloux/ui/surfaces`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { ChatThread } from "@voloux/ui/surfaces";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <ChatThread messages={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name                 | Type                               | Default                 | Description                                                              |
| -------------------- | ---------------------------------- | ----------------------- | ------------------------------------------------------------------------ |
| `messages`           | `readonly ChatMessage[]`           | Required                | Message records rendered inside the conversation view                    |
| `currentUserId`      | `string`                           | `undefined`             | Configures current user id behavior                                      |
| `typingUsers`        | `readonly string[]`                | `undefined`             | Configures typing users behavior                                         |
| `unreadCount`        | `number`                           | `0`                     | Configures unread count behavior                                         |
| `emptyText`          | `string`                           | `"No messages yet."`    | Configures empty text behavior                                           |
| `onReply`            | `((message: ChatMessage) => void)` | `undefined`             | Callback invoked on reply                                                |
| `onQuickReact`       | `((messageId: string) => void)`    | `undefined`             | Callback invoked on quick react                                          |
| `onLongPressMessage` | `((messageId: string) => void)`    | `undefined`             | Callback invoked on long press message                                   |
| `onJumpToLatest`     | `(() => void)`                     | `undefined`             | Callback invoked on jump to latest                                       |
| `id`                 | `string`                           | `undefined`             | Explicit element identifier used for label association and DOM targeting |
| `ariaLabel`          | `string`                           | `"Conversation thread"` | Accessible label exposed to assistive technologies                       |
| `testId`             | `string`                           | `undefined`             | Stable `data-testid` selector for automated tests                        |
| `style`              | `PrimitiveStyle`                   | `undefined`             | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/chat-thread/types/chat_thread_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ChatThreadModel`, behavior in `ChatThreadController`, and style resolution in `ChatThreadStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="log"`, `role="separator"`, `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
