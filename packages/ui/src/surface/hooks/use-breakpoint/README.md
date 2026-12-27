# `useBreakpoint`

Subscribes to viewport width and evaluates responsive breakpoint predicates from `config.layout.breakpoints`. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { Card, Stack } from "@voloux/ui";
import { useBreakpoint } from "@voloux/ui/surface";

export function Example() {
  const breakpoint = useBreakpoint();
  return (
    <Stack direction={breakpoint.isBelow("md") ? "vertical" : "horizontal"} gap="4">
      <Card>Filters</Card>
      <Card>Results</Card>
    </Stack>
  );
}
```

## Parameters and Return Value

| Parameter    | Type              | Default | Description                       |
| ------------ | ----------------- | ------- | --------------------------------- |
| None         | `void`            | None    | Takes zero parameters             |
| Return value | `BreakpointState` | None    | Value returned by `useBreakpoint` |

_Source: `packages/ui/src/surface/hooks/use-breakpoint/use_breakpoint.web.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.layout` from the active `VolouxProvider` context.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
