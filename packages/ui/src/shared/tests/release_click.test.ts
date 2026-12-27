import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DomTestController } from "@voloux/test-utils";

import { ReleaseClickController } from "../../../dist/shared/index.js";

await describe("ReleaseClickController", async () => {
  await it("expects the click of a mouse along with its release, and that of a finger a moment later", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const click = new ReleaseClickController();
    assert.equal(click.consumeClick(), false, "nothing was dragged");

    click.expect({ pointerType: "mouse" });
    assert.equal(click.consumeClick(), true);
    assert.equal(click.consumeClick(), false, "there is one click for each release");

    click.expect({ pointerType: "mouse" });
    context.mock.timers.tick(1);
    assert.equal(click.consumeClick(), false, "a screen reader clicks without a press before it");

    click.expect({ pointerType: "touch" });
    context.mock.timers.tick(100);
    assert.equal(click.consumeClick(), true);
    click.expect({ pointerType: "touch" });
    context.mock.timers.tick(1000);
    assert.equal(click.consumeClick(), false);

    click.expect({ pointerType: "touch" });
    click.end();
    assert.equal(click.consumeClick(), false, "the next press has a click of its own");
  });

  await it("follows a long press to its release, wherever on the page that is", (context) => {
    const env = DomTestController.createDomEnv();
    context.mock.timers.enable({ apis: ["setTimeout"] });
    try {
      const click = new ReleaseClickController();
      const release = (): void => {
        const event = new MouseEvent("pointerup", { bubbles: true });
        Reflect.set(event, "pointerId", 1);
        env.document.body.dispatchEvent(event);
      };
      const pointer = { currentTarget: env.document.body, pointerId: 1, pointerType: "mouse" };

      click.expectAfterRelease(pointer);
      context.mock.timers.tick(5000);
      release();
      assert.equal(click.consumeClick(), true, "it was held for long");

      click.expectAfterRelease(pointer);
      release();
      context.mock.timers.tick(1);
      context.mock.timers.tick(1);
      assert.equal(click.consumeClick(), false, "it was released somewhere else, without a click");
    } finally {
      env.dispose();
    }
  });
});
