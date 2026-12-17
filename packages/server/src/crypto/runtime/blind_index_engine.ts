import { createHmac } from "node:crypto";

export class BlindIndexEngine {
  static compute(key: Uint8Array, value: string): string {
    const normalized = value.trim().toLowerCase();
    return createHmac("sha256", key).update(normalized, "utf8").digest("hex");
  }
}
