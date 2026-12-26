# `LabeledControl`

`LabeledControl` is a check box, switch, or radio button together with its label and description. Internal module consumed by higher-level `@voloux/ui` components.

## Usage

```tsx
import { useId } from "react";

import { LabeledControl } from "../../index.js";

import type { ReactElement, ReactNode } from "react";

const noop = (): void => {};

export function Example(props: {
  readonly box: ReactElement;
  readonly isChecked: boolean;
  readonly label: ReactNode;
  readonly onToggle: () => void;
}) {
  return (
    <LabeledControl
      ariaChecked={props.isChecked}
      description={undefined}
      descriptionId={useId()}
      label={props.label}
      labelSize={{ fontSize: 16, lineHeight: 24 }}
      onHoverIn={noop}
      onHoverOut={noop}
      onPress={props.onToggle}
      onPressIn={noop}
      onPressOut={noop}
      role="checkbox"
      style={{ display: "inline-flex", gap: 10 }}
    >
      {props.box}
    </LabeledControl>
  );
}
```

## Public Exports

| Export                     | Role                                                                   |
| -------------------------- | ---------------------------------------------------------------------- |
| `LabeledControl`           | Draws the control, its label, and its description as one pressable row |
| `LabeledControlController` | Lets a label in front of its control press, hover, and focus it        |
| `LabeledControlHandlers`   | Handlers of the control that the label calls                           |
| `LabeledControlProps`      | Props of `LabeledControl`                                              |

_Source: `packages/ui/src/shared/components/labeled-control/index.ts`._

## Responsibilities

- **Plain text:** The whole row is the control. Its name is the label alone, and the description describes it.
- **Links and other elements:** A screen reader treats everything inside a control as plain text. So a label or description with elements lies in front of a `PressTarget` instead of inside of it, and pressing a link in there does not use the control.
- **Presses:** A press on the box, the text, or the space between them uses the control and gives it the focus.
- **React Native:** iOS cannot name a control after another element, so it gets the text of the label as its name.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
