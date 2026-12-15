import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { CommentThread } from "../../../../dist/components/comment-thread/index.js";

await describe("CommentThread", async () => {
  await it("supports collapsible vertical rail with hidden reply count, resolve toggle, and inline reply composer", () => {
    const resolvedEvents: Array<{ readonly id: string; readonly resolved: boolean }> = [];
    const replyEvents: Array<{ readonly parentId: string; readonly body: string }> = [];

    const view = renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(CommentThread, {
          comments: [
            {
              id: "c1",
              author: "Maya",
              body: "Should we fold unchanged diff regions by default?",
              timestamp: "2m ago",
              resolved: false,
              reactions: [{ emoji: "👍", count: 2, reacted: true }],
              replies: [
                {
                  id: "c2",
                  author: "Liam",
                  body: "Yes, 3 lines of context is ideal.",
                  timestamp: "1m ago",
                  replies: [{ id: "c3", author: "Noah", body: "Agreed.", timestamp: "just now" }],
                },
              ],
            },
          ],
          onToggleResolve: (id, resolved) => {
            resolvedEvents.push({ id, resolved });
          },
          onReply: (parentId, body) => {
            replyEvents.push({ parentId, body });
          },
          testId: "comments",
        }),
      ),
    );

    try {
      assert.ok(view.getByTestId("comments-item-c2").textContent.includes("3 lines of context"));

      act(() => {
        view.getByTestId("comments-rail-c1").click();
      });

      assert.ok(
        view.getByTestId("comments-hidden-replies-c1").textContent.includes("+2 hidden replies"),
      );
      assert.equal(view.container.querySelector('[data-testid="comments-item-c2"]'), null);

      act(() => {
        view.getByTestId("comments-resolve-c1").click();
        view.getByTestId("comments-reply-toggle-c1").click();
      });

      assert.deepEqual(resolvedEvents, [{ id: "c1", resolved: true }]);
      assert.ok(view.getByTestId("comments-reply-composer-c1").textContent.includes("Post"));
      assert.equal(replyEvents.length, 0);
    } finally {
      view.unmount();
    }
  });

  await it("supports SSR rendering", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "dark" },
        createElement(CommentThread, {
          comments: [{ id: "c1", author: "Ada", body: "SSR comment body", timestamp: "now" }],
        }),
      ),
    );
    assert.ok(html.includes("SSR comment body"));
  });
});
