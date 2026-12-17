import type { SemanticTone } from "@voloux/ui/tokens";

export function deriveAvatarTone(name: string): SemanticTone {
  const avatarTones: readonly SemanticTone[] = [
    "brand",
    "secondary",
    "accent",
    "success",
    "info",
    "warning",
  ];
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return "neutral";
  }
  let hash = 0;
  for (let i = 0; i < trimmed.length; i += 1) {
    hash = (hash * 31 + trimmed.charCodeAt(i)) % 997;
  }
  return avatarTones[hash % avatarTones.length] ?? "brand";
}
