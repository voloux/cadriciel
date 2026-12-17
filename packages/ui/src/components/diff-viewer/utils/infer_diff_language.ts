export function inferDiffLanguage(title: string | undefined): string | undefined {
  if (title === undefined || title.length === 0) {
    return undefined;
  }
  const dotIndex = title.lastIndexOf(".");
  if (dotIndex === -1) {
    return undefined;
  }
  return title.slice(dotIndex + 1);
}
