# `useMvcController`

Instantiates a stable `BaseController` once per component mount, syncs external options, and subscribes to model state snapshots. Exported from `@voloux/ui/core`.

## Usage

```tsx
import { BaseController, BaseModel, useMvcController } from "@voloux/ui/core";

interface CounterState {
  readonly count: number;
}

class CounterModel extends BaseModel<CounterState> {
  constructor() {
    super({ count: 0 });
  }

  increment(): void {
    this.updateState((state) => ({ count: state.count + 1 }));
  }
}

class CounterController extends BaseController<CounterState, CounterModel> {
  constructor() {
    super(new CounterModel());
  }

  increment(): void {
    this.model.increment();
  }
}

export function Example() {
  const [state, controller] = useMvcController<CounterState, CounterController>(
    () => new CounterController(),
  );
  return (
    <button
      onClick={() => {
        controller.increment();
      }}
      type="button"
    >
      Pressed {state.count} times
    </button>
  );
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
