import type { OtpController } from "../types/otp-controller.js";

export function createOtpController(options?: {
  readonly length?: number | undefined;
  readonly alphanumeric?: boolean | undefined;
  readonly initialValue?: string | undefined;
}): OtpController {
  const rawLength = options?.length ?? 6;
  const length = Math.max(4, Math.min(8, Math.floor(rawLength)));
  const alphanumeric = options?.alphanumeric ?? false;

  function sanitize(raw: string): string {
    if (alphanumeric) {
      return raw.replaceAll(/[^a-zA-Z0-9]/g, "").toUpperCase();
    }
    return raw.replaceAll(/\D/g, "");
  }

  const cells: string[] = Array.from({ length }, () => "");
  let activeIndex = 0;

  if (options?.initialValue !== undefined) {
    const rawInitial = options.initialValue;
    const sparsePattern = alphanumeric ? /^[a-zA-Z0-9 ]*$/ : /^[0-9 ]*$/;
    if (rawInitial.length <= length && sparsePattern.test(rawInitial)) {
      for (let i = 0; i < rawInitial.length; i += 1) {
        const ch = rawInitial[i];
        if (ch !== undefined && ch !== " ") {
          cells[i] = alphanumeric ? ch.toUpperCase() : ch;
        }
      }
      const firstEmpty = cells.indexOf("");
      activeIndex = firstEmpty === -1 ? length - 1 : firstEmpty;
    } else {
      const clean = sanitize(rawInitial);
      for (let i = 0; i < Math.min(length, clean.length); i += 1) {
        const ch = clean[i];
        if (ch !== undefined) {
          cells[i] = ch;
        }
      }
      activeIndex = Math.min(length - 1, clean.length);
    }
  }

  function getValue(): string {
    let lastFilled = -1;
    for (let i = cells.length - 1; i >= 0; i -= 1) {
      const cell = cells[i];
      if (cell !== undefined && cell.length > 0) {
        lastFilled = i;
        break;
      }
    }
    if (lastFilled < 0) {
      return "";
    }
    let out = "";
    for (let i = 0; i <= lastFilled; i += 1) {
      const cell = cells[i];
      out += cell !== undefined && cell.length > 0 ? cell : " ";
    }
    return out;
  }

  function paste(
    rawText: string,
    startIndex?: number,
  ): { readonly value: string; readonly activeIndex: number } {
    const clean = sanitize(rawText);
    const start = Math.max(0, Math.min(length - 1, startIndex ?? 0));
    let cursor = start;
    for (const ch of clean) {
      if (cursor >= length) {
        break;
      }
      cells[cursor] = ch;
      cursor += 1;
    }
    activeIndex = Math.min(length - 1, cursor);
    return { value: getValue(), activeIndex };
  }

  function setCell(
    index: number,
    rawInput: string,
  ): { readonly value: string; readonly activeIndex: number } {
    const clampedIndex = Math.max(0, Math.min(length - 1, index));
    const clean = sanitize(rawInput);
    if (clean.length === 0) {
      cells[clampedIndex] = "";
      activeIndex = clampedIndex;
      return { value: getValue(), activeIndex };
    }
    const existing = cells[clampedIndex] ?? "";
    if (clean.length === 2 && existing.length === 1) {
      const first = clean[0] ?? "";
      const second = clean[1] ?? "";
      if (first === existing) {
        cells[clampedIndex] = second;
        activeIndex = Math.min(length - 1, clampedIndex + 1);
        return { value: getValue(), activeIndex };
      }
      if (second === existing) {
        cells[clampedIndex] = first;
        activeIndex = Math.min(length - 1, clampedIndex + 1);
        return { value: getValue(), activeIndex };
      }
    }
    if (clean.length > 1) {
      return paste(clean, clampedIndex);
    }
    cells[clampedIndex] = clean;
    activeIndex = Math.min(length - 1, clampedIndex + 1);
    return { value: getValue(), activeIndex };
  }

  function backspace(index: number): { readonly value: string; readonly activeIndex: number } {
    const clampedIndex = Math.max(0, Math.min(length - 1, index));
    const current = cells[clampedIndex];
    if (current !== undefined && current.length > 0) {
      cells[clampedIndex] = "";
      activeIndex = clampedIndex;
      return { value: getValue(), activeIndex };
    }
    if (clampedIndex > 0) {
      cells[clampedIndex - 1] = "";
      activeIndex = clampedIndex - 1;
    }
    return { value: getValue(), activeIndex };
  }

  return {
    getCells: () => [...cells],
    getValue,
    getActiveIndex: () => activeIndex,
    isComplete: () => cells.every((cell) => cell.length === 1),
    setCell,
    paste,
    backspace,
    clear: () => {
      for (let i = 0; i < length; i += 1) {
        cells[i] = "";
      }
      activeIndex = 0;
    },
  };
}
