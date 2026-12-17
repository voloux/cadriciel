import type { Brand } from "../types/brand.js";

export function createBrandedId<const TTag extends string>(
  tag: TTag,
  value: string,
): Brand<string, TTag> {
  const isBranded = (input: string): input is Brand<string, TTag> =>
    tag.trim().length > 0 && input.trim().length > 0;
  if (!isBranded(value)) {
    throw new TypeError("Branded identifier and tag must be non-empty strings.");
  }
  return value;
}
