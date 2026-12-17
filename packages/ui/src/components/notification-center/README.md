# `NotificationCenter`

`NotificationCenter` renders a filterable notification inbox with semantic item tones, unread counters, mark-as-read actions, archiving, and customizable empty states. Exported from `@voloux/ui` and `@voloux/ui/surfaces`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { NotificationCenter } from "@voloux/ui/surfaces";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <NotificationCenter items={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name               | Type                                     | Default                          | Description                                                              |
| ------------------ | ---------------------------------------- | -------------------------------- | ------------------------------------------------------------------------ |
| `items`            | `readonly NotificationItem[]`            | Required                         | Collection of data items rendered by the component                       |
| `filter`           | `NotificationFilter`                     | `undefined`                      | Configures filter behavior                                               |
| `defaultFilter`    | `NotificationFilter`                     | `undefined`                      | Initial uncontrolled filter                                              |
| `title`            | `string`                                 | `"Notifications"`                | Primary heading content displayed in the header region                   |
| `emptyTitle`       | `string`                                 | `"You are all caught up"`        | Configures empty title behavior                                          |
| `emptyDescription` | `string`                                 | `"No notifications to display."` | Configures empty description behavior                                    |
| `onFilterChange`   | `((filter: NotificationFilter) => void)` | `undefined`                      | Callback invoked on filter change                                        |
| `onMarkRead`       | `((id: string) => void)`                 | `undefined`                      | Callback invoked on mark read                                            |
| `onMarkAllRead`    | `(() => void)`                           | `undefined`                      | Callback invoked on mark all read                                        |
| `onArchive`        | `((id: string) => void)`                 | `undefined`                      | Callback invoked on archive                                              |
| `onSelect`         | `((item: NotificationItem) => void)`     | `undefined`                      | Callback invoked when an item or option is selected                      |
| `onRefresh`        | `(() => void)`                           | `undefined`                      | Callback invoked on refresh                                              |
| `refreshing`       | `boolean`                                | `undefined`                      | Configures refreshing behavior                                           |
| `id`               | `string`                                 | `undefined`                      | Explicit element identifier used for label association and DOM targeting |
| `ariaLabel`        | `string`                                 | `"Notification center"`          | Accessible label exposed to assistive technologies                       |
| `testId`           | `string`                                 | `undefined`                      | Stable `data-testid` selector for automated tests                        |
| `style`            | `PrimitiveStyle`                         | `undefined`                      | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/notification-center/types/notification_center_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `NotificationCenterModel`, `NotificationRowModel`, behavior in `NotificationCenterController`, `NotificationRowController`, and style resolution in `NotificationCenterStyleResolver`, `NotificationRowStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="region"`, `role="status"`, `role="tab"`, `role="tablist"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
