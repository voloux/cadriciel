import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { StreamingMessage } from "../../../../dist/components/streaming-message/index.js";

await describe("StreamingMessage", async () => {
  await it("renders streaming cursor while active and reveals post-stream actions when complete", () => {
    const clickedCitations: string[] = [];
    const feedbacks: string[] = [];
    let regenCount = 0;

    const activeView = renderWeb(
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

    const doneView = renderWeb(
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
    } finally {
      doneView.unmount();
    }
  });

  await it("supports SSR rendering", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(StreamingMessage, { content: "SSR streamed output" }),
      ),
    );
    assert.ok(html.includes("SSR streamed output"));
  });
});
