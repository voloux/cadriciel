/** Makes a value part of an id. `aria-controls` and others separate the ids of a list by spaces. */
export function toIdPart(value: string): string {
  return value.replaceAll(/\s/gu, (space) => encodeURIComponent(space));
}
