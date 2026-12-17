import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useControlledOpen } from "../../../../dist/hooks/use-controlled-open/index.js";

import type { OpenChangeDetails } from "@voloux/ui/core";

type ControlledOpenSnapshot = ReturnType<typeof useControlledOpen>;

function useControlledOpenProbe(props: {
  readonly componentName: string;
  readonly open: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  readonly onCapture: (value: ControlledOpenSnapshot) => void;
}): null {
  const value = useControlledOpen({
    componentName: props.componentName,
    open: props.open,
    defaultOpen: props.defaultOpen,
    onOpenChange: props.onOpenChange,
  });
  props.onCapture(value);
  return null;
}

await describe("useControlledOpen", async () => {
  await it("manages uncontrolled state with defaultOpen and forwards OpenChangeDetails", () => {
    let snapshot: ControlledOpenSnapshot | undefined;
    const calls: Array<{
      readonly nextOpen: boolean;
      readonly reason: string | undefined;
      readonly event: unknown;
    }> = [];

    const onCapture = (value: ControlledOpenSnapshot): void => {
      snapshot = value;
    };

    const view = DomTestController.renderWeb(
      createElement(useControlledOpenProbe, {
        componentName: "TestPopover",
        open: undefined,
        defaultOpen: true,
        onOpenChange: (nextOpen, details) => {
          calls.push({ nextOpen, reason: details?.reason, event: details?.event });
        },
        onCapture,
      }),
    );

    try {
      assert.ok(snapshot !== undefined);
      assert.equal(snapshot.open, true);

      const syntheticEvent = { key: "Escape" };
      let committed = false;
      act(() => {
        committed = snapshot?.setOpen(false, "escape-key", syntheticEvent) ?? false;
      });
      assert.equal(committed, true);
      assert.equal(snapshot.open, false);
      assert.deepEqual(calls, [{ nextOpen: false, reason: "escape-key", event: syntheticEvent }]);

      // Default reason falls back to "programmatic"
      act(() => {
        committed = snapshot?.setOpen(true) ?? false;
      });
      assert.equal(committed, true);
      assert.equal(snapshot.open, true);
      assert.equal(calls.at(-1)?.reason, "programmatic");
      assert.equal(calls.at(-1)?.event, undefined);
    } finally {
      view.unmount();
    }
  });

  await it("respects controlled open prop without mutating internal state until parent updates", () => {
    let snapshot: ControlledOpenSnapshot | undefined;
    const requested: boolean[] = [];

    const onCapture = (value: ControlledOpenSnapshot): void => {
      snapshot = value;
    };

    const onOpenChange = (nextOpen: boolean): void => {
      requested.push(nextOpen);
    };

    const view = DomTestController.renderWeb(
      createElement(useControlledOpenProbe, {
        componentName: "TestModal",
        open: false,
        onOpenChange,
        onCapture,
      }),
    );

    try {
      assert.ok(snapshot !== undefined);
      assert.equal(snapshot.open, false);

      let committed = false;
      act(() => {
        committed = snapshot?.setOpen(true, "trigger-press") ?? false;
      });
      assert.equal(committed, true);
      assert.deepEqual(requested, [true]);
      // Still false until parent rerenders with open: true
      assert.equal(snapshot.open, false);

      view.rerender(
        createElement(useControlledOpenProbe, {
          componentName: "TestModal",
          open: true,
          onOpenChange,
          onCapture,
        }),
      );
      assert.equal(snapshot.open, true);
    } finally {
      view.unmount();
    }
  });

  await it("cancels state transition and returns false when onOpenChange calls details.cancel()", () => {
    let snapshot: ControlledOpenSnapshot | undefined;
    const seenReasons: string[] = [];

    const onCapture = (value: ControlledOpenSnapshot): void => {
      snapshot = value;
    };

    const view = DomTestController.renderWeb(
      createElement(useControlledOpenProbe, {
        componentName: "TestDialog",
        open: undefined,
        defaultOpen: true,
        onOpenChange: (_nextOpen, details) => {
          if (details !== undefined) {
            seenReasons.push(details.reason);
            if (details.reason === "outside-press") {
              details.cancel();
            }
          }
        },
        onCapture,
      }),
    );

    try {
      assert.ok(snapshot !== undefined);
      assert.equal(snapshot.open, true);

      let outsideResult = true;
      act(() => {
        outsideResult = snapshot?.setOpen(false, "outside-press") ?? true;
      });
      assert.equal(outsideResult, false);
      assert.equal(snapshot.open, true);

      let closeButtonResult = false;
      act(() => {
        closeButtonResult = snapshot?.setOpen(false, "close-button") ?? false;
      });
      assert.equal(closeButtonResult, true);
      assert.equal(snapshot.open, false);
      assert.deepEqual(seenReasons, ["outside-press", "close-button"]);
    } finally {
      view.unmount();
    }
  });
});
