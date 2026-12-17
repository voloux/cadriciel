export function splitTagCandidates(
  raw: string,
  delimiters: readonly string[],
): { readonly committed: readonly string[]; readonly remainder: string } {
  const charDelimiters = delimiters.filter((item) => item.length === 1);
  if (charDelimiters.length === 0) {
    return { committed: [], remainder: raw };
  }

  const committed: string[] = [];
  let buffer = "";

  for (const ch of raw) {
    if (charDelimiters.includes(ch)) {
      const candidate = buffer.trim();
      if (candidate.length > 0) {
        committed.push(candidate);
      }
      buffer = "";
    } else {
      buffer += ch;
    }
  }

  return { committed, remainder: buffer };
}
