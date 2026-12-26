/** Whether one character was typed or deleted in front of others. */
export function isEditInside(previous: string, text: string): boolean {
  if (text.startsWith(previous) || previous.startsWith(text)) {
    return false;
  }
  const [longer, shorter] = text.length > previous.length ? [text, previous] : [previous, text];
  let index = 0;
  while (longer[index] === shorter[index]) {
    index += 1;
  }
  return longer.slice(index + 1) === shorter.slice(index);
}
