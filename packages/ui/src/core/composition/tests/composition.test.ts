import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  composeEventHandlers,
  composeRefs,
  isComposingKeyEvent,
  mergeProps,
} from "../../../../dist/core/composition/index.js";

await describe("@voloux/ui/core/composition", async () => {
  await it("composes event handlers consumer-first and respects defaultPrevented", () => {
    const order: string[] = [];
    const preventedEvent = { defaultPrevented: false };
    const preventedHandler = composeEventHandlers<{ readonly defaultPrevented: boolean }>(
      () => {
        order.push("consumer");
        preventedEvent.defaultPrevented = true;
      },
      () => {
        order.push("internal");
      },
    );

    preventedHandler(preventedEvent);
    assert.deepEqual(order, ["consumer"]);

    const secondEvent = { defaultPrevented: false };
    const unconditional = composeEventHandlers<{ readonly defaultPrevented: boolean }>(
      () => {
        order.push("consumer-2");
        secondEvent.defaultPrevented = true;
      },
      () => {
        order.push("internal-2");
      },
      { checkForDefaultPrevented: false },
    );
    unconditional(secondEvent);
    assert.deepEqual(order, ["consumer", "consumer-2", "internal-2"]);
  });

  await it("composes callback refs, object refs, and React 19 cleanup callbacks", () => {
    const objectRef: { current: string | null } = { current: null };
    const seen: Array<string | null> = [];
    let cleaned = 0;

    const merged = composeRefs<string>(
      objectRef,
      (node) => {
        seen.push(node);
        return () => {
          cleaned += 1;
        };
      },
      undefined,
      null,
    );

    const cleanup = merged("node-1");
    assert.equal(objectRef.current, "node-1");
    assert.deepEqual(seen, ["node-1"]);
    assert.equal(typeof cleanup, "function");
    if (typeof cleanup === "function") {
      cleanup();
    }
    assert.equal(cleaned, 1);

    const noCleanup = composeRefs<string>(objectRef)("node-2");
    assert.equal(noCleanup, undefined);
    assert.equal(objectRef.current, "node-2");
  });

  await it("detects IME composition across standard, Process key, Safari keyCode 229, and nativeEvent", () => {
    assert.equal(isComposingKeyEvent(null), false);
    assert.equal(isComposingKeyEvent({ key: "Enter", isComposing: false, keyCode: 13 }), false);
    assert.equal(isComposingKeyEvent({ isComposing: true }), true);
    assert.equal(isComposingKeyEvent({ key: "Process" }), true);
    assert.equal(isComposingKeyEvent({ keyCode: 229 }), true);
    assert.equal(isComposingKeyEvent({ nativeEvent: { isComposing: true } }), true);
    assert.equal(isComposingKeyEvent({ nativeEvent: { key: "Process" } }), true);
    assert.equal(isComposingKeyEvent({ nativeEvent: { keyCode: 229 } }), true);
  });

  await it("merges className, style, refs, and event handlers cleanly", () => {
    const events: string[] = [];
    const libRef: { current: unknown } = { current: null };
    let childCleanup = 0;

    const merged = mergeProps(
      {
        className: "vx-btn",
        style: { padding: 8, color: "red" },
        ref: libRef,
        onClick: () => {
          events.push("lib");
        },
        role: "button",
      },
      {
        className: "custom-btn",
        style: { color: "blue", margin: 4 },
        ref: () => () => {
          childCleanup += 1;
        },
        onClick: () => {
          events.push("child");
        },
        "data-id": "42",
      },
    );

    assert.equal(merged["className"], "vx-btn custom-btn");
    assert.deepEqual(merged["style"], { padding: 8, color: "blue", margin: 4 });
    assert.equal(merged["role"], "button");
    assert.equal(merged["data-id"], "42");

    const onClick = merged["onClick"];
    assert.equal(typeof onClick, "function");
    if (typeof onClick === "function") {
      Reflect.apply(onClick, undefined, [{ defaultPrevented: false }]);
    }
    assert.deepEqual(events, ["child", "lib"]);

    const refFn = merged["ref"];
    assert.equal(typeof refFn, "function");
    if (typeof refFn === "function") {
      const cleanup: unknown = Reflect.apply(refFn, undefined, ["el"]);
      assert.equal(libRef.current, "el");
      assert.equal(typeof cleanup, "function");
      if (typeof cleanup === "function") {
        Reflect.apply(cleanup, undefined, []);
      }
      assert.equal(childCleanup, 1);
    }
  });
});
