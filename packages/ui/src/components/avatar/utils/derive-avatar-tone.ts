import type { SemanticTone } from "@voloux/ui/tokens";

const AVATAR_TONES: readonly SemanticTone[] = [
  "brand",
  "secondary",
  "accent",
  "success",
  "info",
  "warning",
];

export function deriveAvatarTone(name: string): SemanticTone {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return "neutral";
  }
  let hash = 0;
  for (let i = 0; i < trimmed.length; i += 1) {
    hash = (hash * 31 + trimmed.charCodeAt(i)) % 997;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length] ?? "brand";
}
