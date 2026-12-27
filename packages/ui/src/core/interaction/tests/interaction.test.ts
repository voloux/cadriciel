import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DomTestController } from "@voloux/test-utils";

import {
  InputModalityController,
  InteractionController,
} from "../../../../dist/core/interaction/index.js";

await describe("@voloux/ui/core/interaction", async () => {
  await it("tracks interaction states, 8px drag slop, focus-visible, and hold milestones", () => {
    const machine = new InteractionController({ holdDurationMs: 1000 });
    assert.equal(machine.getState().visualState, "rest");

    machine.send({ type: "POINTER_ENTER", pointerType: "fine" });
    assert.equal(machine.getState().visualState, "hover");

    machine.send({ type: "POINTER_ENTER", pointerType: "coarse" });
    assert.equal(machine.getState().hovered, false);

    machine.send({ type: "POINTER_DOWN", pointerType: "fine", x: 10, y: 10 });
    assert.equal(machine.getState().visualState, "press");

    machine.send({ type: "HOLD_TICK", elapsedMs: 250 });
    assert.equal(machine.getState().holdMilestone, 25);
    machine.send({ type: "HOLD_TICK", elapsedMs: 500 });
    assert.equal(machine.getState().holdMilestone, 50);
    machine.send({ type: "HOLD_TICK", elapsedMs: 750 });
    assert.equal(machine.getState().holdMilestone, 75);
    machine.send({ type: "HOLD_TICK", elapsedMs: 1000 });
    assert.equal(machine.getState().holdMilestone, 100);
    assert.equal(machine.getState().holdConfirmed, true);

    machine.send({ type: "POINTER_DOWN", x: 0, y: 0 });
    machine.send({ type: "POINTER_MOVE", x: 10, y: 0 });
    assert.equal(machine.getState().pressed, false);
    assert.equal(machine.getState().pressCancelledByDrag, true);

    machine.send({ type: "FOCUS", visible: false });
    assert.equal(machine.getState().focused, true);
    assert.equal(machine.getState().visualState, "rest");

    machine.send({ type: "FOCUS", visible: true });
    assert.equal(machine.getState().visualState, "focus");

    machine.send({ type: "SET_DISABLED", value: true });
    assert.equal(machine.getState().visualState, "disabled");

    // Controls that stay focusable while disabled still have to show where the focus is.
    machine.send({ type: "BLUR" });
    machine.send({ type: "FOCUS", visible: true });
    assert.equal(machine.getState().focusVisible, true);
    assert.equal(machine.getState().visualState, "disabled");
  });

  await it("tracks shared input modality, focus-visible policy, and synthetic touch-mouse suppression", () => {
    InputModalityController.resetForTests("keyboard");
    assert.equal(InputModalityController.getModality(), "keyboard");
    assert.equal(InputModalityController.shouldShowFocusVisible(), true);

    let notified = 0;
    const unsubscribe = InputModalityController.subscribe(() => {
      notified += 1;
    });

    InputModalityController.setModality("pointer");
    assert.equal(InputModalityController.getModality(), "pointer");
    assert.equal(InputModalityController.shouldShowFocusVisible(), false);
    assert.equal(notified, 1);

    InputModalityController.recordTouchEnd(1000);
    assert.equal(InputModalityController.isSyntheticMouseEvent(500, 1200), true);
    assert.equal(InputModalityController.isSyntheticMouseEvent(500, 1600), false);

    unsubscribe();
    InputModalityController.resetForTests("keyboard");
  });

  await it("tells a mouse that moves from content that scrolls under it while the keyboard is used", () => {
    const env = DomTestController.createDomEnv();
    const detach = InputModalityController.attach();
    try {
      InputModalityController.resetForTests("pointer");
      assert.equal(InputModalityController.trackPointer({ clientX: 40, clientY: 60 }), true);
      assert.equal(InputModalityController.isKeyboardActive(), false);

      DomTestController.dispatchKey(env.document.body, "ArrowDown");
      assert.equal(InputModalityController.isKeyboardActive(), true);
      // The row under the resting mouse changes, and the browser reports that it was entered.
      assert.equal(InputModalityController.trackPointer({ clientX: 40, clientY: 60 }), false);
      assert.equal(InputModalityController.isKeyboardActive(), true);

      assert.equal(InputModalityController.trackPointer({ clientX: 41, clientY: 60 }), true);
      assert.equal(InputModalityController.isKeyboardActive(), false);
    } finally {
      detach();
      InputModalityController.resetForTests("keyboard");
      env.dispose();
    }
  });

  await it("measures how far the pointer has been from its last press", () => {
    const env = DomTestController.createDomEnv();
    const detach = InputModalityController.attach();
    const send = (type: string, clientX: number, clientY: number): number => {
      env.document.body.dispatchEvent(
        new PointerEvent(type, { bubbles: true, clientX, clientY, pointerId: 1 }),
      );
      return InputModalityController.getPressDistance();
    };
    try {
      InputModalityController.resetForTests("pointer");
      assert.equal(send("pointermove", 500, 0), 0, "nothing was pressed yet");
      assert.equal(send("pointerdown", 100, 100), 0);
      assert.equal(send("pointermove", 103, 104), 5);
      assert.equal(send("pointermove", 100, 100), 5, "it has been there");
      assert.equal(send("pointerdown", 100, 100), 0);
    } finally {
      detach();
      InputModalityController.resetForTests("keyboard");
      env.dispose();
    }
  });
});
