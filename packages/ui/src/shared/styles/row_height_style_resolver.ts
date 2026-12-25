import type { CompiledTokenSet } from "@voloux/ui/tokens";

/** Heights for rows that are placed by a fixed height instead of their content. */
export class RowHeightStyleResolver {
  /** A row with these lines of text and a step of the spacing scale above and below them. */
  static resolve(
    tokens: CompiledTokenSet,
    lines: ReadonlyArray<"xs" | "sm" | "md">,
    padding: string,
  ): number {
    let height = 2 * (tokens.spacing[padding] ?? 0);
    for (const size of lines) {
      height += tokens.typography[size].lineHeight;
    }
    return Math.ceil(height);
  }
}
