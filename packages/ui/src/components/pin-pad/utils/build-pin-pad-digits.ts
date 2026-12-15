const STANDARD_DIGITS: readonly string[] = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];

export function buildPinPadDigits(scrambled: boolean, seed?: number): readonly string[] {
  if (!scrambled) {
    return STANDARD_DIGITS;
  }

  const digits = [...STANDARD_DIGITS];
  let state = Math.abs(Math.floor(seed ?? 37)) + 1;

  for (let index = digits.length - 1; index > 0; index -= 1) {
    state = (state * 48_271) % 2_147_483_647;
    const swapIndex = state % (index + 1);
    const current = digits[index];
    const target = digits[swapIndex];
    if (current !== undefined && target !== undefined) {
      digits[index] = target;
      digits[swapIndex] = current;
    }
  }

  const unchanged = digits.every((digit, index) => digit === STANDARD_DIGITS[index]);
  if (unchanged) {
    const first = digits[0];
    const last = digits.at(-1);
    if (first !== undefined && last !== undefined) {
      digits[0] = last;
      digits[digits.length - 1] = first;
    }
  }

  return digits;
}
