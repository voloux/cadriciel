# `Coachmark`

`Coachmark` renders a multi-step onboarding spotlight and feature callout with step progress, keyboard navigation, and semantic tone accents. Exported from `@voloux/ui` and `@voloux/ui/feedback`.

## Usage

```tsx
import { Coachmark } from "@voloux/ui/feedback";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Coachmark steps={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name           | Type                                                     | Default             | Description                                                              |
| -------------- | -------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------ |
| `open`         | `boolean`                                                | `undefined`         | Controlled open visibility state                                         |
| `defaultOpen`  | `boolean`                                                | `undefined`         | Initial open state for uncontrolled usage                                |
| `onOpenChange` | `((open: boolean, details?: OpenChangeDetails) => void)` | `undefined`         | Callback invoked when open state changes, with `OpenChangeDetails`       |
| `steps`        | `readonly CoachmarkStep[]`                               | Required            | Ordered step descriptors rendered by the stepper                         |
| `currentStep`  | `number`                                                 | `undefined`         | Configures current step behavior                                         |
| `defaultStep`  | `number`                                                 | `0`                 | Initial uncontrolled step                                                |
| `tone`         | `SemanticTone`                                           | `"brand"`           | Semantic color ramp applied to background, border, and foreground tokens |
| `onStepChange` | `((stepIndex: number) => void)`                          | `undefined`         | Callback invoked on step change                                          |
| `onFinish`     | `(() => void)`                                           | `undefined`         | Callback invoked on finish                                               |
| `onSkip`       | `(() => void)`                                           | `undefined`         | Callback invoked on skip                                                 |
| `backLabel`    | `string`                                                 | `messages.previous` | Configures back label behavior                                           |
| `nextLabel`    | `string`                                                 | `messages.next`     | Configures next label behavior                                           |
| `finishLabel`  | `string`                                                 | `"Finish"`          | Configures finish label behavior                                         |
| `skipLabel`    | `string`                                                 | `"Skip"`            | Configures skip label behavior                                           |
| `ariaLabel`    | `string`                                                 | `current.title`     | Accessible label exposed to assistive technologies                       |
| `id`           | `string`                                                 | `undefined`         | Explicit element identifier used for label association and DOM targeting |
| `testId`       | `string`                                                 | `undefined`         | Stable `data-testid` selector for automated tests                        |
| `style`        | `PrimitiveStyle`                                         | `undefined`         | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/coachmark/types/coachmark_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `CoachmarkModel` and behavior in `CoachmarkController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.textWrapBody` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="dialog"`, `role="group"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
