import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  NativeFlowResolver,
  NativeScrollStyleResolver,
} from "../../../../dist/core/native-style/index.js";

await describe("NativeScrollStyleResolver", async () => {
  await it("finds the axis in which a box scrolls", () => {
    assert.equal(NativeScrollStyleResolver.resolveAxis({ overflow: "auto" }), "vertical");
    assert.equal(NativeScrollStyleResolver.resolveAxis({ overflowY: "scroll" }), "vertical");
    assert.equal(NativeScrollStyleResolver.resolveAxis({ overflowX: "auto" }), "horizontal");
    assert.equal(
      NativeScrollStyleResolver.resolveAxis({ overflow: "auto", overflowY: "hidden" }),
      "horizontal",
    );
    assert.equal(NativeScrollStyleResolver.resolveAxis({ overflow: "hidden" }), undefined);
    assert.equal(NativeScrollStyleResolver.resolveAxis({}), undefined);
  });

  await it("knows the columns whose items a browser would squash", () => {
    const column = { display: "flex", flexDirection: "column", overflowY: "auto" };
    assert.equal(NativeScrollStyleResolver.isScrollingColumn(column), true);
    for (const change of [
      { overflowY: "hidden" },
      { overflowY: undefined, overflowX: "auto" },
      { flexDirection: "row" },
      { flexDirection: undefined },
      { display: "block" },
    ]) {
      assert.equal(NativeScrollStyleResolver.isScrollingColumn({ ...column, ...change }), false);
    }
  });

  await it("leaves the size and the look to the frame, and the layout to the content", () => {
    const style = { overflow: "auto", maxHeight: 200, padding: 8, gap: 4, borderRadius: 6 };
    const viewStyle = { ...style, overflow: "scroll" };
    assert.deepEqual(NativeScrollStyleResolver.resolveFrame(style, viewStyle), {
      flexShrink: 1,
      maxHeight: 200,
      borderRadius: 6,
      overflow: "hidden",
    });
    assert.deepEqual(
      NativeScrollStyleResolver.resolveContent(
        viewStyle,
        "vertical",
        NativeFlowResolver.resolve(style),
      ),
      { flexDirection: "column", padding: 8, gap: 4 },
    );
    assert.deepEqual(
      NativeScrollStyleResolver.resolveContent(
        {},
        "vertical",
        NativeFlowResolver.resolve({ height: 200 }),
      ),
      { flexDirection: "column", flexGrow: 1 },
    );
  });

  await it("keeps a scroll area from filling the screen where the content gives the size", () => {
    assert.deepEqual(NativeScrollStyleResolver.resolveGrowth(true), { flexGrow: 0 });
    assert.deepEqual(NativeScrollStyleResolver.resolveGrowth(false), {});
    assert.deepEqual(NativeScrollStyleResolver.resolveGrowth(true, { flexGrow: 1 }), {});
    assert.deepEqual(NativeScrollStyleResolver.resolveGrowth(true, { flex: 1 }), {});
  });

  await it("does not touch boxes that do not scroll", () => {
    const viewStyle = { padding: 8, overflow: "hidden" };
    assert.equal(NativeScrollStyleResolver.resolveFrame(viewStyle, viewStyle), viewStyle);
  });

  await it("hides the indicator along with the scrollbar", () => {
    assert.equal(NativeScrollStyleResolver.showsIndicator({ scrollbarWidth: "none" }), false);
    assert.equal(NativeScrollStyleResolver.showsIndicator({ scrollbarWidth: "thin" }), true);
    assert.equal(NativeScrollStyleResolver.showsIndicator({}), true);
  });
});
