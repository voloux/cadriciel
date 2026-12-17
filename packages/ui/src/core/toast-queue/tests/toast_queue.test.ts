import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ToastQueueController } from "../../../../dist/core/toast-queue/index.js";

await describe("@voloux/ui/core/toast-queue", async () => {
  await it("enforces maxVisible, pause/resume timers, and promise tracking", async () => {
    const toasts = new ToastQueueController({ maxVisible: 3, defaultDurationMs: 3000 });
    toasts.enqueue({ title: "One" });
    toasts.enqueue({ title: "Two" });
    toasts.enqueue({ title: "Three" });
    toasts.enqueue({ title: "Four" });
    assert.equal(toasts.getVisibleToasts().length, 3);

    toasts.pause();
    toasts.advanceTime(5000);
    assert.equal(toasts.getVisibleToasts().length, 3);

    toasts.resume();
    await toasts.trackPromise(Promise.resolve("ok"), {
      loading: "Saving",
      success: "Saved",
      error: "Failed",
    });
    assert.equal(toasts.getVisibleToasts()[0]?.tone, "success");
  });

  await it("preserves loading and custom durations across text-only morphs while resetting timer on tone change", () => {
    const toasts = new ToastQueueController({ defaultDurationMs: 3000 });
    const loading = toasts.enqueue({ title: "Uploading 1/3", tone: "loading" });
    toasts.morph(loading.id, { title: "Uploading 2/3" });
    toasts.advanceTime(10_000);
    assert.equal(toasts.getVisibleToasts()[0]?.title, "Uploading 2/3");

    toasts.morph(loading.id, { title: "Uploaded", tone: "success" });
    toasts.advanceTime(3000);
    assert.equal(toasts.getVisibleToasts().length, 0);

    const custom = toasts.enqueue({ title: "Copied", durationMs: 10_000 });
    toasts.morph(custom.id, { description: "Link copied" });
    assert.equal(toasts.getVisibleToasts()[0]?.durationMs, 10_000);
  });
});
