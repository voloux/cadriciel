export interface TypeaheadOptions {
  readonly items: readonly string[];
  readonly timeoutMs?: number | undefined;
  readonly activeIndex?: number | undefined;
  readonly locale?: string | undefined;
}
