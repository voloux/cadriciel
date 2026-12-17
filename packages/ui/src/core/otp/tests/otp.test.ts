import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { OtpController } from "../../../../dist/core/otp/index.js";

await describe("@voloux/ui/core/otp", async () => {
  await it("handles paste sanitization, completion status, and trailing backspace", () => {
    const otp = new OtpController({ length: 6 });
    otp.paste("12-34 56");
    assert.equal(otp.getValue(), "123456");
    assert.equal(otp.isComplete(), true);

    otp.backspace(5);
    assert.equal(otp.getValue(), "12345");
    otp.backspace(5);
    assert.equal(otp.getValue(), "1234");
  });

  await it("replaces filled cells in place and preserves sparse empty slots across deletion and re-hydration", () => {
    const otpReplace = new OtpController({ length: 6, initialValue: "123456" });
    const replaced = otpReplace.setCell(1, "29");
    assert.equal(replaced.value, "193456");
    assert.equal(replaced.activeIndex, 2);
    assert.deepEqual(otpReplace.getCells(), ["1", "9", "3", "4", "5", "6"]);

    const midDeleted = otpReplace.backspace(2);
    assert.equal(midDeleted.value, "19 456");
    assert.equal(midDeleted.activeIndex, 2);
    assert.deepEqual(otpReplace.getCells(), ["1", "9", "", "4", "5", "6"]);
    assert.equal(otpReplace.isComplete(), false);

    const rehydrated = new OtpController({ length: 6, initialValue: midDeleted.value });
    assert.deepEqual(rehydrated.getCells(), ["1", "9", "", "4", "5", "6"]);
    assert.equal(rehydrated.getValue(), "19 456");
    const refilled = rehydrated.setCell(2, "7");
    assert.equal(refilled.value, "197456");
    assert.equal(rehydrated.isComplete(), true);
  });
});
