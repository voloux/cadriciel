/** Turns a text such as "Loading..." into a name, which has no use for the dots. */
export function trimEllipsis(message: string): string {
  return message.replace(/\s*(?:\.{3}|…)$/u, "");
}
