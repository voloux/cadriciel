# `LiveAnnouncerRegion`

`LiveAnnouncerRegion` renders a surface runtime component for `@voloux/ui`. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { LiveAnnouncerController } from "@voloux/ui/core";
import { LiveAnnouncerRegion } from "@voloux/ui/surface";

export function Example() {
  return <LiveAnnouncerRegion controller={LiveAnnouncerController.getShared()} />;
}
```

## Props

| Name         | Type                      | Default  | Description                    |
| ------------ | ------------------------- | -------- | ------------------------------ |
| `controller` | `LiveAnnouncerController` | Required | Configures controller behavior |

_Source: `packages/ui/src/surface/components/live-announcer-region/types/live_announcer_region_props.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
- **React Native:** Passes each new message to the screen reader once. An assertive one interrupts what is being read out, a polite one waits for its end on iOS.
