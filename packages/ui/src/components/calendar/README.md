# `Calendar`

`Calendar` renders an interactive month/year/decade calendar grid supporting event markers, range highlighting, weekend/date disabling, today ring indicator, and a one-click Jump to Today footer action. Exported from `@voloux/ui` and `@voloux/ui/temporal`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { Calendar } from "@voloux/ui/temporal";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Calendar />
    </VolouxProvider>
  );
}
```

## Props

| Name                | Type                                      | Default                               | Description                                                                 |
| ------------------- | ----------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------- |
| `value`             | `string \| null`                          | `undefined`                           | Controlled value of the component                                           |
| `defaultValue`      | `string \| null`                          | `undefined`                           | Initial value used in uncontrolled mode                                     |
| `year`              | `number`                                  | `undefined`                           | Configures year behavior                                                    |
| `month`             | `number`                                  | `undefined`                           | Configures month behavior                                                   |
| `view`              | `CalendarView`                            | `undefined`                           | Configures view behavior                                                    |
| `defaultView`       | `CalendarView`                            | `undefined`                           | Initial uncontrolled view                                                   |
| `firstDayOfWeek`    | `0 \| 1 \| 2 \| 3 \| 4 \| 5 \| 6`         | `config.defaults.date.firstDayOfWeek` | Zero-based starting weekday index (`0` for Sunday through `6` for Saturday) |
| `locale`            | `string`                                  | `contextLocale`                       | BCP 47 locale tag overriding the active i18n provider locale                |
| `calendar`          | `string`                                  | `config.defaults.date.calendar`       | Calendar system identifier passed to `Intl.DateTimeFormat`                  |
| `timeZone`          | `string`                                  | `config.defaults.date.timeZone`       | IANA time zone that decides which day is today                              |
| `minDate`           | `string`                                  | `undefined`                           | Earliest selectable ISO date (`YYYY-MM-DD`)                                 |
| `maxDate`           | `string`                                  | `undefined`                           | Latest selectable ISO date (`YYYY-MM-DD`)                                   |
| `disabledDates`     | `readonly string[]`                       | `undefined`                           | List of ISO date strings blocked from selection                             |
| `isDateDisabled`    | `((isoDate: string) => boolean)`          | `undefined`                           | Predicate or flag indicating date disabled                                  |
| `disabled`          | `boolean`                                 | `undefined`                           | Disables interaction and applies muted visual styling when `true`           |
| `events`            | `readonly CalendarEventMarker[]`          | `undefined`                           | Scheduled event entries rendered on the timeline or calendar                |
| `rangeStart`        | `string \| null`                          | `undefined`                           | Configures range start behavior                                             |
| `rangeEnd`          | `string \| null`                          | `undefined`                           | Configures range end behavior                                               |
| `hoverDate`         | `string \| null`                          | `undefined`                           | Configures hover date behavior                                              |
| `tone`              | `SemanticTone`                            | `"brand"`                             | Semantic color ramp applied to background, border, and foreground tokens    |
| `todayDate`         | `string`                                  | `undefined`                           | Deterministic ISO date override for highlighting today                      |
| `showTodayButton`   | `boolean`                                 | `undefined`                           | Controls visibility of the today button                                     |
| `hideHeader`        | `boolean`                                 | `undefined`                           | Configures hide header behavior                                             |
| `embedded`          | `boolean`                                 | `undefined`                           | Configures embedded behavior                                                |
| `disableSwipe`      | `boolean`                                 | `undefined`                           | Configures disable swipe behavior                                           |
| `autoFocus`         | `boolean`                                 | `undefined`                           | Focuses the selected day, or today, when the calendar appears               |
| `id`                | `string`                                  | `undefined`                           | Explicit element identifier used for label association and DOM targeting    |
| `testId`            | `string`                                  | `undefined`                           | Stable `data-testid` selector for automated tests                           |
| `style`             | `PrimitiveStyle`                          | `undefined`                           | Inline style overrides merged onto the root element                         |
| `onSelectDate`      | `((isoDate: string) => void)`             | `undefined`                           | Callback invoked on select date                                             |
| `onHoverDate`       | `((isoDate: string \| null) => void)`     | `undefined`                           | Callback invoked on hover date                                              |
| `onDayPointerDown`  | `((isoDate: string) => void)`             | `undefined`                           | Callback invoked on day pointer down                                        |
| `onDayPointerEnter` | `((isoDate: string) => void)`             | `undefined`                           | Callback invoked on day pointer enter                                       |
| `onDayPointerUp`    | `((isoDate: string) => void)`             | `undefined`                           | Callback invoked on day pointer up                                          |
| `onMonthChange`     | `((year: number, month: number) => void)` | `undefined`                           | Callback invoked on month change                                            |
| `onViewChange`      | `((view: CalendarView) => void)`          | `undefined`                           | Callback invoked on view change                                             |

_Source: `packages/ui/src/components/calendar/types/calendar_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `CalendarModel`, behavior in `CalendarController`, and style resolution in `CalendarStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.date`, `config.geometry.touchTargetMin`, `config.interaction.focusRing`, `config.interaction.haptics`, `config.interaction.press`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="application"`, `role="columnheader"`, `role="grid"`, `role="gridcell"`, `role="row"`.
- **Keys:** `Tab` stops once in the days of a month, the months of a year, or the years of a decade. The arrow keys, `Home`, `End`, `PageUp`, and `PageDown` move on from there. `Enter` on a year shows its months, `Enter` on a month its days, and the focus goes along.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
