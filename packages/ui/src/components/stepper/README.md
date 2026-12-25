# `Stepper`

`Stepper` renders a multi-step workflow indicator supporting horizontal and vertical layouts, linear or free navigation, optional steps, and error states. Exported from `@voloux/ui` and `@voloux/ui/navigation`.

## Usage

```tsx
import { Stepper } from "@voloux/ui/navigation";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Stepper steps={[]} activeStep={1} />
    </VolouxProvider>
  );
}
```

## Props

| Name          | Type                                           | Default            | Description                                                              |
| ------------- | ---------------------------------------------- | ------------------ | ------------------------------------------------------------------------ |
| `ref`         | `Ref<unknown>`                                 | `undefined`        | Forwarded reference to the underlying host element                       |
| `steps`       | `readonly StepperItem[]`                       | Required           | Ordered step descriptors rendered by the stepper                         |
| `activeStep`  | `number`                                       | Required           | Configures active step behavior                                          |
| `orientation` | `"horizontal" \| "vertical"`                   | `"horizontal"`     | Layout axis (`horizontal` or `vertical`)                                 |
| `linear`      | `boolean`                                      | `undefined`        | Configures linear behavior                                               |
| `onStepClick` | `((index: number, step: StepperItem) => void)` | `undefined`        | Callback invoked on step click                                           |
| `ariaLabel`   | `string`                                       | `"Progress steps"` | Accessible label exposed to assistive technologies                       |
| `id`          | `string`                                       | `undefined`        | Explicit element identifier used for label association and DOM targeting |
| `testId`      | `string`                                       | `undefined`        | Stable `data-testid` selector for automated tests                        |
| `style`       | `PrimitiveStyle`                               | `undefined`        | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/stepper/types/stepper_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `StepperModel`, behavior in `StepperController`, and style resolution in `StepperStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.haptics`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Layout:** Labels of a horizontal stepper wrap where the room gets tight. When they do not fit even so, as on a phone, only the current step keeps its label and description.
- **Accessibility and keyboard support:** Automatically exposes `role="list"`. Labels that are not shown are still announced.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
