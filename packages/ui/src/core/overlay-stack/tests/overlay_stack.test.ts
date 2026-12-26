import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { OverlayStackController } from "../../../../dist/core/overlay-stack/index.js";

await describe("@voloux/ui/core/overlay-stack", async () => {
  await it("tracks registration order, depth precedence, modal depth, and descendant event containment", () => {
    OverlayStackController.clearForTests();

    const modalNode = { id: "modal" };
    const popoverNode = { id: "popover" };
    const outsideNode = { id: "outside" };

    const modalId = OverlayStackController.register({
      depth: 1,
      parentId: null,
      isModal: true,
      outsidePressMode: "consume",
      containsNode: (node) => node === modalNode,
    });
    const popoverId = OverlayStackController.register({
      depth: 2,
      parentId: modalId,
      isModal: false,
      outsidePressMode: "pass-through",
      containsNode: (node) => node === popoverNode,
    });

    assert.equal(OverlayStackController.getActiveCount(), 2);
    assert.equal(OverlayStackController.isTopmost(popoverId), true);
    assert.equal(OverlayStackController.isTopmost(modalId), false);
    assert.equal(OverlayStackController.getTopmostDepth(), 2);
    assert.equal(OverlayStackController.getTopmostModalDepth(), 1);

    assert.equal(
      OverlayStackController.isEventInsideOverlayOrDescendants(modalId, [popoverNode]),
      true,
    );
    assert.equal(
      OverlayStackController.isEventInsideOverlayOrDescendants(modalId, [outsideNode]),
      false,
    );

    assert.equal(OverlayStackController.isEventInsideOverlayAbove(modalId, [popoverNode]), true);
    assert.equal(OverlayStackController.isEventInsideOverlayAbove(modalId, [modalNode]), false);
    assert.equal(OverlayStackController.isEventInsideOverlayAbove(popoverId, [modalNode]), false);

    const escapeEvent = {};
    assert.equal(OverlayStackController.markEscapeHandled(escapeEvent), true);
    assert.equal(OverlayStackController.markEscapeHandled(escapeEvent), false);

    const outsideEvent = {};
    assert.equal(OverlayStackController.markOutsideHandled(outsideEvent), true);
    assert.equal(OverlayStackController.markOutsideHandled(outsideEvent), false);

    OverlayStackController.unregister(popoverId);
    assert.equal(OverlayStackController.isTopmost(modalId), true);

    OverlayStackController.clearForTests();
    assert.equal(OverlayStackController.getActiveCount(), 0);
  });
});
