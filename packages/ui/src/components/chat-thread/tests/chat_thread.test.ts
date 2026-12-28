import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  ChatThread,
  ChatThreadController,
  ChatThreadModel,
  ChatThreadStyleResolver,
} from "../../../../dist/components/chat-thread/index.js";

await describe("ChatThread", async () => {
  await it("renders grouped bubbles, date dividers, receipts, typing indicator, reply, and jump pill", () => {
    const repliedIds: string[] = [];
    let jumped = 0;

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(ChatThread, {
          currentUserId: "me",
          messages: [
            {
              id: "m1",
              senderId: "alice",
              senderName: "Alice",
              body: "First message",
              timestamp: "09:00",
              dateLabel: "Today",
            },
            {
              id: "m2",
              senderId: "alice",
              senderName: "Alice",
              body: "Follow-up message",
              timestamp: "09:01",
              dateLabel: "Today",
            },
            {
              id: "m3",
              senderId: "me",
              senderName: "Me",
              body: "Got it!",
              timestamp: "09:02",
              dateLabel: "Today",
              status: "read",
            },
          ],
          typingUsers: ["Alice"],
          unreadCount: 3,
          onReply: (message) => {
            repliedIds.push(message.id);
          },
          onJumpToLatest: () => {
            jumped += 1;
          },
          testId: "thread",
        }),
      ),
    );

    try {
      assert.ok(view.getByTestId("thread-date-m1").textContent.includes("Today"));
      assert.equal(view.container.querySelector('[data-testid="thread-date-m2"]'), null);
      assert.ok(view.getByTestId("thread-receipt-m3").textContent.includes("Read"));
      assert.ok(view.getByTestId("thread-typing").textContent.includes("Alice is typing"));
      assert.ok(view.getByTestId("thread-jump-latest").textContent.includes("3"));

      act(() => {
        view.getByTestId("thread-reply-m1").click();
        view.getByTestId("thread-jump-latest").click();
      });

      assert.deepEqual(repliedIds, ["m1"]);
      assert.equal(jumped, 1);
    } finally {
      view.unmount();
    }
  });

  await it("reveals the swipe-to-reply hint on the edge the bubble moves away from in LTR and RTL", () => {
    for (const direction of ["ltr", "rtl"] as const) {
      const view = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated", layout: { direction } }, scheme: "light" },
          createElement(ChatThread, {
            messages: [
              { id: "m1", senderId: "bo", senderName: "Bo", body: "Hi", timestamp: "09:00" },
            ],
            onReply: () => undefined,
            testId: "swipe",
          }),
        ),
      );

      try {
        const bubble = view.getByTestId("swipe-bubble-m1");
        const deltaX = direction === "rtl" ? -40 : 40;
        act(() => {
          bubble.dispatchEvent(
            new MouseEvent("pointerdown", { bubbles: true, clientX: 100, clientY: 100 }),
          );
        });
        act(() => {
          bubble.dispatchEvent(
            new MouseEvent("pointermove", { bubbles: true, clientX: 100 + deltaX, clientY: 100 }),
          );
        });

        const reveal = bubble.parentElement?.querySelector('[aria-hidden="true"]');
        const revealStyle = reveal?.getAttribute("style") ?? "";
        assert.ok(
          revealStyle.includes("inset-inline-start: -26px"),
          `${direction}: ${revealStyle}`,
        );
        assert.equal(revealStyle.includes("inset-inline-end"), false);
      } finally {
        view.unmount();
      }
    }
  });

  await it("supports SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "dark" },
        createElement(ChatThread, {
          messages: [
            { id: "m1", senderId: "u1", senderName: "Ada", body: "Hello SSR", timestamp: "10:00" },
          ],
        }),
      ),
    );
    assert.ok(html.includes("Hello SSR"));
  });

  await it("tracks typing text and hover state via ChatThreadModel and ChatThreadController", () => {
    const model = new ChatThreadModel({
      messageCount: 2,
      typingUsers: ["Alice", "Bob"],
      unreadCount: 4,
      reducedMotion: false,
    });
    const controller = new ChatThreadController(model);
    assert.equal(controller.getState().typingText, "Alice and Bob are typing");
    controller.setHoveredMessageId("m1");
    assert.equal(controller.getState().hoveredMessageId, "m1");
    controller.clearHoveredMessageIdIf("m1");
    assert.equal(controller.getState().hoveredMessageId, null);
    assert.equal(typeof ChatThreadStyleResolver.resolve, "function");
  });

  await it("keeps message actions between the bubble and the middle of the thread", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(ChatThread, {
          currentUserId: "me",
          messages: [
            { id: "m1", senderId: "bo", senderName: "Bo", body: "Hi", timestamp: "09:00" },
            { id: "m2", senderId: "me", senderName: "Me", body: "Hello", timestamp: "09:01" },
          ],
          onReply: () => undefined,
          testId: "thread",
        }),
      ),
    );
    try {
      const directions = ["m1", "m2"].map(
        (id) => view.getByTestId(`thread-reply-${id}`).parentElement?.style.flexDirection,
      );
      assert.deepEqual(directions, ["row", "row-reverse"]);
    } finally {
      view.unmount();
    }
  });
});
