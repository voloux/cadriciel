# `TimePicker`

`TimePicker` renders a 12-hour and 24-hour time selector with configurable minute/second step intervals, optional seconds column, keyboard stepping, and semantic tones. Exported from `@voloux/ui` and `@voloux/ui/temporal`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { TimePicker } from "@voloux/ui/temporal";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <TimePicker />
    </VolouxProvider>
  );
}
```

## Props

| Name          | Type                           | Default     | Description                                                                                              |
| ------------- | ------------------------------ | ----------- | -------------------------------------------------------------------------------------------------------- |
| `hours`       | `number`                       | `undefined` | Configures hours behavior                                                                                |
| `minutes`     | `number`                       | `undefined` | Configures minutes behavior                                                                              |
| `seconds`     | `number`                       | `undefined` | Configures seconds behavior                                                                              |
| `hourFormat`  | `TimeHourFormat`               | `"24"`      | Configures hour format behavior                                                                          |
| `minuteStep`  | `number`                       | `1`         | Configures minute step behavior                                                                          |
| `secondStep`  | `number`                       | `1`         | Configures second step behavior                                                                          |
| `showSeconds` | `boolean`                      | `undefined` | Controls visibility of the seconds                                                                       |
| `locale`      | `string`                       | `undefined` | BCP 47 locale tag for the digits and the words for AM and PM, overriding the active i18n provider locale |
| `timeZone`    | `string`                       | `undefined` | Without effect, because a time without a date is the same in every zone                                  |
| `disabled`    | `boolean`                      | `undefined` | Disables interaction and applies muted visual styling when `true`                                        |
| `tone`        | `SemanticTone`                 | `"brand"`   | Semantic color ramp applied to background, border, and foreground tokens                                 |
| `id`          | `string`                       | Derived     | Explicit element identifier used for label association and DOM targeting                                 |
| `testId`      | `string`                       | `undefined` | Stable `data-testid` selector for automated tests                                                        |
| `style`       | `PrimitiveStyle`               | `undefined` | Inline style overrides merged onto the root element                                                      |
| `onChange`    | `((value: TimeValue) => void)` | `undefined` | Callback invoked whenever the active value changes                                                       |

_Source: `packages/ui/src/components/time-picker/types/time_picker_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TimePickerModel`, behavior in `TimePickerController`, and style resolution in `TimePickerStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.interaction.focusRing`, `config.interaction.press`, `config.interaction.scrubbing`, `config.typography.fontFamily`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`, `role="spinbutton"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
