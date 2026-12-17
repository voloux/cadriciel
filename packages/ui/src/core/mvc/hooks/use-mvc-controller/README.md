# `useMvcController`

Instantiates a stable `BaseController` once per component mount, syncs external options, and subscribes to model state snapshots. Exported from `@voloux/ui/core`.

## Usage

```tsx
import { useMvcController } from "@voloux/ui/core";

export function Example() {
  const result = useMvcController();
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type   | Default | Description                          |
| ------------ | ------ | ------- | ------------------------------------ |
| None         | `void` | None    | Takes zero parameters                |
| Return value | `void` | None    | Value returned by `useMvcController` |

_Source: `packages/ui/src/core/mvc/hooks/use-mvc-controller/use_mvc_controller.ts`._

## Responsibilities

- **Architecture and state:** Separates behavior in `useMvcController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
