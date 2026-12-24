# `useFocusRecovery`

Keeps keyboard focus in place when the focused control disappears, for example after a tag, a file, or a notification was removed. Exported from `@voloux/ui`.

## Usage

```tsx
import { useRef, useState } from "react";

import { Chip, Stack, useFocusRecovery } from "@voloux/ui";

export function Example() {
  const listRef = useRef<unknown>(null);
  const [tags, setTags] = useState(["react", "typescript"]);
  useFocusRecovery(listRef);
  return (
    <Stack direction="horizontal" gap="2" ref={listRef}>
      {tags.map((tag) => (
        <Chip
          key={tag}
          label={tag}
          onRemove={() => {
            setTags((current) => current.filter((item) => item !== tag));
          }}
        />
      ))}
    </Stack>
  );
}
```

## Parameters and Return Value

| Parameter      | Type                 | Default  | Description                                      |
| -------------- | -------------------- | -------- | ------------------------------------------------ |
| `containerRef` | `RefObject<unknown>` | Required | Element that holds the controls that come and go |
| Return value   | `void`               | None     | Value returned by `useFocusRecovery`             |

_Source: `packages/ui/src/hooks/use-focus-recovery/use_focus_recovery.ts`._

## Responsibilities

- **Accessibility and keyboard support:** Focuses the control that took the place of the one that disappeared, then the one before it, and returns to where focus came from once the container is empty. Call the hook in the component that renders the changing list.
- **Pointer input:** Leaves focus alone after a mouse or touch press, so removing the last tag never opens an on-screen keyboard.
- **Cross-platform and `SSR` safety:** Does nothing on the server and on React Native, where the platform moves focus itself.
