export function countUtf8Bytes(value: string): number {
  let total = 0;
  for (const char of value) {
    const codePoint = char.codePointAt(0) ?? 0;
    if (codePoint <= 127) {
      total += 1;
    } else if (codePoint <= 2047) {
      total += 2;
    } else if (codePoint <= 65_535) {
      total += 3;
    } else {
      total += 4;
    }
  }
  return total;
}
