import { CssValueReader } from "../../mvc/utils/css_value_reader.js";

/** Resolves `var(--name, fallback)` values for React Native, which has no custom properties. */
export class CssVariableResolver {
  static readonly #START = /(^|[^\w-])var\(/iu;

  /**
   * The value with its variables, or else their fallbacks, filled in. It is `undefined` when one of
   * them is unknown, as in a browser. Other values pass through.
   */
  static resolve(value: unknown, variables: Readonly<Record<string, string>> = {}): unknown {
    return typeof value === "string" && CssVariableResolver.#START.test(value)
      ? CssVariableResolver.#fill(value, variables)?.trim()
      : value;
  }

  static #fill(value: string, variables: Readonly<Record<string, string>>): string | undefined {
    const match = CssVariableResolver.#START.exec(value);
    if (match === null) {
      return value;
    }
    const start = match.index + (match[1] ?? "").length;
    const end = CssVariableResolver.#findEnd(value, start);
    const [name = "", ...fallback] = CssValueReader.splitList(
      value.slice(value.indexOf("(", start) + 1, end),
    );
    const known =
      variables[name] ??
      (fallback.length === 0
        ? undefined
        : CssVariableResolver.#fill(fallback.join(", "), variables));
    const rest = CssVariableResolver.#fill(value.slice(end + 1), variables);
    return known === undefined || rest === undefined
      ? undefined
      : `${value.slice(0, start)}${known}${rest}`;
  }

  /** The place of the bracket that closes the first one after `start`. */
  static #findEnd(value: string, start: number): number {
    let depth = 0;
    for (let index = start; index < value.length; index += 1) {
      if (value[index] === "(") {
        depth += 1;
      } else if (value[index] === ")") {
        depth -= 1;
        if (depth === 0) {
          return index;
        }
      }
    }
    return value.length;
  }
}
