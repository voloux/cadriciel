import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  CommentItemController,
  CommentItemModel,
  CommentThread,
  CommentThreadController,
  CommentThreadModel,
} from "../../../../dist/components/comment-thread/index.js";

function setInputValue(element: HTMLElement, nextValue: string): void {
  if (!(element instanceof HTMLInputElement)) {
    throw new TypeError("Expected HTMLInputElement");
  }
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(element, nextValue);
  const propsKey = Object.keys(element).find((key) => key.startsWith("__reactProps$"));
  if (propsKey === undefined) {
    throw new Error("React props not found on element");
  }
  const reactProps: unknown = Reflect.get(element, propsKey);
  if (typeof reactProps === "object" && reactProps !== null && "onChange" in reactProps) {
    const handler: unknown = Reflect.get(reactProps, "onChange");
    if (typeof handler === "function") {
      act(() => {
        Reflect.apply(handler, undefined, [{ target: element, currentTarget: element }]);
      });
    }
  }
}

function renderEmpty(emptyText?: string): string {
  return DomTestController.renderSsr(
    createElement(
      VolouxProvider,
      { locale: "de", messages: { noItems: "Keine Kommentare" } },
      createElement(CommentThread, { comments: [], emptyText }),
    ),
  );
}

await describe("CommentThread", async () => {
  await it("supports collapsible vertical rail with hidden reply count, resolve toggle, and inline reply composer", () => {
    const resolvedEvents: Array<{ readonly id: string; readonly resolved: boolean }> = [];
    const replyEvents: Array<{ readonly parentId: string; readonly body: string }> = [];

    const view = DomTestController.renderWeb(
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

      // Opening the composer focuses its input; posting returns focus to the toggle.
      const replyInput = view.getByTestId("comments-reply-input-c1");
      assert.equal(view.container.ownerDocument.activeElement, replyInput);
      setInputValue(replyInput, "Sounds good");
      act(() => {
        view.getByTestId("comments-reply-submit-c1").click();
      });
      assert.deepEqual(replyEvents, [{ parentId: "c1", body: "Sounds good" }]);
      assert.equal(
        view.container.querySelector('[data-testid="comments-reply-composer-c1"]'),
        null,
      );
      assert.equal(
        view.container.ownerDocument.activeElement,
        view.getByTestId("comments-reply-toggle-c1"),
      );
    } finally {
      view.unmount();
    }
  });

  await it("starts the reply button below the text when no reactions stand before it", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CommentThread, {
          comments: [
            { id: "plain", author: "Ada", body: "Hello", timestamp: "now" },
            {
              id: "liked",
              author: "Bo",
              body: "Hi",
              timestamp: "now",
              reactions: [{ emoji: "👍", count: 1 }],
            },
          ],
          onReply: () => {},
          testId: "thread",
        }),
      ),
    );
    try {
      const plain = view.getByTestId("thread-reply-toggle-plain").style;
      assert.equal(plain.marginInlineStart, `-${plain.paddingInline}`);
      assert.equal(view.getByTestId("thread-reply-toggle-liked").style.marginInlineStart, "");
    } finally {
      view.unmount();
    }
  });

  await it("manages collapse and reply draft state through CommentThreadModel and CommentItemController", () => {
    const threadModel = new CommentThreadModel({ defaultCollapsedIds: ["c1"] });
    const threadController = new CommentThreadController(threadModel);
    assert.equal(threadController.isCollapsed("c1"), true);
    threadController.toggleCollapse("c1");
    assert.equal(threadController.isCollapsed("c1"), false);

    const itemModel = new CommentItemModel();
    const itemController = new CommentItemController(itemModel);
    const posted: Array<{ readonly parentId: string; readonly body: string }> = [];
    itemController.toggleReplyOpen();
    itemController.setReplyDraft("  Looks great  ");
    assert.equal(itemController.canSubmitReply(), true);
    assert.equal(
      itemController.submitReply(
        "c1",
        (parentId, body) => {
          posted.push({ parentId, body });
        },
        null,
      ),
      true,
    );
    assert.deepEqual(posted, [{ parentId: "c1", body: "Looks great" }]);
    assert.equal(itemModel.getState().replyOpen, false);
    assert.equal(itemModel.getState().replyDraft, "");
  });

  await it("says so in the application's language when there are no comments", () => {
    assert.ok(renderEmpty().includes("Keine Kommentare"));
    assert.ok(!renderEmpty().includes("<ul"));
    assert.ok(renderEmpty("Be the first to comment").includes("Be the first to comment"));
  });

  await it("supports SSR rendering", () => {
    const html = DomTestController.renderSsr(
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
