# `CommentThread`

`CommentThread` renders a nested review discussion thread with collapsible reply trees, emoji reactions, inline reply composers, and resolve toggles. Exported from `@voloux/ui` and `@voloux/ui/surfaces`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { CommentThread } from "@voloux/ui/surfaces";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <CommentThread comments={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name                  | Type                                               | Default            | Description                                                              |
| --------------------- | -------------------------------------------------- | ------------------ | ------------------------------------------------------------------------ |
| `comments`            | `readonly CommentNode[]`                           | Required           | Configures comments behavior                                             |
| `defaultCollapsedIds` | `readonly string[]`                                | `undefined`        | Initial uncontrolled collapsed ids                                       |
| `emptyText`           | `string`                                           | `"No items"`       | Text shown while there are no comments, translated by default            |
| `onReply`             | `((parentId: string, body: string) => void)`       | `undefined`        | Callback invoked on reply                                                |
| `onToggleResolve`     | `((commentId: string, resolved: boolean) => void)` | `undefined`        | Callback invoked on toggle resolve                                       |
| `onReact`             | `((commentId: string, emoji: string) => void)`     | `undefined`        | Callback invoked on react                                                |
| `id`                  | `string`                                           | `undefined`        | Explicit element identifier used for label association and DOM targeting |
| `ariaLabel`           | `string`                                           | `"Comment thread"` | Accessible label exposed to assistive technologies                       |
| `testId`              | `string`                                           | `undefined`        | Stable `data-testid` selector for automated tests                        |
| `style`               | `PrimitiveStyle`                                   | `undefined`        | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/comment-thread/types/comment_thread_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `CommentItemModel`, `CommentThreadModel`, behavior in `CommentItemController`, `CommentThreadController`, and style resolution in `CommentItemStyleResolver`, `CommentThreadStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="region"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
