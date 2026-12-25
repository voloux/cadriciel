import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  FloatingPositionController,
  GesturePhysicsController,
  ViewportWindowController,
} from "../../../../dist/core/geometry/index.js";

/** Where a list of 200px with rows of 40px scrolls to for the row at `index`. */
function reveal(index: number, scrollTop: number): number {
  return ViewportWindowController.resolveRevealOffset({
    index,
    itemHeight: 40,
    viewportHeight: 200,
    scrollTop,
  });
}

await describe("@voloux/ui/core/geometry", async () => {
  await it("computes floating position with flip, shift, arrow offset, and space-preserving guards", () => {
    const pos = FloatingPositionController.computeFloatingPosition({
      anchor: { x: 10, y: 760, width: 80, height: 32 },
      floating: { width: 200, height: 100 },
      viewport: { width: 1000, height: 800 },
      placement: "bottom-start",
      offset: 8,
      padding: 8,
    });
    assert.equal(pos.flipped, true);
    assert.equal(pos.placement, "top-start");
    assert.ok(pos.arrowX !== null && pos.arrowX >= 8);

    const noVerticalFlip = FloatingPositionController.computeFloatingPosition({
      anchor: { x: 100, y: 120, width: 80, height: 40 },
      floating: { width: 200, height: 300 },
      viewport: { width: 1000, height: 400 },
      placement: "bottom",
      offset: 8,
      padding: 8,
    });
    assert.equal(noVerticalFlip.flipped, false);
    assert.equal(noVerticalFlip.placement, "bottom");

    const noHorizontalFlip = FloatingPositionController.computeFloatingPosition({
      anchor: { x: 120, y: 100, width: 40, height: 40 },
      floating: { width: 320, height: 80 },
      viewport: { width: 400, height: 400 },
      placement: "right",
      offset: 8,
      padding: 8,
    });
    assert.equal(noHorizontalFlip.flipped, false);
    assert.equal(noHorizontalFlip.placement, "right");

    const horizontalFlip = FloatingPositionController.computeFloatingPosition({
      anchor: { x: 300, y: 100, width: 40, height: 40 },
      floating: { width: 200, height: 80 },
      viewport: { width: 400, height: 400 },
      placement: "right",
      offset: 8,
      padding: 8,
    });
    assert.equal(horizontalFlip.flipped, true);
    assert.equal(horizontalFlip.placement, "left");
  });

  await it("goes above or below when neither side of the anchor has room", () => {
    const beside = {
      anchor: { x: 24, y: 80, width: 120, height: 40 },
      floating: { width: 330, height: 150 },
      viewport: { width: 360, height: 640 },
      placement: "right",
      crossAxisFlip: true,
    } as const;
    const phone = FloatingPositionController.computeFloatingPosition(beside);
    assert.equal(phone.side, "bottom");
    assert.equal(phone.y, 128);

    const wide = { ...beside, viewport: { width: 900, height: 640 } };
    assert.equal(FloatingPositionController.computeFloatingPosition(wide).side, "right");

    const kept = { ...beside, crossAxisFlip: false };
    assert.equal(FloatingPositionController.computeFloatingPosition(kept).side, "right");
  });

  await it("resolves logical directions, safe triangles, rubber-band damping, detents, and swipe commits", () => {
    assert.equal(GesturePhysicsController.resolveLogicalDirection("start", "ltr"), "left");
    assert.equal(GesturePhysicsController.resolveLogicalDirection("end", "ltr"), "right");
    assert.equal(GesturePhysicsController.resolveLogicalDirection("start", "rtl"), "right");
    assert.equal(GesturePhysicsController.resolveLogicalDirection("end", "rtl"), "left");

    assert.equal(
      GesturePhysicsController.isPointInSafeTriangle(
        { x: 5, y: 5 },
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 5, y: 10 },
      ),
      true,
    );
    assert.equal(
      GesturePhysicsController.isPointInSafeTriangle(
        { x: 20, y: 20 },
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 5, y: 10 },
      ),
      false,
    );

    assert.ok(GesturePhysicsController.projectSnapVelocity({ position: 0, velocity: 1000 }) > 0);
    const damped = GesturePhysicsController.computeRubberBandOffset({
      overscrollDistance: 100,
      dimension: 400,
    });
    assert.ok(damped > 0 && damped < 100);
    assert.equal(
      GesturePhysicsController.resolveDetentIndex({
        detents: [0, 300, 600],
        position: 260,
        velocity: 800,
      }),
      2,
    );

    assert.deepEqual(GesturePhysicsController.resolveSwipeCommit({ offset: -90, velocity: -200 }), {
      committed: true,
      direction: "negative",
    });
    assert.deepEqual(GesturePhysicsController.resolveSwipeCommit({ offset: 120, velocity: -900 }), {
      committed: false,
      direction: "none",
    });
    assert.deepEqual(GesturePhysicsController.resolveSwipeCommit({ offset: 20, velocity: 900 }), {
      committed: true,
      direction: "positive",
    });
    assert.deepEqual(GesturePhysicsController.resolveSwipeCommit({ offset: 120, velocity: -100 }), {
      committed: true,
      direction: "positive",
    });
  });

  await it("computes pinch scale, axis lock, grid/point snapping, and edge autoscroll", () => {
    const pinch = GesturePhysicsController.computePinchScale({
      pointerA: { x: 0, y: 100 },
      pointerB: { x: 200, y: 100 },
      initialDistance: 100,
      initialScale: 1,
      minScale: 0.5,
      maxScale: 3,
      initialMidpoint: { x: 100, y: 100 },
      initialOffset: { x: 0, y: 0 },
    });
    assert.equal(pinch.distance, 200);
    assert.deepEqual(pinch.midpoint, { x: 100, y: 100 });
    assert.equal(pinch.scaleRatio, 2);
    assert.equal(pinch.scale, 2);
    assert.equal(pinch.offsetX, -100);
    assert.equal(pinch.offsetY, -100);

    const clampedPinch = GesturePhysicsController.computePinchScale({
      pointerA: { x: 0, y: 0 },
      pointerB: { x: 1000, y: 0 },
      initialDistance: 100,
      maxScale: 3,
    });
    assert.equal(clampedPinch.scale, 3);

    assert.equal(
      GesturePhysicsController.resolveAxisLock({ dx: 3, dy: 2, activationDistancePx: 6 }),
      "none",
    );
    assert.equal(
      GesturePhysicsController.resolveAxisLock({ dx: 8, dy: 2, activationDistancePx: 6 }),
      "horizontal",
    );
    assert.equal(
      GesturePhysicsController.resolveAxisLock({ dx: 2, dy: 10, activationDistancePx: 6 }),
      "vertical",
    );
    assert.equal(
      GesturePhysicsController.resolveAxisLock({
        dx: 1,
        dy: 20,
        activationDistancePx: 6,
        currentLock: "horizontal",
      }),
      "horizontal",
    );

    assert.deepEqual(
      GesturePhysicsController.snapToGrid({
        value: 97,
        snapToGridPx: 10,
        snapPoints: [50, 100, 150],
        tolerancePx: 5,
      }),
      { value: 100, snapped: true, snapTarget: 100 },
    );
    assert.deepEqual(GesturePhysicsController.snapToGrid({ value: 27, snapToGridPx: 8 }), {
      value: 24,
      snapped: true,
      snapTarget: 24,
    });
    assert.deepEqual(GesturePhysicsController.snapToGrid({ value: 27, snapToGridPx: 0 }), {
      value: 27,
      snapped: false,
      snapTarget: null,
    });

    assert.equal(
      GesturePhysicsController.computeEdgeAutoscroll({
        pointerPos: 250,
        containerStart: 0,
        containerEnd: 500,
        edgePx: 50,
      }),
      0,
    );
    assert.equal(
      GesturePhysicsController.computeEdgeAutoscroll({
        pointerPos: 0,
        containerStart: 0,
        containerEnd: 500,
        edgePx: 50,
        maxSpeedPxPerFrame: 20,
      }),
      -20,
    );
    assert.equal(
      GesturePhysicsController.computeEdgeAutoscroll({
        pointerPos: 475,
        containerStart: 0,
        containerEnd: 500,
        edgePx: 50,
        maxSpeedPxPerFrame: 20,
      }),
      5,
    );
  });

  await it("computes virtual windows, clamped tail scroll windows, and pagination windows", () => {
    const win = ViewportWindowController.createVirtualWindow({
      totalCount: 1000,
      itemHeight: 40,
      viewportHeight: 200,
      scrollTop: 400,
      overscan: 2,
    });
    assert.equal(win.startIndex, 8);
    assert.equal(win.totalHeight, 40_000);

    const tail = ViewportWindowController.createVirtualWindow({
      totalCount: 10,
      itemHeight: 40,
      viewportHeight: 200,
      scrollTop: 400,
      overscan: 0,
    });
    assert.equal(tail.startIndex, 5);
    assert.equal(tail.endIndex, 9);
    assert.equal(tail.items.length, 5);

    const pages = ViewportWindowController.createPaginationWindow({
      currentPage: 10,
      totalPages: 20,
    });
    assert.ok(pages.includes("ellipsis"));
    assert.equal(pages[0], 1);
    assert.equal(pages.at(-1), 20);
  });

  await it("always renders the row in use, also when it is out of view", () => {
    const view = ViewportWindowController.createVirtualWindow({
      totalCount: 100,
      itemHeight: 40,
      viewportHeight: 80,
      scrollTop: 400,
      overscan: 0,
    });
    const shown = view.items.map((item) => item.index);
    const [first = 0] = shown;
    assert.deepEqual(ViewportWindowController.resolveRenderedIndices(view, first), shown);
    assert.deepEqual(ViewportWindowController.resolveRenderedIndices(view, -1), shown);
    assert.deepEqual(ViewportWindowController.resolveRenderedIndices(view, 2), [2, ...shown]);
    assert.deepEqual(ViewportWindowController.resolveRenderedIndices(view, 90), [...shown, 90]);
  });

  await it("scrolls as little as needed to show a whole row", () => {
    assert.equal(reveal(3, 0), 0, "in view already");
    assert.equal(reveal(5, 0), 40, "one row below the last visible one");
    assert.equal(reveal(10, 1000), 400, "above the visible rows");
    assert.equal(reveal(0, 25), 0, "cut off by the upper edge");

    const taller = ViewportWindowController.resolveRevealOffset({
      index: 4,
      itemHeight: 300,
      viewportHeight: 200,
      scrollTop: 0,
    });
    assert.equal(taller, 1200, "a row taller than the list shows its start");
  });
});
