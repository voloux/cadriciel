# `TriggerSlot`

`TriggerSlot` connects whatever an app passes as a `trigger` with the panel that it opens. Internal module consumed by higher-level `@voloux/ui` components.

## Usage

```tsx
import { useState } from "react";

import { TriggerSlot, useTrigger } from "../../index.js";

import type { ReactNode } from "react";

export function Example(props: { readonly trigger: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const trigger = useTrigger(props.trigger);

  return (
    <TriggerSlot
      ariaExpanded={isOpen}
      onPress={() => {
        setIsOpen(!isOpen);
      }}
      trigger={trigger}
    />
  );
}
```

## Public Exports

| Export              | Role                                                                           |
| ------------------- | ------------------------------------------------------------------------------ |
| `useTrigger`        | Tells whether a trigger is a control, such as a button, or needs one around it |
| `TriggerSlot`       | Draws the trigger with its press, state, and focus                             |
| `TriggerContent`    | Draws only what the app has passed, for a panel that opens without a press     |
| `TriggerController` | Looks for a control in what a component has drawn                              |

_Source: `packages/ui/src/shared/components/trigger-slot/index.ts`._

## Responsibilities

- **Controls:** A `Button`, a `<button>`, or a component that draws one gets the press and the state as props. Attributes that the component does not pass on are set on its control.
- **Other content:** Text, an `Avatar`, or a component without a control gets a button around it. The component stays mounted when that changes, for example once it has loaded its button.
- **Tooltips:** A component with `wrapsTrigger`, such as `Tooltip`, stays around the trigger, and the control inside of it gets the props.
- **React Native:** There is no document to look at, so controls report themselves with `useControlRegistration`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
