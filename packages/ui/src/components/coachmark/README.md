# `Coachmark`

`Coachmark` renders a multi-step onboarding spotlight and feature callout with step progress, keyboard navigation, and semantic tone accents. Exported from `@voloux/ui` and `@voloux/ui/feedback`.

## Usage

```tsx
import { useRef, useState } from "react";

import { Button } from "@voloux/ui/actions";
import { Coachmark } from "@voloux/ui/feedback";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  const [open, setOpen] = useState(true);
  const exportRef = useRef<unknown>(null);
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Button ref={exportRef}>Export</Button>
      <Coachmark
        onOpenChange={setOpen}
        open={open}
        steps={[
          {
            title: "Take it with you",
            description: "Download the report as a PDF or a spreadsheet.",
            targetRef: exportRef,
          },
          { title: "You are all set", description: "You can take this tour again at any time." },
        ]}
      />
    </VolouxProvider>
  );
}
```

## Steps

| Name               | Type                 | Default     | Description                                                      |
| ------------------ | -------------------- | ----------- | ---------------------------------------------------------------- |
| `title`            | `string`             | Required    | What the step is about, also the accessible name of the card     |
| `description`      | `string`             | Required    | Explanation below the title                                      |
| `id`               | `string`             | `undefined` | Stable key of the step                                           |
| `targetRef`        | `RefObject<unknown>` | `undefined` | Element to light up, on the web and on React Native              |
| `targetSelector`   | `string`             | `undefined` | `CSS` selector of the element to light up, on the web only       |
| `targetLabel`      | `string`             | `undefined` | Short label above the title, in the tone of the tour             |
| `placement`        | `FloatingPlacement`  | `"bottom"`  | Side of the target the card prefers; it goes where there is room |
| `spotlightPadding` | `number`             | `8`         | Space in pixels between the target and the edge of the spotlight |

_Source: `packages/ui/src/components/coachmark/types/coachmark_step.ts`._

As soon as one step names a target, the tour lies above the page: the card points at the target, everything else is dimmed, and the keyboard stays in the card. The page scrolls to targets that are out of view, and the spotlight stays on its target while the page moves. Targets may appear, move, or be replaced at any time. A step without a target, or whose target cannot be seen, is shown in the middle of the window.

When no step names a target, the card is part of the page, in the place where it is rendered.

An uncontrolled tour begins at `defaultStep` each time it opens. Pass `currentStep` to continue where the visitor left off.

On React Native, a tour scrolls to targets from version 0.82 on. In older versions bring the target into view in `onStepChange`. The back button of Android skips the tour.

## Props

| Name           | Type                                                     | Default             | Description                                                              |
| -------------- | -------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------ |
| `open`         | `boolean`                                                | `undefined`         | Controlled open visibility state                                         |
| `defaultOpen`  | `boolean`                                                | `undefined`         | Initial open state for uncontrolled usage                                |
| `onOpenChange` | `((open: boolean, details?: OpenChangeDetails) => void)` | `undefined`         | Callback invoked when open state changes, with `OpenChangeDetails`       |
| `steps`        | `readonly CoachmarkStep[]`                               | Required            | Steps of the tour, in order                                              |
| `currentStep`  | `number`                                                 | `undefined`         | Controlled zero-based index of the shown step                            |
| `defaultStep`  | `number`                                                 | `0`                 | Step an uncontrolled tour begins with each time it opens                 |
| `tone`         | `SemanticTone`                                           | `"brand"`           | Color of the label, the dots, the spotlight, and the Next button         |
| `onStepChange` | `((stepIndex: number) => void)`                          | `undefined`         | Callback invoked on step change                                          |
| `onFinish`     | `(() => void)`                                           | `undefined`         | Callback invoked when the last step is confirmed                         |
| `onSkip`       | `(() => void)`                                           | `undefined`         | Callback invoked when the tour is skipped or closed with `Escape`        |
| `backLabel`    | `string`                                                 | `messages.previous` | Label of the button to the previous step                                 |
| `nextLabel`    | `string`                                                 | `messages.next`     | Label of the button to the next step                                     |
| `finishLabel`  | `string`                                                 | `"Finish"`          | Label of the button on the last step                                     |
| `skipLabel`    | `string`                                                 | `"Skip"`            | Label of the button that ends the tour early                             |
| `ariaLabel`    | `string`                                                 | `current.title`     | Accessible label exposed to assistive technologies                       |
| `id`           | `string`                                                 | `undefined`         | Explicit element identifier used for label association and DOM targeting |
| `testId`       | `string`                                                 | `undefined`         | Stable `data-testid` selector for automated tests                        |
| `style`        | `PrimitiveStyle`                                         | `undefined`         | Inline style overrides merged onto the card                              |

_Source: `packages/ui/src/components/coachmark/types/coachmark_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `CoachmarkModel` and behavior in `CoachmarkController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.button.emphasis`, `config.defaults.tokens.popoverRadius`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.textWrapBody` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Exposes `role="dialog"`, and `aria-modal` for tours that lie above the page. The focus goes to the Next button and back to where it was when the tour ends. `Escape` skips the tour.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
