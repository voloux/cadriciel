import type { ParsedCliArgs } from "../types/parsed-cli-args.js";

/**
 * Splits raw CLI arguments into positionals, value flags, and boolean switches. `valueFlags` names
 * the flags that consume the following argument (for example `--out-dir`), so that value is never
 * mistaken for a positional regardless of argument order.
 */
export function parseCliArgs(
  args: readonly string[],
  valueFlags: readonly string[],
): ParsedCliArgs {
  const positionals: string[] = [];
  const values = new Map<string, string>();
  const switches = new Set<string>();

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? "";
    if (!arg.startsWith("--")) {
      positionals.push(arg);
      continue;
    }
    const separatorIndex = arg.indexOf("=");
    const name = separatorIndex === -1 ? arg : arg.slice(0, separatorIndex);
    if (!valueFlags.includes(name)) {
      switches.add(name);
      continue;
    }
    if (separatorIndex !== -1) {
      values.set(name, arg.slice(separatorIndex + 1));
      continue;
    }
    const next = args[index + 1];
    if (next !== undefined && !next.startsWith("--")) {
      values.set(name, next);
      index += 1;
    }
  }

  return { positionals, values, switches };
}
