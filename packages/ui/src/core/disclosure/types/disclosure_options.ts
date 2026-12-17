export interface DisclosureOptions {
  readonly mode?: "single" | "multiple" | "stack" | undefined;
  readonly collapsible?: boolean | undefined;
  readonly initialOpenIds?: readonly string[] | undefined;
  readonly recessionFactor?: number | undefined;
}
