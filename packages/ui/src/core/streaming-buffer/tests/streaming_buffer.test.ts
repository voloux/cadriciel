import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { StreamingBufferController } from "../../../../dist/core/streaming-buffer/index.js";

await describe("@voloux/ui/core/streaming-buffer", async () => {
  await it("flushes incremental chunks, flushes remaining content, and never splits surrogate pairs", () => {
    const stream = new StreamingBufferController({ defaultFlushSize: 5 });
    stream.append("Hello world");
    assert.equal(stream.flush(), "Hello");
    assert.equal(stream.flushAll(), "Hello world");

    const emoji = new StreamingBufferController({ defaultFlushSize: 3 });
    emoji.append("ab\u{1F600}cd");
    assert.equal(emoji.flush(), "ab\u{1F600}");
    assert.equal(emoji.flush(), "ab\u{1F600}cd");
  });
});
