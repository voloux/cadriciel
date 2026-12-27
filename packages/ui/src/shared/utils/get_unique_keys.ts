/** A React key of its own for every name in a list, also when the same name is there twice. */
export function getUniqueKeys(names: readonly string[]): readonly string[] {
  const taken = new Set<string>();
  return names.map((name) => {
    let key = name;
    for (let count = 2; taken.has(key); count += 1) {
      key = `${name}-${String(count)}`;
    }
    taken.add(key);
    return key;
  });
}
