import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { StreamingBufferController, StreamingBufferModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  StreamingMessage,
  StreamingMessageController,
  StreamingMessageModel,
  StreamingMessageStyleResolver,
} from "../../../../dist/components/streaming-message/index.js";

await describe("StreamingMessage", async () => {
  await it("renders streaming cursor while active and reveals post-stream actions when complete", () => {
    const clickedCitations: string[] = [];
    const feedbacks: string[] = [];
    let regenCount = 0;

    const activeView = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "dark" },
        createElement(StreamingMessage, {
          content: "Synthesizing architecture...",
          streaming: true,
          reasoning: "Checked token scale and surface recipes.",
          toolCalls: [{ id: "t1", name: "search_docs", status: "running" }],
          testId: "stream-active",
        }),
      ),
    );

    try {
      assert.ok(
        activeView.getByTestId("stream-active-content").textContent.includes("Synthesizing"),
      );
      assert.equal(
        activeView.container.querySelector('[data-testid="stream-active-actions"]'),
        null,
      );
      assert.ok(
        activeView.getByTestId("stream-active-tool-t1").textContent.includes("search_docs"),
      );
    } finally {
      activeView.unmount();
    }

    const doneView = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(StreamingMessage, {
          content: "Final answer with citations.",
          reasoning: "Step 1: Verify types.",
          streaming: false,
          citations: [{ id: "c1", label: "[1]", title: "Voloux Spec" }],
          onCitationClick: (citation) => {
            clickedCitations.push(citation.id);
          },
          onRegenerate: () => {
            regenCount += 1;
          },
          onFeedback: (fb) => {
            feedbacks.push(fb);
          },
          testId: "stream-done",
        }),
      ),
    );

    try {
      const toggle = doneView.getByTestId("stream-done-reasoning-toggle");
      assert.equal(toggle.getAttribute("aria-expanded"), "false");
      act(() => {
        toggle.click();
      });
      assert.equal(toggle.getAttribute("aria-expanded"), "true");
      assert.ok(doneView.getByTestId("stream-done-reasoning-body").textContent.includes("Step 1"));

      act(() => {
        doneView.getByTestId("stream-done-citation-c1").click();
        doneView.getByTestId("stream-done-regenerate").click();
        doneView.getByTestId("stream-done-feedback-positive").click();
      });

      assert.deepEqual(clickedCitations, ["c1"]);
      assert.equal(regenCount, 1);
      assert.deepEqual(feedbacks, ["positive"]);

      const handledCitation = doneView.getByTestId("stream-done-citation-c1");
      assert.equal(handledCitation.getAttribute("aria-label"), "[1] Voloux Spec");
      assert.equal(handledCitation.tagName, "BUTTON");
    } finally {
      doneView.unmount();
    }
  });

  await it("renders a citation with a url and no click handler as a link to its source", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(StreamingMessage, {
          content: "Answer.",
          citations: [
            { id: "c1", label: "[1]", url: "https://example.com/spec" },
            { id: "c2", label: "[2]" },
          ],
          testId: "stream-links",
        }),
      ),
    );

    try {
      const linked = view.getByTestId("stream-links-citation-c1");
      assert.equal(linked.tagName, "A");
      assert.equal(linked.getAttribute("href"), "https://example.com/spec");
      assert.equal(linked.getAttribute("target"), "_blank");
      assert.equal(linked.getAttribute("rel"), "noopener noreferrer");
      assert.equal(linked.getAttribute("aria-label"), null);

      assert.equal(view.getByTestId("stream-links-citation-c2").tagName, "BUTTON");
    } finally {
      view.unmount();
    }
  });

  await it("supports SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(StreamingMessage, { content: "SSR streamed output" }),
      ),
    );
    assert.ok(html.includes("SSR streamed output"));
  });

  await it("extends StreamingBufferModel and StreamingBufferController", () => {
    const model = new StreamingMessageModel({
      content: "Hello world",
      streaming: false,
      defaultReasoningExpanded: false,
      flushSize: 16,
      reducedMotion: false,
    });
    const controller = new StreamingMessageController(model);
    assert.ok(model instanceof StreamingBufferModel);
    assert.ok(controller instanceof StreamingBufferController);
    assert.equal(controller.getState().committed, "Hello world");
    controller.toggleReasoning();
    assert.equal(controller.getState().reasoningExpanded, true);
    controller.submitFeedback("positive");
    assert.equal(controller.getState().selectedFeedback, "positive");
    assert.equal(typeof StreamingMessageStyleResolver.resolve, "function");
  });
});
