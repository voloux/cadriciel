# `DateRangePicker`

`DateRangePicker` renders a start-to-end date range selector with quick-select range presets, live hover range preview, min/max constraints, and semantic color tones. Exported from `@voloux/ui` and `@voloux/ui/temporal`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { DateRangePicker } from "@voloux/ui/temporal";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <DateRangePicker />
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                                | Default                         | Description                                                                 |
| ---------------- | ----------------------------------- | ------------------------------- | --------------------------------------------------------------------------- |
| `value`          | `DateRangeValue`                    | `undefined`                     | Controlled value of the component                                           |
| `defaultValue`   | `DateRangeValue`                    | `undefined`                     | Initial value used in uncontrolled mode                                     |
| `presets`        | `readonly DateRangePreset[]`        | Derived                         | Configures presets behavior                                                 |
| `referenceDate`  | `string`                            | `undefined`                     | Configures reference date behavior                                          |
| `minDate`        | `string`                            | `undefined`                     | Earliest selectable ISO date (`YYYY-MM-DD`)                                 |
| `maxDate`        | `string`                            | `undefined`                     | Latest selectable ISO date (`YYYY-MM-DD`)                                   |
| `firstDayOfWeek` | `0 \| 1 \| 2 \| 3 \| 4 \| 5 \| 6`   | `undefined`                     | Zero-based starting weekday index (`0` for Sunday through `6` for Saturday) |
| `locale`         | `string`                            | `contextLocale`                 | BCP 47 locale tag overriding the active i18n provider locale                |
| `calendar`       | `string`                            | `config.defaults.date.calendar` | Calendar system identifier passed to `Intl.DateTimeFormat`                  |
| `timeZone`       | `string`                            | `config.defaults.date.timeZone` | IANA time zone identifier passed to date formatters                         |
| `disabled`       | `boolean`                           | `undefined`                     | Disables interaction and applies muted visual styling when `true`           |
| `readOnly`       | `boolean`                           | `undefined`                     | Prevents edits while keeping value focusable and selectable                 |
| `ariaLabel`      | `string`                            | `undefined`                     | Accessible label exposed to assistive technologies                          |
| `tone`           | `SemanticTone`                      | `"brand"`                       | Semantic color ramp applied to background, border, and foreground tokens    |
| `id`             | `string`                            | Derived                         | Explicit element identifier used for label association and DOM targeting    |
| `testId`         | `string`                            | `undefined`                     | Stable `data-testid` selector for automated tests                           |
| `style`          | `PrimitiveStyle`                    | `undefined`                     | Inline style overrides merged onto the root element                         |
| `onChange`       | `((range: DateRangeValue) => void)` | `undefined`                     | Callback invoked whenever the active value changes                          |

_Source: `packages/ui/src/components/date-range-picker/types/date_range_picker_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `DateRangePickerModel`, behavior in `DateRangePickerController`, and style resolution in `DateRangePickerStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.date`, `config.geometry.touchTargetMin`, `config.interaction.focusRing`, `config.interaction.press`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
