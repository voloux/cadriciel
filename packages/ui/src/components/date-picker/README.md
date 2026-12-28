# `DatePicker`

`DatePicker` renders a single-date text input and popover calendar supporting min/max bounds, disabled dates, configurable week start, quick-select date presets, and semantic tones. Exported from `@voloux/ui` and `@voloux/ui/temporal`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { DatePicker } from "@voloux/ui/temporal";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <DatePicker />
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                                                                | Default                          | Description                                                                 |
| ---------------- | ------------------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------- |
| `value`          | `string \| null`                                                    | `undefined`                      | Controlled value of the component                                           |
| `defaultValue`   | `string \| null`                                                    | `undefined`                      | Initial value used in uncontrolled mode                                     |
| `minDate`        | `string`                                                            | `undefined`                      | Earliest selectable ISO date (`YYYY-MM-DD`)                                 |
| `maxDate`        | `string`                                                            | `undefined`                      | Latest selectable ISO date (`YYYY-MM-DD`)                                   |
| `disabledDates`  | `readonly string[]`                                                 | `undefined`                      | List of ISO date strings blocked from selection                             |
| `firstDayOfWeek` | `0 \| 1 \| 2 \| 3 \| 4 \| 5 \| 6`                                   | `undefined`                      | Zero-based starting weekday index (`0` for Sunday through `6` for Saturday) |
| `locale`         | `string`                                                            | `contextLocale`                  | BCP 47 locale tag overriding the active i18n provider locale                |
| `calendar`       | `string`                                                            | `config.defaults.date.calendar`  | Calendar system identifier passed to `Intl.DateTimeFormat`                  |
| `timeZone`       | `string`                                                            | `config.defaults.date.timeZone`  | IANA time zone that decides which day is today                              |
| `segmented`      | `boolean`                                                           | `config.defaults.date.segmented` | Enables segmented spinbutton date entry fields                              |
| `placeholder`    | `string`                                                            | `"YYYY-MM-DD"`                   | Hint text shown while the input value is empty                              |
| `todayDate`      | `string`                                                            | `undefined`                      | Deterministic ISO date override for highlighting today                      |
| `presets`        | `ReadonlyArray<{ readonly label: string; readonly value: string }>` | `undefined`                      | Configures presets behavior                                                 |
| `disabled`       | `boolean`                                                           | `undefined`                      | Disables interaction and applies muted visual styling when `true`           |
| `readOnly`       | `boolean`                                                           | `undefined`                      | Prevents edits while keeping value focusable and selectable                 |
| `ariaLabel`      | `string`                                                            | Derived                          | Accessible label exposed to assistive technologies                          |
| `tone`           | `SemanticTone`                                                      | `"brand"`                        | Semantic color ramp applied to background, border, and foreground tokens    |
| `id`             | `string`                                                            | `undefined`                      | Explicit element identifier used for label association and DOM targeting    |
| `testId`         | `string`                                                            | `undefined`                      | Stable `data-testid` selector for automated tests                           |
| `style`          | `PrimitiveStyle`                                                    | `undefined`                      | Inline style overrides merged onto the root element                         |
| `onChange`       | `((isoDate: string \| null) => void)`                               | `undefined`                      | Callback invoked whenever the active value changes                          |

_Source: `packages/ui/src/components/date-picker/types/date_picker_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `DatePickerModel`, behavior in `DatePickerController`, and style resolution in `DatePickerStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.date`, `config.defaults.input`, `config.interaction.focusRing`, `config.interaction.haptics`, `config.interaction.press`, `config.layout.zIndex` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="combobox"`, `role="dialog"`, `role="group"`, `role="spinbutton"`. Enter in the text field takes a date that was just typed, and opens the calendar otherwise. The calendar takes the focus when it opens, at the selected day, today, or the nearest day that can be chosen. The focus returns to the button, or to the text that was being typed.
- **Entry part by part (`segmented`):** `onChange` gets a date once the day, the month, and the year make up a real one that can be chosen. A part is complete when it can take no more digits, or when the focus leaves it. One or two digits of a year stand for the year that ends with them, at most 20 years ahead: `28` is 2028 and `85` is 1985. When the focus leaves the field, a day that the month does not have becomes its last day, and an unfinished entry gives way to the present date.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
