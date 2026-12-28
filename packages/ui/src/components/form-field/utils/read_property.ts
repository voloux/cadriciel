/** Reads a property of something of which nothing is known, such as an event or a native control. */
export function readProperty(owner: unknown, name: string): unknown {
  return typeof owner === "object" && owner !== null ? Reflect.get(owner, name) : undefined;
}
