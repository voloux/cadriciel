/** Resolves `var(--name, fallback)` values for React Native, which has no custom properties. */
export class CssVariableResolver {
  static readonly #PATTERN = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/iu;

  /** The variable's value, else its fallback, else `undefined`. Other values pass through. */
  static resolve(value: unknown, variables: Readonly<Record<string, string>> = {}): unknown {
    if (typeof value !== "string") {
      return value;
    }
    const match = CssVariableResolver.#PATTERN.exec(value.trim());
    if (match === null) {
      return value;
    }
    return variables[match[1] ?? ""] ?? match[2]?.trim();
  }
}
