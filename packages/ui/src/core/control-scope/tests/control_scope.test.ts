import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { ControlScopeContext, useControlRegistration } from "../../../../dist/core/index.js";

import type { ReactElement } from "react";

import type { ControlScope } from "../../../../dist/core/index.js";

function useControl(props: { readonly isControl?: boolean }): null {
  useControlRegistration(props.isControl);
  return null;
}

/** A scope that tells how many controls it has at the moment. */
function createScope(): { readonly scope: ControlScope; readonly read: () => number } {
  let count = 0;
  return {
    scope: {
      addControl: () => {
        count += 1;
        return () => {
          count -= 1;
        };
      },
    },
    read: () => count,
  };
}

await describe("core/control-scope", async () => {
  await it("counts a control for as long as it is drawn, in the closest scope only", () => {
    const outer = createScope();
    const inner = createScope();
    const draw = (hasInner: boolean, isControl: boolean): ReactElement =>
      createElement(
        ControlScopeContext,
        { value: outer.scope },
        createElement(useControl, { key: "outer", isControl }),
        hasInner
          ? createElement(
              ControlScopeContext,
              { key: "inner", value: inner.scope },
              createElement(useControl, { key: "first" }),
              createElement(useControl, { key: "second" }),
            )
          : null,
      );
    const counts = (): readonly number[] => [outer.read(), inner.read()];

    const tree = DomTestController.renderWeb(draw(true, true));
    assert.deepEqual(counts(), [1, 2]);
    tree.rerender(draw(true, false));
    assert.deepEqual(counts(), [0, 2]);
    tree.rerender(draw(false, true));
    assert.deepEqual(counts(), [1, 0]);
    tree.unmount();
    assert.deepEqual(counts(), [0, 0]);
  });

  await it("works without a scope and on a server", () => {
    assert.equal(DomTestController.renderSsr(createElement(useControl)), "");
  });
});
