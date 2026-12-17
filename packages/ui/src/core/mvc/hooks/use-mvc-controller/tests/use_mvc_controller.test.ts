import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  BaseController,
  BaseModel,
  useMvcController,
} from "../../../../../../dist/core/mvc/index.js";

interface CounterState {
  readonly count: number;
  readonly label: string;
}

class CounterModel extends BaseModel<CounterState> {
  increment(): void {
    this.updateState((prev) => ({ ...prev, count: prev.count + 1 }));
  }

  syncLabel(label: string): void {
    this.syncStateSilent((prev) => (prev.label === label ? prev : { ...prev, label }));
  }
}

class CounterController extends BaseController<CounterState, CounterModel> {
  mountCount = 0;
  unmountCount = 0;

  constructor(label: string) {
    super(new CounterModel({ count: 0, label }));
  }

  increment(): void {
    this.model.increment();
  }

  syncLabel(label: string): void {
    this.model.syncLabel(label);
  }

  protected override onMount(): void {
    this.mountCount += 1;
  }

  protected override onUnmount(): void {
    this.unmountCount += 1;
  }
}

await describe("useMvcController", async () => {
  await it("preserves a single controller instance, runs silent prop sync, reacts to updates, and cleans up on unmount", () => {
    let factoryCalls = 0;
    let activeController: CounterController | undefined;

    function useCounterProbe(props: { readonly label: string }) {
      const [state, controller] = useMvcController<CounterState, CounterController>(
        () => {
          factoryCalls += 1;
          return new CounterController(props.label);
        },
        (ctrl) => {
          ctrl.syncLabel(props.label);
        },
      );
      activeController = controller;
      return createElement(
        "button",
        {
          "data-testid": "counter",
          onClick: () => {
            controller.increment();
          },
        },
        `${state.label}:${String(state.count)}`,
      );
    }

    const tree = DomTestController.renderWeb(createElement(useCounterProbe, { label: "Alpha" }));
    try {
      const btn = tree.getByTestId("counter");
      assert.equal(btn.textContent, "Alpha:0");
      assert.equal(factoryCalls, 1);
      assert.equal(activeController?.mountCount, 1);

      act(() => {
        btn.click();
      });
      assert.equal(btn.textContent, "Alpha:1");
      assert.equal(factoryCalls, 1);

      tree.rerender(createElement(useCounterProbe, { label: "Beta" }));
      assert.equal(btn.textContent, "Beta:1");
      assert.equal(factoryCalls, 1);
      assert.equal(activeController.mountCount, 1);
    } finally {
      tree.unmount();
    }

    assert.equal(activeController.unmountCount, 1);
  });
});
