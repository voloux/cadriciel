export function formatSidebarBadge(badge: number | string | undefined): string | null {
  if (badge === undefined) {
    return null;
  }
  if (typeof badge === "number") {
    if (badge <= 0) {
      return null;
    }
    return String(badge);
  }
  return badge.length > 0 ? badge : null;
}
