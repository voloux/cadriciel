# `ScheduleView`

`ScheduleView` renders a day, week, and agenda timeline scheduler with overlap collision layout, current-time indicator line, interactive slot creation, and event tone coding. Exported from `@voloux/ui` and `@voloux/ui/temporal`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { ScheduleView } from "@voloux/ui/temporal";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <ScheduleView events={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name                  | Type                                                                        | Default     | Description                                                              |
| --------------------- | --------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `events`              | `readonly ScheduleEvent[]`                                                  | Required    | Scheduled event entries rendered on the timeline or calendar             |
| `view`                | `ScheduleViewMode`                                                          | `undefined` | Configures view behavior                                                 |
| `defaultView`         | `ScheduleViewMode`                                                          | `undefined` | Initial uncontrolled view                                                |
| `startHour`           | `number`                                                                    | `undefined` | Configures start hour behavior                                           |
| `endHour`             | `number`                                                                    | `undefined` | Configures end hour behavior                                             |
| `slotHeight`          | `number`                                                                    | `48`        | Configures slot height behavior                                          |
| `snapIntervalMinutes` | `number`                                                                    | `undefined` | Configures snap interval minutes behavior                                |
| `currentTimeMinutes`  | `number`                                                                    | `undefined` | Configures current time minutes behavior                                 |
| `dayLabels`           | `readonly string[]`                                                         | `undefined` | Configures day labels behavior                                           |
| `tone`                | `SemanticTone`                                                              | `"brand"`   | Semantic color ramp applied to background, border, and foreground tokens |
| `id`                  | `string`                                                                    | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`              | `string`                                                                    | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`               | `PrimitiveStyle`                                                            | `undefined` | Inline style overrides merged onto the root element                      |
| `onViewChange`        | `((view: ScheduleViewMode) => void)`                                        | `undefined` | Callback invoked on view change                                          |
| `onSelectEvent`       | `((event: ScheduleEvent) => void)`                                          | `undefined` | Callback invoked on select event                                         |
| `onCreateSlot`        | `((slot: ScheduleSlotRequest) => void)`                                     | `undefined` | Callback invoked on create slot                                          |
| `onMoveEvent`         | `\| ((eventId: string, nextStartMinutes: number, nextDayIndex?: number)...` | `undefined` | Callback invoked on move event                                           |
| `onResizeEvent`       | `((eventId: string, nextDurationMinutes: number) => void)`                  | `undefined` | Callback invoked on resize event                                         |

_Source: `packages/ui/src/components/schedule-view/types/schedule_view_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ScheduleEventBlockModel`, `ScheduleViewModel`, behavior in `ScheduleEventBlockController`, `ScheduleViewController`, style resolution in `ScheduleViewStyleResolver`, and output serialization in `ScheduleView` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.date`, `config.interaction.dragAndDrop`, `config.interaction.focusRing`, `config.interaction.gestures`, `config.layout.direction`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Narrow containers:** A week scrolls sideways before its days get too narrow, and opens at the day with the current time if `currentTimeMinutes` is given.
- **Dragging:** Shows a dragged event in the day it would land in. A week that scrolls does so for as long as the event is held within `interaction.dragAndDrop.autoScrollEdgePx` of an edge. A drag that the browser takes over, for example to scroll the page, changes nothing. On React Native, this needs version 0.82 or later.
- **Accessibility and keyboard support:** Automatically exposes `role="list"`, `role="listitem"`, `role="region"`, `role="separator"`, `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
