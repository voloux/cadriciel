import type { SegmentRovingKey } from "../types/segment_roving_key.js";

export function isSegmentRovingKey(key: string): key is SegmentRovingKey {
  return (
    key === "ArrowRight" ||
    key === "ArrowLeft" ||
    key === "ArrowDown" ||
    key === "ArrowUp" ||
    key === "Home" ||
    key === "End"
  );
}
