import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { ChatThread } from "../../../../dist/components/chat-thread/index.js";

await describe("ChatThread", async () => {
  await it("renders grouped bubbles, date dividers, receipts, typing indicator, reply, and jump pill", () => {
    const repliedIds: string[] = [];
    let jumped = 0;

    const view = renderWeb(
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

  await it("supports SSR rendering", () => {
    const html = renderSsr(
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
});
