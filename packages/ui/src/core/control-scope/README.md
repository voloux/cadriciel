# Core Module: `Control Scope`

Tells a component on React Native whether what an app has put into it can be pressed by itself. Exported from `@voloux/ui/core`.

## Usage

The trigger of a `Popover`, `DropdownMenu`, or `Collapsible` can be a button or plain content that needs a button around it. A browser shows in the document which of them a component has drawn. React Native does not, so the pressable elements and text fields of this package register themselves. Do the same in a control that is built from React Native's own `Pressable`:

```tsx
import { Pressable, Text } from "react-native";

import { useControlRegistration } from "@voloux/ui/core";

export function AccountButton(props: { readonly onPress?: () => void }) {
  useControlRegistration();
  return (
    <Pressable accessibilityRole="button" onPress={props.onPress}>
      <Text>Account</Text>
    </Pressable>
  );
}
```

## Public Exports

| Export                   | Category | Role                                                              |
| ------------------------ | -------- | ----------------------------------------------------------------- |
| `useControlRegistration` | Hook     | Reports the calling component as a control to the scope around it |
| `ControlScopeContext`    | Context  | The scope that counts the controls inside of it, `null` elsewhere |

_Source: `packages/ui/src/core/control-scope/index.ts`._

## Responsibilities

- **Nested scopes:** A control reports to the closest scope only.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
